import { execFile } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { connect } from "node:http2";
import { request } from "node:https";
import { setTimeout as pause } from "node:timers/promises";
import { promisify } from "node:util";

const run = promisify(execFile);
const ca = readFileSync(new URL("../build/cache/tls/ca.crt", import.meta.url));
const PATIENCE = 30_000;
const NETWORK = "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}";
const container = (name) => `weather-cache-${name}-1`;
const addresses = new Map();

export const SITE = "weather.proof.example";
export const NEIGHBOUR = "www.proof.example";
export const OWN = `https://${NEIGHBOUR}`;

export async function addressOf(name) {
  if (!addresses.has(name)) {
    addresses.set(name, (await run("docker", ["inspect", "--format", NETWORK, container(name)])).stdout.trim());
  }
  return addresses.get(name);
}

export async function ask(front, path, visit) {
  const sent = request({ host: await addressOf(front), path, servername: SITE, ca, agent: false, signal: AbortSignal.timeout(PATIENCE), ...visit, headers: { host: SITE, ...visit?.headers } });
  sent.end();
  const [response] = await once(sent, "response");
  const chunks = await response.toArray();
  return { status: response.statusCode, headers: response.headers, text: Buffer.concat(chunks).toString("utf8") };
}

export async function crowd(front, authority, run) {
  const session = connect(`https://${authority}`, { ca, host: await addressOf(front), servername: authority });
  const open = async (path, headers = {}) => {
    const stream = session.request({ ":path": path, ...headers }, { signal: AbortSignal.timeout(PATIENCE) });
    stream.setEncoding("utf8");
    const answered = once(stream, "response");
    let text = "";
    for await (const chunk of stream) {
      text += chunk;
    }
    const [answer] = await answered;
    return { status: answer[":status"], headers: answer, text };
  };
  try {
    return await run(open);
  } finally {
    session.destroy();
  }
}

const control = async (query, options) => (await fetch(`http://${await addressOf("service")}:8080/?${new URLSearchParams(query)}`, options)).json();
export const received = (cell) => control(cell ? { cell } : {});
export const order = (cell, name) => control({ cell, order: name }, { method: "PUT" });

export async function until(probe, wanted) {
  const limit = Date.now() + PATIENCE;
  for (;;) {
    const value = await probe();
    if (wanted(value)) {
      return value;
    }
    if (Date.now() > limit) {
      throw new Error(`still waiting after ${PATIENCE} ms, last seen: ${JSON.stringify(value)?.slice(0, 500)}`);
    }
    await pause(50);
  }
}

export async function logsOf(front) {
  const mark = `/end-of-log-${process.hrtime.bigint()}`;
  await ask(front, mark, { servername: NEIGHBOUR, headers: { host: NEIGHBOUR, unread_header: "marks the error log too" } });
  const read = () => run("docker", ["logs", container(front)], { maxBuffer: 64 * 1024 * 1024 });
  const { stdout, stderr } = await until(read, (logs) => logs.stdout.includes(mark) && logs.stderr.includes(mark));
  return { access: stdout.split("\n"), error: stderr.split("\n") };
}

export async function webServerOf(front) {
  const [{ stdout }, { stderr }] = await Promise.all([
    run("docker", ["inspect", "--format", "{{.Config.Image}}", container(front)]),
    run("docker", ["exec", container(front), "openresty", "-v"]),
  ]);
  return { image: stdout.trim(), version: stderr.trim().replace("nginx version: ", "") };
}

export const forget = (name) => addresses.delete(name);

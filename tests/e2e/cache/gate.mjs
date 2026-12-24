import { once } from "node:events";
import { createServer } from "node:http";
import { connect } from "node:net";
import { addressOf } from "./server.mjs";

const [port, front] = process.argv.slice(2);
const gate = createServer((request, response) => response.writeHead(204).end());

gate.on("connect", async (request, visitor) => {
  const server = connect(443, await addressOf(front));
  visitor.on("error", () => server.destroy());
  server.on("error", () => visitor.destroy());
  await once(server, "connect");
  visitor.write("HTTP/1.1 200 Connection Established\r\n\r\n");
  server.pipe(visitor).pipe(server);
});
gate.listen(Number(port), "127.0.0.1");

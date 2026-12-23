import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";

const out = new URL("build/tests/", import.meta.url);
const shims = new URL("shims/", import.meta.url);
const own = new URL("specs/", import.meta.url);
const role = new URL("../../ansible/roles/web-app-weather/tests/e2e/playwright/", import.meta.url);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(role, out, { recursive: true });
if (existsSync(own)) {
  cpSync(own, out, { recursive: true });
}
for (const name of readdirSync(shims)) {
  cpSync(new URL(name, shims), new URL(name.replace(/\.cjs$/, ".js"), out));
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { webServerOf } from "../server.mjs";

const build = new URL("../../build/", import.meta.url);
const read = (path) => readFileSync(new URL(`core/${path}`, build), "utf8");

test("the web server that runs is the image core builds its own from, pinned by its digest", async () => {
  const [, image, tag] = read("roles/svc-prx-openresty/meta/services.yml").match(/^ {2}image: (\S+)\n {2}version: (\S+)$/m);
  const running = await webServerOf("roomy");
  assert.equal(running.image.replace(/@sha256:[0-9a-f]{64}$/, "@digest"), `${image}:${tag}@digest`);
  assert.equal(running.version, `openresty/${tag.replace("-alpine", "")}`);
});

// Exercise the actual release server from a fresh process and temporary
// database. A persistent score must survive graceful shutdown and restart.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { recording } from "./example-run.mjs";
import { boardId } from "./competition.js";
import assert from "node:assert/strict";

const directory = await mkdtemp(join(tmpdir(), "rallye-hosted-"));
const serverPath = fileURLToPath(new URL("./serve.mjs", import.meta.url));
const release = await readFile(new URL("./dist/index.html", import.meta.url));
const address = "/api/rallye/v1";
const key = randomUUID();
const headers = { "X-Rallye-Key": key, "Content-Type": "application/json" };
const fixture = recording({
  event: "open",
  stage: 0,
  variant: 0,
  reverse: false,
  conditions: "Clear",
  daylight: "Day",
  tires: "Auto",
  vehicle: 0,
});
const board = address + "/boards/" + boardId(fixture);
let browser, server, base;
async function start() {
  server = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      RALLYE_DATABASE: join(directory, "trial.sqlite"),
      HOST: "127.0.0.1",
      PORT: "0",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const reader = createInterface({ input: server.stdout });
  for await (const line of reader) {
    const location = line.match(/http:\/\/127\.0\.0\.1:\d+/);
    if (location) {
      base = location[0];
      return;
    }
  }
  throw Error("No server address was announced");
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const closed = once(server, "exit");
  server.kill("SIGTERM");
  const [code] = await closed;
  assert.equal(code, 0);
}
try {
  await start();
  const head = await fetch(base, {
    method: "HEAD",
    headers: { "Accept-Encoding": "identity" },
  });
  assert.equal(head.status, 200);
  assert.equal(Number(head.headers.get("content-length")), release.length);
  assert.equal((await head.text()).length, 0);
  const served = await fetch(base + "/index.html", {
    headers: { "Accept-Encoding": "gzip" },
  });
  assert.equal(served.headers.get("content-encoding"), "gzip");
  assert.ok(Number(served.headers.get("content-length")) < release.length);
  assert.ok(Buffer.from(await served.arrayBuffer()).equals(release));
  const cached = await fetch(base, {
    headers: { "If-None-Match": served.headers.get("etag") },
  });
  assert.equal(cached.status, 304);
  assert.equal((await fetch(base + "/package.json")).status, 404);
  assert.equal((await fetch(base + "/", { method: "POST" })).status, 405);
  const post = await fetch(base + board, {
    method: "POST",
    headers,
    body: JSON.stringify(fixture),
  });
  assert.equal(post.status, 200);
  const saved = await post.json();
  assert.ok(saved.improved);
  await stop();
  await start();
  const again = await fetch(base + board, { headers });
  assert.equal(again.headers.get("cache-control"), "no-store");
  assert.deepEqual((await again.json()).personal, saved.personal);
  console.log(
    "The compressed release matches the offline game. Ranking survived a server restart.",
  );

  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1024, height: 660 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(base);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await page.click("#championship");
  await page.click("#stageScores");
  await page.getByText(fixture.name, { exact: true }).waitFor();
  assert.equal(await page.locator("[data-remove]").count(), 0);
  const back = () =>
    page.getByRole("button", { name: "Back", exact: true }).click();
  await back();
  await stop();
  await page.click("#stageScores");
  await page.getByText(/Timing service unavailable/).waitFor();
  await page.locator("[data-import]").setInputFiles({
    name: "example.rallye.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await page.getByRole("button", { name: "Race ghost", exact: true }).click();
  await page.waitForSelector("#hud:not([hidden])");
  assert.ok((await page.textContent("#round")).includes(fixture.name));
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) > 15,
  );
  await page.keyboard.up("w");
  assert.deepEqual(errors, []);
  console.log(
    "After shutdown the running game accepted a local ghost and exceeded 15 km/h.",
  );
} finally {
  await browser?.close();
  await stop();
  await rm(directory, { force: true, recursive: true });
}

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium, firefox, webkit } from "playwright";
import { recording } from "./example-run.mjs";
import { createLeaderboard } from "./leaderboard.js";
import { stages, stageChoices } from "./locations.js";
import { verifyRun } from "./verify-run.js";

// Serve the untouched production build and a separate, scenery-free page
// for checking the route and trace modules. Never use a player's server.
const release = await readFile(new URL("./dist/index.html", import.meta.url));
const api = createLeaderboard({ file: ":memory:" });
const server = createServer((req, res) =>
  api.handle(req, res, async () => {
    if (req.url === "/")
      return res
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(release);
    if (req.url === "/check")
      return res
        .writeHead(200, { "Content-Type": "text/html" })
        .end("<!doctype html><title>Ghost compatibility</title>");
    if (req.url === "/favicon.ico") return res.writeHead(204).end();
    if (/^\/[a-z-]+\.m?js$/.test(req.url)) {
      const source = await readFile(
        new URL("." + req.url, import.meta.url),
      ).catch(() => null);
      if (source)
        return res
          .writeHead(200, { "Content-Type": "text/javascript" })
          .end(source);
    }
    res.writeHead(404).end();
  }),
);
const routes = stages.flatMap((_, stage) =>
  stageChoices(stage).flatMap((_, variant) =>
    [false, true].map((reverse) => ({
      event: "open",
      stage,
      variant,
      reverse,
      vehicle: 0,
      conditions: "Clear",
      daylight: "Day",
      tires: "Auto",
    })),
  ),
);
assert.equal(routes.length, 60);
const fixtures = routes.map((setup) => verifyRun(recording(setup)));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const root = "http://127.0.0.1:" + server.address().port;

async function compare(page) {
  await page.goto(root + "/check");
  const problems = [];
  for (const local of fixtures) {
    const { stage, variant, reverse } = local;
    const id = [stage, variant, reverse ? "R" : "F"].join("/");
    const result = await page.evaluate(async (reference) => {
      const { courseFor, verifyRun } = await import("/verify-run.js");
      const { recording } = await import("/example-run.mjs");
      const signature = courseFor(reference).signature;
      if (signature !== reference.signature)
        return {
          error: "signature " + signature + " vs Node " + reference.signature,
        };
      try {
        verifyRun(reference);
        return verifyRun(recording(reference));
      } catch (error) {
        return { error: error.message };
      }
    }, local);
    if (result.error) problems.push(id + ": " + result.error);
    else {
      try {
        verifyRun(result);
        if (result.trace !== local.trace) {
          const bytes = Buffer.from(result.trace, "base64");
          problems.push(
            id +
              ": re-recorded trace differs at byte " +
              Buffer.from(local.trace, "base64").findIndex(
                (b, i) => b !== bytes[i],
              ),
          );
        }
      } catch (error) {
        problems.push(id + ": " + error.message);
      }
    }
  }
  assert.deepEqual(problems, []);
}

async function exchange(page, run) {
  const result = await page.evaluate(async (entry) => {
    const {
      submitResult,
      scores,
      fetchRecording,
      removeResult,
      localBest,
      rememberRun,
    } = await import("/board-client.js");
    await rememberRun(entry);
    const best = await localBest(entry);
    await submitResult(entry, entry.name);
    const board = await scores(entry);
    const id = board.personal.id;
    const ghost = await fetchRecording(id, entry);
    await removeResult(id);
    return {
      local: best?.trace === entry.trace,
      online: ghost.trace === entry.trace,
      remaining: (await scores(entry)).total,
    };
  }, run);
  assert.deepEqual(result, { local: true, online: true, remaining: 0 });
}

async function race(page, run) {
  const errors = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.error(error.message.slice(0, 200));
  });
  await page.goto(root);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  assert.equal(await page.getAttribute("#model", "data-quality"), "detailed");
  await page.tap("#championship");
  const chooser = page.waitForEvent("filechooser");
  await page.tap("#importRace");
  await (
    await chooser
  ).setFiles({
    name: "reference.rallye.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(run)),
  });
  await page.getByText("GHOST RACE", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Race ghost", exact: true }).tap();
  await page.waitForSelector("#hud:not([hidden])");
  assert.ok(
    (await page.textContent("#round")).includes(run.name),
    "missing ghost in race",
  );
  await page.keyboard.down("ArrowUp");
  await page.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) > 5,
  );
  await page.keyboard.up("ArrowUp");
  await page.tap("#pause");
  await page.getByText("PAUSED", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
}

const failures = [];
try {
  for (const engine of [chromium, webkit, firefox]) {
    const name = engine === chromium ? "Chrome" : engine.name();
    const browser = await engine.launch(
      engine === chromium
        ? { channel: "chrome", args: ["--enable-unsafe-swiftshader"] }
        : {},
    );
    try {
      const page = await browser.newPage({
        viewport: { width: 844, height: 390 },
        hasTouch: true,
        ...(engine === firefox ? {} : { isMobile: true }),
      });
      page.setDefaultTimeout(30000);
      console.log(name, browser.version());
      for (const check of [compare, exchange, race]) {
        try {
          await check(page, fixtures[0]);
          console.log(
            name,
            check.name === "compare"
              ? "60 route signatures and two-way traces"
              : check.name,
            "passed",
          );
        } catch (e) {
          console.error(name, check.name, e.message.slice(0, 1800));
          failures.push(name + " " + check.name);
        }
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  api.close();
}
assert.deepEqual(failures, []);

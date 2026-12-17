import { chromium } from "playwright";
import { createServer } from "vite";
import { driveLine } from "./test-driver.mjs";
import { boardId, challenge } from "./competition.js";
import { verifyRun } from "./verify-run.js";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";

// No test times are submitted to a player's server.
process.env.RALLYE_DATABASE = ":memory:";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5293, watch: null, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const root = server.resolvedUrls.local[0];
const errors = [],
  requests = [];
const click = async (p, name) =>
  p.getByRole("button", { name, exact: true }).click();
const shot = async (p, name) => {
  if (!process.env.SHOTS) return;
  await mkdir(process.env.SHOTS, { recursive: true });
  await p.screenshot({
    path: resolve(process.env.SHOTS, "competition-" + name + ".jpg"),
    quality: 90,
  });
};
async function ready(page) {
  await page.waitForSelector("#menu:not([hidden]):not([inert]) #start:enabled");
}
async function open({ mobile = false, offline = false } = {}) {
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1420, height: 840 },
    hasTouch: mobile,
    isMobile: mobile,
    acceptDownloads: true,
  });
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 200));
  });
  page.on("request", (r) => {
    if (r.url().includes("/api/rallye/"))
      requests.push([offline, r.method(), r.url()]);
  });
  if (!offline)
    await page.route("**/main.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          "\n" +
          driveLine.toString() +
          `
    window.testStage={
      get state(){return state},
      get opponent(){return opponent?.name},
      get setup(){return selection()},
      drive(penalty){
        cancelAnimationFrame(frame);
        clock.advance(3);
        let stuck=0,penalized=false;
        for(let i=0;i<course.len*32&&body.d<course.len;i++){
          const d=body.d;
          driveLine(course,body,inputs);
          if(i%300===0)course.update(d,clock.elapsed);
          physics(.01);
          if(!penalized && penalty && body.d>course.len*.23){recover();penalized=true;}
          stuck=body.d-d<.002?stuck+1:0;
          if(stuck>120){recover();stuck=0;}
        }
        if(body.d<course.len)throw Error("Did not finish at "+body.d);
        render(.01);
        finish();
        return {elapsed:clock.elapsed,penalties:clock.penalties};
      },
      checkGhost(){
        replay.ghost(3,true);
        const mesh=course.scene.children.find(g=>g.children.some(o=>o.material?.color?.getHex()===0x70eaff));
        return !!mesh?.visible;
      }
    };`,
      });
    });
  await page.goto(
    offline ? new URL("./dist/index.html", import.meta.url).href : root,
  );
  await ready(page);
  return page;
}
async function drive(page, penalty = false) {
  await page.waitForFunction(() => testStage.state === "race");
  const result = await page.evaluate(
    (force) => testStage.drive(force),
    penalty,
  );
  assert.ok(result.elapsed > 60);
  if (penalty) assert.ok(result.penalties >= 3);
  await page.click("#skip");
  await page.getByText("STAGE FINISH", { exact: true }).waitFor();
  return result;
}
const submit = async (page, alias) => {
  await page.click("[data-share]");
  const input = page.locator("#driverAlias");
  await input.fill("");
  await input.pressSequentially(alias);
  assert.equal(await input.inputValue(), alias);
  assert.equal(await page.evaluate(() => !!document.fullscreenElement), false);
  await click(page, "Post time");
  await page.waitForFunction(
    () =>
      document.querySelector(".isPlayer") ||
      document.querySelector(".notice")?.textContent?.includes("Invalid"),
  );
  await page.locator(".scoreRow.isPlayer").waitFor();
};
const backToMenu = async (p) => {
  await click(p, "Back");
  await click(p, "Stage select");
  await ready(p);
};
try {
  const owner = await open();
  await owner.click("#championship");
  await shot(owner, "events");
  await click(owner, "Back");
  await owner.click("#start");
  const result = await drive(owner, true);
  assert.equal(
    requests.length,
    0,
    "driving should work without any API request",
  );
  await click(owner, "Leaderboard & ghost");
  await owner.getByText(/No times posted/).waitFor();
  assert.ok(requests.every(([, method]) => method === "GET"));
  await submit(owner, "Finn 01");
  await shot(owner, "owner");
  const download = owner.waitForEvent("download");
  await owner.click("[data-save]");
  const file = await download;
  const buffer = await readFile(await file.path());
  const ghost = verifyRun(JSON.parse(buffer));
  assert.equal(ghost.name, "Finn 01");
  assert.equal(ghost.timeMs, Math.round(result.elapsed * 1000));
  assert.equal(ghost.penalties, result.penalties);
  assert.ok(file.suggestedFilename().endsWith(".rallye.json"));
  console.log(
    "Published and downloaded",
    boardId(ghost),
    ghost.timeMs,
    ghost.penalties,
  );
  const mobile = await open({ mobile: true });
  await mobile.tap("#championship");
  await mobile.tap("#stageScores");
  await mobile.getByText("Finn 01", { exact: true }).waitFor();
  assert.equal(await mobile.locator("[data-remove]").count(), 0);
  await shot(mobile, "mobile-board");
  await mobile.tap("[data-ghost]");
  await click(mobile, "Race ghost");
  await mobile.waitForFunction(() => testStage.state === "race");
  assert.equal(await mobile.evaluate(() => testStage.opponent), "Finn 01");
  assert.equal(await mobile.evaluate(() => testStage.checkGhost()), true);
  await drive(mobile);
  await mobile.locator(".ghostGap").waitFor();
  assert.equal(await mobile.locator(".sectorGap").count(), 4);
  assert.match(await mobile.locator(".sectorGap").first().innerText(), /−/);
  await shot(mobile, "mobile-splits");
  await click(mobile, "Leaderboard & ghost");
  await submit(mobile, "Forest 02");
  assert.equal(await mobile.locator(".scoreRow").count(), 2);
  await shot(mobile, "mobile-ranking");
  await mobile.close();
  await owner.bringToFront();
  await owner.click("[data-remove]");
  await click(owner, "Remove time");
  await owner.getByText("Time removed.", { exact: true }).waitFor();
  await owner.locator(".scoreRow").waitFor();
  assert.equal(await owner.locator(".scoreRow").count(), 1);
  await backToMenu(owner);
  console.log(
    "Raced a remote ghost from a second browser and removed only the owner's time",
  );
  const offline = await open({ offline: true });
  await offline.click("#championship");
  const input = offline.locator("[data-import]");
  await input.setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await offline
    .getByText("Invalid Rallye JS ghost.", { exact: true })
    .waitFor();
  await input.setInputFiles({
    name: "opponent.rallye.json",
    mimeType: "application/json",
    buffer,
  });
  await click(offline, "Race ghost");
  await offline.waitForSelector("#hud:not([hidden])");
  assert.match(await offline.innerText("#round"), /Finn 01/);
  await shot(offline, "offline-import");
  await offline.close();
  assert.ok(!requests.some(([offline]) => offline));
  console.log(
    "Bad data rejected and shared race imported without network in the offline release",
  );
  await owner.bringToFront();
  await owner.click("#setup");
  await owner.selectOption("#weather", "Rain");
  await owner.selectOption("#daylight", "Dusk");
  await owner.selectOption("#tires", "Wet");
  await click(owner, "Apply");
  const original = await owner.evaluate(() => testStage.setup);
  for (const kind of ["daily", "weekly"]) {
    await owner.click("#championship");
    await owner.click("#" + kind + "Event");
    await shot(owner, kind);
    await click(owner, "Start challenge");
    await owner.waitForFunction(() => testStage.state === "race");
    const selection = await owner.evaluate(() => testStage.setup);
    const preset = challenge(kind);
    for (const field of [
      "stage",
      "variant",
      "reverse",
      "daylight",
      "conditions",
      "event",
      "vehicle",
      "tires",
    ])
      assert.equal(selection[field], preset[field], kind + " " + field);
    const r = await drive(owner);
    await click(owner, "Leaderboard & ghost");
    await submit(owner, "Finn 01");
    await backToMenu(owner);
    assert.deepEqual(await owner.evaluate(() => testStage.setup), original);
    await owner.click("#championship");
    await owner.click("#" + kind + "Event");
    await owner.waitForFunction(() =>
      document.querySelector("[data-best]")?.textContent?.includes(":"),
    );
    await click(owner, "Back");
    await click(owner, "Back");
    console.log(
      "Verified",
      preset.event,
      Math.round(r.elapsed),
      "seconds and original setup restored",
    );
  }
  await owner.click("#championship");
  await owner.click("#myTimes");
  await owner.locator(".postedRun").first().waitFor();
  assert.equal(await owner.locator(".postedRun").count(), 2);
  await shot(owner, "history");
  await owner.locator(".postedRun [data-board]").first().click();
  await owner.locator(".scoreRow.isPlayer").waitFor();
  await click(owner, "Back");
  await owner.setViewportSize({ width: 320, height: 568 });
  await owner.locator(".postedRun [data-remove]").first().click();
  await click(owner, "Cancel");
  await owner.locator(".postedRun").first().waitFor();
  assert.equal(await owner.locator(".postedRun").count(), 2);
  await shot(owner, "mobile-history");
  await owner.locator(".postedRun [data-remove]").first().click();
  await click(owner, "Remove time");
  await owner.getByText("Time removed.", { exact: true }).waitFor();
  await owner.locator(".postedRun").first().waitFor();
  assert.equal(await owner.locator(".postedRun").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Competition checks passed");
} catch (error) {
  for (const [i, page] of browser
    .contexts()
    .flatMap((c) => c.pages())
    .entries()) {
    console.error(
      await page
        .locator("#modal")
        .innerText({ timeout: 1500 })
        .then((s) => s.slice(-300))
        .catch(() => ""),
    );
    await shot(page, "failure-" + i);
  }
  throw error;
} finally {
  await browser.close();
  await server.close();
}

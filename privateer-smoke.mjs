import { chromium } from "playwright";
import { createServer } from "vite";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { driveLine } from "./test-driver.mjs";
import { teamKey } from "./privateer.js";

process.env.RALLYE_DATABASE = ":memory:";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1080, height: 740 },
  });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });
  // Only this test response receives a synthetic driver. All decisions use the regular UI.
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\n" +
        driveLine.toString() +
        `
 sound=false;
 window.privateerPilot=()=>{
 if(state!=="race" || !season?.privateer)return false;
 cancelAnimationFrame(frame);
 clock.advance(3);
 let stuck=0;
 for(let i=0;body.d<course.len && i<course.len*35;i++){
 const before=body.d;
 if(i%300===0)course.update(before,clock.elapsed);
 driveLine(course,body,inputs);physics(.01);
 stuck=body.d-before<.002?stuck+1:0;
 if(stuck>120){recover();stuck=0}
 }
 if(!(body.d>=course.len))throw Error("Privateer stalled");
 finish();
 return true;
 };`,
    });
  });
  const button = (label) =>
    page
      .locator("#modal")
      .getByRole("button", { name: label, exact: true })
      .click();
  const saved = () =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)), teamKey);
  const home = async () => {
    await page.waitForSelector(
      "#menu:not([hidden]):not([inert]) #start:enabled",
    );
    await page.click("#championship");
    await page.click("#privateerEvent");
  };
  const shot = async (label) => {
    assert.ok(
      await page
        .locator("#modal")
        .evaluate((m) => m.scrollWidth <= m.clientWidth + 1),
      label + " overflow",
    );
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, "privateer-" + label + ".jpg"),
      });
  };
  await page.goto(server.resolvedUrls.local[0]);
  await home();
  await shot("first");
  await page.click('[data-buy="0"]');
  await shot("base");
  await page.click("#pvWorkshop");
  await page.click('[data-kits="3"]');
  await button("Select all");
  await shot("repair");
  await page.click('.privateer [data-action="0"]');
  assert.equal((await saved()).garage[4].restored, true);
  await button("Team base");
  const first = await saved();
  await page.reload();
  await home();
  assert.deepEqual(await saved(), first);
  for (let i = 0; i < 3; i++) {
    await button("Start stage");
    await page.waitForFunction(() => window.privateerPilot());
    await page.locator("#skip").click();
    await page.waitForSelector(".privateer .pvMetrics");
    const t = await saved();
    assert.equal(t.records[0].starts, i + 1);
    assert.ok(t.garage[4].wear.tires > 0);
    if (i === 0) {
      await shot("results");
      await button("Watch replay");
      await page.locator("#skip").click();
      await page.waitForSelector(".privateer .pvMetrics");
      assert.deepEqual(await saved(), t);
    }
    await button("Team base");
    await page.waitForSelector("#pvTeam");
    if (i === 0) {
      await page.click("#pvTeam");
      await page.click('[data-sponsor="local"]');
      await page.click('[data-hire="mechanic"]');
      await page.click('[data-hire="navigator"]');
      await shot("crew");
      await button("Team base");
    }
    if (i === 1) {
      await page.click("#pvTeam");
      await page.click('[data-factory="Lancia"]');
      await button("Team base");
    }
  }
  await page.click("#pvGarage");
  await page.click("#pvCar5");
  await page.click('[data-buy="0"]');
  assert.equal((await saved()).vehicle, 5);
  assert.equal((await saved()).factory, "Lancia");
  await page.setViewportSize({ width: 360, height: 720 });
  await shot("mobile");
  await page.click("#pvTrophies");
  await shot("trophies");
  assert.equal(await page.locator(".pvCup:not(.pending)").count(), 1);
  await button("Team base");
  await page.click("#pvWorkshop");
  await shot("mobile-service");
  await button("Team base");
  await page.click("#pvTeam");
  await shot("mobile-crew");
  if (process.env.MATRIX === "1") {
    await button("Team base");
    await page.setViewportSize({ width: 1060, height: 740 });
    for (const [era, vehicle] of [
      [1, 5],
      [2, 10],
      [3, 12],
    ]) {
      if (era !== 1) {
        await page.click("#pvGarage");
        await page.click("#pvCar" + vehicle);
        await page.click('[data-buy="0"]');
      }
      await page.click("#pvWorkshop");
      await button("Select all");
      await page.click('.privateer [data-action="0"]');
      await button("Team base");
      for (let i = 0; i < 3; i++) {
        await button("Start stage");
        await page.waitForFunction(() => window.privateerPilot());
        await page.locator("#skip").click();
        await page.waitForSelector(".privateer .pvMetrics");
        const t = await saved();
        assert.equal(t.vehicle, vehicle);
        assert.equal(t.records[era].starts, i + 1);
        assert.ok(t.garage[vehicle].wear.tires > 0);
        await button("Team base");
        await page.waitForSelector("#pvTeam");
      }
      console.log("Finished series", era + 1, "in car", vehicle);
    }
    await page.reload();
    await home();
    await page.click("#pvTrophies");
    assert.equal(await page.locator(".pvCup:not(.pending)").count(), 4);
    await shot("full-trophy-room");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Privateer passed three stages, workshop, team, new car, trophy, reload, replay and phone layouts",
  );
} finally {
  await browser.close();
  await server.close();
}

import { chromium } from "playwright";
import { createServer } from "vite";
import { driveLine } from "./test-driver.mjs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
process.env.RALLYE_DATABASE = ":memory:";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 980, height: 630 } });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.log(err.message.slice(0, 200));
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 280));
  });
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\n" +
        driveLine.toString() +
        `
 window.recce={
  get state(){return state},
  get name(){return course.country},
  drive(early){
   cancelAnimationFrame(frame); clock.advance(3);
   let max=0,stuck=0;
   for(let i=0;i<finishAt*60 && body.d<finishAt;i++){
    const prev=body.d;
    driveLine(course,body,inputs);
    physics(.01);
    max=Math.max(max,Math.abs(body.v)*3.6);
    if(i%300===0)course.update(body.d,clock.elapsed);
    if(early && body.d>375)break;
    stuck=body.d-prev<.001?stuck+1:0;
    if(stuck>120){recover();stuck=0}
   }
   if(!early && body.d<finishAt)throw Error('Failed to finish '+body.d);
   const report={max,d:body.d,weather:conditions,wear:body.wear?.tires};
   if(early)pause();else finish();
   return report;
  }
 };`,
    });
  });
  const shot = async (label) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, label + ".jpg"),
      });
  };
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const drive = async (early) => {
    await page.waitForFunction(() => window.recce?.state === "race");
    return page.evaluate((early) => recce.drive(early), early);
  };
  const open = async () => {
    await page.waitForSelector("#menu:not([inert]) #start:enabled");
    await page.click("#championship");
    await page.click("#explorerEvent");
  };
  await page.goto(server.resolvedUrls.local[0]);
  await open();
  assert.equal(await page.locator("#worldRoute option").count(), 40);
  for (let i = 0; i < 10; i++) {
    await page.selectOption("#worldRoute", String(i));
    assert.equal(await page.locator(".worldPanel .profile").count(), 1);
  }
  await page.selectOption("#worldRoute", "2");
  await page.selectOption("#worldMode", "1");
  await shot("explorer");
  await button("Start session");
  const scout = await drive(true);
  assert.ok(scout.max <= 80.01);
  assert.equal(await page.evaluate(() => recce.name), "New Zealand");
  await button("Edit pace notes");
  await page.locator("[data-at]").first().selectOption({ label: "Caution" });
  await shot("recce");
  await button("Save notes");
  await page.keyboard.press("Escape");
  await button("Stage select");
  await open();
  await page.selectOption("#worldMode", "2");
  await button("Start session");
  const short = await drive(false);
  assert.ok(short.d >= 800 && short.d < 801);
  await page.click("#skip");
  await button("Tune car");
  await page.fill("#tune-gearing", "106");
  await button("Apply");
  await button("Back");
  await page.selectOption("#worldMode", "3");
  await button("Start session");
  const reports = [];
  for (let i = 0; i < 3; i++) {
    const report = await drive(false);
    reports.push(report);
    await page.click("#skip");
    if (i < 2) await button("Continue");
  }
  assert.deepEqual(
    reports.map((r) => r.weather),
    ["Clear", "Rain", "Dynamic"],
  );
  assert.ok(
    reports[2].wear > reports[1].wear && reports[1].wear > reports[0].wear,
  );
  await shot("world-rally");
  await button("Back");
  await page.waitForSelector("#worldRoute");
  await page.setViewportSize({ width: 360, height: 720 });
  await shot("explorer-phone");
  assert.ok(
    await page
      .locator("#modal")
      .evaluate((m) => m.scrollWidth <= m.clientWidth + 1),
  );
  await page.selectOption("#worldMode", "0");
  await button("Leaderboard");
  assert.match(await page.innerText(".raceStrip"), /New Zealand/);
  await button("Back");
  await button("Start session");
  await drive(false);
  await page.click("#skip");
  await button("Leaderboard & ghost");
  await button("Post time");
  await page.fill("#driverAlias", "Road Scout");
  await button("Post time");
  await page.waitForSelector(".onlineTimes .isPlayer");
  assert.deepEqual(errors, []);
  console.log(
    "Passed world previews, recce edits, short test, tuning and carry-over rally",
    reports,
  );
} finally {
  await browser.close();
  await server.close();
}

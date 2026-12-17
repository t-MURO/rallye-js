import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { cars } from "./garage.js";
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
  const page = await browser.newPage({
    viewport: { width: 1250, height: 770 },
  });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err.message.slice(0, 320));
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text().slice(0, 1300));
    }
  });
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
   window.selectWorkshopCar=async index=>{
     if(vehicle!==index)changeCar(index);
     await vehicleReady;
     if(!car.userData.detailed)throw Error("Fallback car "+index);
   };
   window.snapshotRaceCar=()=>{
     const values=[];
     car.traverse(o=>values.push([o.uuid,o.material?.uuid,o.geometry?.uuid,o.visible,...o.matrix.toArray()]));
     return JSON.stringify(values);
   };`,
    });
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  const selected = process.env.CAR
    ? process.env.CAR.split(",").map(Number)
    : cars.map((_, i) => i);
  const shot = async (label) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, label + ".jpg"),
        quality: 90,
      });
  };
  const press = (key) => page.click('[data-part="' + key + '"]');
  async function enter(i) {
    await page.evaluate((i) => window.selectWorkshopCar(i), i);
    await page.click("#garage");
    const before = await page.evaluate(() => window.snapshotRaceCar());
    await page.click("#inspectCar");
    await page.waitForSelector("#workshop");
    assert.equal(await page.locator(".wsTitle h2").textContent(), cars[i][0]);
    return before;
  }
  async function verifyExit(before) {
    await page.waitForSelector("#menu:not([inert]) #start:enabled");
    assert.ok(
      (await page.evaluate(() => window.snapshotRaceCar())) === before,
      "Race car changed during inspection",
    );
    assert.equal(await page.locator("#workshop").count(), 0);
    assert.deepEqual(errors, []);
  }
  for (const i of selected) {
    const before = await enter(i);
    await shot(i + "-closed");
    await press("left");
    await press("right");
    await press("lid");
    await page.waitForTimeout(740);
    await shot(i + "-open");
    await press("engine");
    await page.waitForTimeout(900);
    await shot(i + "-engine");
    assert.equal(
      await page.getAttribute('[data-part="lid"]', "aria-pressed"),
      "true",
    );
    await press("reset");
    assert.equal(
      await page.getAttribute('[data-part="left"]', "aria-pressed"),
      "false",
    );
    await page.keyboard.press("Escape");
    await verifyExit(before);
    console.log("Inspected", i, cars[i][0]);
  }
  await page.setViewportSize({ width: 375, height: 740 });
  const before = await enter(0);
  await shot("workshop-portrait");
  await page.mouse.move(160, 370);
  await page.mouse.down();
  await page.mouse.move(300, 423, { steps: 5 });
  await page.mouse.up();
  await page.click('[data-zoom="in"]');
  await page.waitForTimeout(490);
  await shot("workshop-phone");
  await page.setViewportSize({ width: 667, height: 375 });
  await press("engine");
  await page.waitForTimeout(1000);
  await shot("workshop-landscape");
  await page.click(".wsClose");
  await verifyExit(before);
} finally {
  await browser.close();
  await server.close();
}

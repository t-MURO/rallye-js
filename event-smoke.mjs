import { stages } from "./locations.js";
import { chromium } from "playwright";
import { driveLine } from "./test-driver.mjs";
import { createServer } from "vite";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5198, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 844, height: 390 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 200));
});
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: resolve(process.env.SHOTS, label + ".jpg") });
};
try {
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
    };
    window.pad = pad;
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
  });
  // Drive the real course in 10 ms physics steps without waiting for display refresh.
  // Only the intercepted dev module exposes this test driver.
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\n" +
        `
   ${driveLine.toString()}
   window.testRace={
    get state(){return state},
    get body(){return body},
    get stage(){return stage},
    get rally(){return rally},
    get course(){return course},
    get camera(){return view},
    get input(){return padKeys},
    sample(d,v){
      reset(d);body.v=v;view=1;render(.05);
      return renderer.info.render.calls
    },
    drive(){
      cancelAnimationFrame(frame);
      reset(0);body.damage=startingDamage;
      clock.advance(3);
      let resets=0,stuck=0;
      for(let i=0;i<100000&&body.d<course.len;i++){
        const d=body.d;
        driveLine(course,body,inputs);
        if(i%300===0)course.update(d,clock.elapsed);
        physics(.01);
        stuck=body.d-d<.002?stuck+1:0;
        if(stuck>120){recover();resets++;stuck=0;}
      }
      if(body.d<course.len)throw Error('Did not finish '+body.d);
      const summary={stage,time:clock.elapsed,damage:body.damage,resets};
      render(.01);
      finish();
      return summary;
    }
   };`,
    });
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await shot("event-menu");
  const tap = async (n) =>
    page.evaluate(async (n) => {
      window.pad.buttons[n].pressed = true;
      const refresh = () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
      await refresh();
      window.pad.buttons[n].pressed = false;
      await refresh();
    }, n);
  await tap(2);
  await page.waitForSelector("#weather");
  await shot("setup");
  await page.selectOption("#weather", "Rain");
  await page.selectOption("#daylight", "Dusk");
  await page.getByText("Apply", { exact: true }).click();
  await page.click("#settings");
  await page.check("#damageEnabled");
  await page.getByText("Done", { exact: true }).click();
  await page.click("#championship");
  await page.click("#quickEvent");
  await shot("intro");
  await page.getByText("Start championship", { exact: true }).click();
  for (let stage = 0; stage < stages.length; stage++) {
    await page.waitForFunction(
      (stage) => testRace.state === "race" && testRace.stage === stage,
      stage,
    );
    if (!stage) {
      await page.evaluate(() => {
        pad.axes[0] = 0.56;
        pad.buttons[7].value = 0.525;
      });
      await page.waitForFunction(
        () => testRace.input.axis < -0.4 && testRace.input.throttle > 0.4,
      );
      await page.evaluate(() => {
        pad.axes[0] = 0;
        pad.buttons[7].value = 0;
      });
      await tap(4);
      await tap(5);
      assert.equal(await page.getAttribute("#lights", "aria-pressed"), "false");
      assert.equal(await page.getAttribute("#wipers", "aria-pressed"), "false");
      await page.keyboard.press("l");
      await page.keyboard.press("v");
    }
    await page.waitForFunction(
      () => !document.querySelector("#countdown").textContent,
    );
    const position = [55, 255, 95, 160][stage] ?? 145;
    const calls = await page.evaluate((d) => testRace.sample(d, 24), position);
    console.log("cockpit draw calls", stage, calls);
    assert.ok(calls > 0);
    assert.equal(await page.isVisible("#padRace"), false);
    await shot("mobile" + stage);
    const result = await page.evaluate(() => testRace.drive());
    console.log(result);
    assert.equal(result.stage, stage);
    assert.ok(result.time > 0);
    await page.waitForSelector("#skip");
    if (stage === 0) {
      await page.waitForFunction(
        () => document.querySelector("#film").value > 8.9,
      );
      await shot("replay-end");
    } else await page.click("#skip");
    await page.waitForSelector("#modal[open]");
    await shot("results" + stage);
    assert.equal(
      await page.evaluate(() => testRace.rally.results.length),
      stage + 1,
    );
    if (stage < stages.length - 1) {
      const repair = page.getByText(/Repair & continue/);
      if (await repair.count()) {
        const cost = await page.evaluate(() => testRace.rally.repairCost);
        await repair.click();
        assert.equal(
          await page.evaluate(() => testRace.rally.results.at(-1).service),
          cost,
        );
        assert.equal(await page.evaluate(() => testRace.rally.damage), 0);
      } else await page.getByText(/^Continue to /).click();
    }
  }
  assert.equal(await page.innerText("#modal h2"), "CHAMPIONSHIP FINISH");
  await page.waitForFunction(async (total) => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open("rallye-js");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction("ghosts").objectStore("ghosts").count();
        request.onsuccess = () => resolve(request.result === total);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  }, stages.length);
  await page.getByText("Watch replay", { exact: true }).click();
  await page.keyboard.press("Escape");
  await page.waitForSelector("#modal[open]");
  await page.getByText("Stage select", { exact: true }).click();
  await page.waitForSelector("#menu:not([hidden])");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("event-portrait");
  assert.deepEqual(errors, []);
  console.log("Event checks passed");
} finally {
  await browser.close();
  await server.close();
}

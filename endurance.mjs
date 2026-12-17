// Optional long-running check. Only the test page receives automated pedal
// and steering inputs. Rendering, race time, scenery streaming and replays
// all run on the game's normal requestAnimationFrame loop.
import { chromium } from "playwright";
import { createServer } from "vite";
import { driveLine } from "./test-driver.mjs";
import { stages } from "./locations.js";
import { challenge } from "./competition.js";
import { seasons } from "./seasons.js";
import { cars } from "./garage.js";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";

process.env.RALLYE_DATABASE = ":memory:";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5387, watch: null, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
const mode = process.env.EVENT ?? "championship";
const cup = seasons.find((s) => s.id === mode);
const trial = mode === "trial";
const fixed = ["daily", "weekly"].includes(mode) ? challenge(mode) : null;
assert.ok(cup || fixed || trial || mode === "championship");
const car = fixed?.vehicle ?? Number(process.env.CAR ?? cup?.vehicles[0] ?? 13);
const manual = process.env.MANUAL === "1";
const rounds = fixed
  ? [fixed]
  : (cup?.rounds ??
    (trial
      ? [{ stage: Number(process.env.COUNTRY ?? 3), variant: 2 }]
      : stages.map((_, stage) => ({ stage }))));
const count = Number(process.env.ROUNDS ?? rounds.length);
assert.ok(
  cars[car] &&
    (!cup || cup.vehicles.includes(car)) &&
    Number.isInteger(count) &&
    count > 0 &&
    count <= rounds.length,
);
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 200));
});
page.on("crash", () => errors.push("Browser crash"));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
async function shot(name) {
  if (!process.env.SHOTS) return;
  await mkdir(process.env.SHOTS, { recursive: true });
  await page.screenshot({
    path: resolve(process.env.SHOTS, name + ".jpg"),
    quality: 90,
  });
}
try {
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    assert.ok(source.includes("physics(step);"));
    const body =
      source
        .replace(
          "physics(step);",
          `
      driveLine(course,body,inputs);
      if(body.manual&&body.gear>0&&!body.shiftCooldown&&!body.airborne) {
        const up=body.gear<body.topGear && body.rpm>=body.shiftPoint && inputs.throttle>.01;
        const down=body.gear>1 && body.rpm<body.shiftPoint*.5;
        if(up||down){
          window.dispatchEvent(new KeyboardEvent("keydown",{code:up?"KeyE":"KeyQ"}));
        }
      }
      const oldD=body.d,oldGear=body.gear;
      physics(step);
      if(oldGear!==body.gear)shifts++;
      stalled=body.d-oldD<.2*step?stalled+step:0;
      if(stalled>1.3){recover();stalled=0;}
    `,
        )
        .replace(
          "const elapsed = Math.max(0, (now - last) / 1000);",
          `
      const elapsed=Math.max(0,(now-last)/1000);
      if(!clock.waiting)durations.push(elapsed*1000);
    `,
        ) +
      "\n" +
      driveLine.toString() +
      `
      let stalled=0,durations=[],shifts=0;
      window.longRun=()=>{
        const times=durations.sort((a,b)=>a-b);
        durations=[];
        const at=q=>Math.round(times[Math.floor(times.length*q)]??0);
        const info=renderer.info;
        return {stage,id:course.id,state,vehicle,manual:body.manual,shifts,d:Math.floor(body.d),length:course.len,seconds:+clock.elapsed.toFixed(2),penalty:clock.penalties,view,weather:course.weather,frames:times.length,p50:at(.5),p95:at(.95),worst:at(.99999),chunks:course.surfaces.length,draws:info.render.calls,triangles:info.render.triangles,...info.memory,programs:info.programs.length,heap:Math.round((performance.memory?.usedJSHeapSize??0)/1048576),lost:renderer.getContext().isContextLost()};
      };`;
    assert.ok(body.includes("durations.push("));
    await route.fulfill({ response, body });
  });
  const button = (label) =>
    page.getByRole("button", { name: label, exact: true }).click();
  await page.goto(server.resolvedUrls.local[0]);
  await page.click("#garage");
  await page.click('[data-entry="' + car + '"]');
  const ready = () => page.waitForSelector("#menu:not([inert]) #start:enabled");
  await ready();
  if (trial) {
    await page.click("#countryPicker");
    await page.click('[data-entry="' + rounds[0].stage + '"]');
    await ready();
  }
  await page.click("#setup");
  await page.selectOption("#weather", process.env.CONDITIONS ?? "Dynamic");
  await page.selectOption("#daylight", process.env.DAYLIGHT ?? "Dusk");
  if (manual) await page.selectOption("#gearbox", "Manual");
  if (trial) await page.selectOption("#route", { index: 2 });
  await button("Apply");
  await ready();
  if (trial) await page.click("#start");
  else {
    await page.click("#championship");
    if (fixed) {
      await page.click("#" + mode + "Event");
      await button("Start challenge");
    } else if (cup) {
      await page.click("#careerEvent");
      await page.selectOption("#eraChoice", cup.id);
      await page.selectOption("#entryCar", String(car));
      await button("Enter season");
      await button("Start stage");
    } else {
      await page.click("#quickEvent");
      await button("Start championship");
    }
  }
  const started = Date.now();
  let total = 0,
    frames = 0;
  console.log("Real-time run", mode, cars[car][0], count, "stages");
  for (let stage = 0; stage < count; stage++) {
    await page.waitForSelector("#hud:not([hidden])");
    const seen = new Set();
    let previous = -1,
      unchanged = 0;
    for (;;) {
      await page.waitForTimeout(10_000);
      const stats = await page.evaluate(() => longRun());
      console.log(
        JSON.stringify({
          wall: Math.round((Date.now() - started) / 1000),
          ...stats,
        }),
      );
      frames += stats.frames;
      assert.deepEqual(errors, []);
      assert.equal(stats.lost, false);
      assert.equal(stats.stage, rounds[stage].stage);
      assert.equal(stats.vehicle, car);
      if (fixed)
        assert.equal(
          stats.id,
          [fixed.stage, fixed.variant, fixed.reverse ? "r" : "f"].join("-"),
        );
      assert.equal(stats.manual, manual);
      if (trial) assert.equal(stats.id, rounds[0].stage + "-2-f");
      assert.ok(stats.chunks < 45);
      if (stats.state === "finished" || stats.state === "replay") {
        assert.ok(stats.d >= stats.length);
        if (manual) assert.ok(stats.shifts > 3);
        total += stats.length;
        break;
      }
      assert.equal(stats.state, "race");
      unchanged = stats.d === previous ? unchanged + 1 : 0;
      assert.ok(unchanged < 4, "No forward progress in 40 seconds");
      previous = stats.d;
      const sector = Math.floor((stats.d / stats.length) * 4);
      if (!seen.has(sector)) {
        seen.add(sector);
        if (sector > 0 || stage === 0) await page.keyboard.press("c");
        await page.waitForTimeout(250);
        await shot("stage-" + stage + "-sector-" + sector);
      }
    }
    await page.waitForSelector("#modal[open]", { timeout: 40_000 });
    await shot("stage-" + stage + "-results");
    if (cup) {
      await page.click(".stageSplits summary");
      assert.equal(await page.locator(".sectorGap:visible").count(), 4);
      await page.click("[data-standings]");
      await shot("stage-" + stage + "-points");
      if (stage + 1 < count) {
        await button("Service park");
        for (const key of ["tires", "engine", "suspension"]) {
          const job = page.locator('[data-repair="' + key + '"]');
          if (await job.isEnabled()) await job.click();
        }
        await shot("stage-" + stage + "-service");
        await button("Start SS " + (stage + 2));
      }
    } else if (trial || fixed) {
      // An in-memory test server validates the real-time trace and returns
      // the finish as the sole posted personal best in this browser.
      await button("Leaderboard & ghost");
      await page.click("[data-share]");
      await page.fill("#driverAlias", "Test driver");
      const sent = page.waitForRequest(
        (r) =>
          r.method() === "POST" && r.url().includes("/api/rallye/v1/boards/"),
      );
      await button("Post time");
      const request = await sent;
      if (fixed) assert.ok(request.url().endsWith("/" + fixed.event));
      await page.locator(".scoreRow.isPlayer").waitFor();
      await shot("trial-posted");
      await page.click("[data-ghost]");
      await button("Race ghost");
      await page.waitForSelector("#hud:not([hidden])");
      assert.match(await page.textContent("#round"), /Test driver/);
    } else if (stage + 1 < count)
      await button("Continue to " + stages[stage + 1][0]);
  }
  assert.deepEqual(errors, []);
  if (cup && count === cup.rounds.length)
    assert.match(
      await page.textContent("#modal h2"),
      /^SEASON (CHAMPION|FINISH)$/,
    );
  if (!cup && count === stages.length)
    assert.equal(await page.textContent("#modal h2"), "CHAMPIONSHIP FINISH");
  console.log(
    "Completed",
    total / 1000,
    "km in",
    Math.round((Date.now() - started) / 1000),
    "seconds with",
    frames,
    "rendered race frames",
  );
} finally {
  await browser.close();
  await server.close();
}

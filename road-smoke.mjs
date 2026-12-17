import { verifyRun } from "./verify-run.js";
import { cars } from "./garage.js";
import { chromium } from "playwright";
import { createServer } from "vite";
import { driveLine } from "./test-driver.mjs";
import { stages, stageChoices } from "./locations.js";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const ghosts = process.env.GHOSTS === "1";
const wear = process.env.WEAR === "1";
const conditions = process.env.CONDITIONS ?? "Dynamic";
const daylight = process.env.DAYLIGHT ?? "Day";
assert.ok(["Clear", "Rain", "Snow", "Fog", "Dynamic"].includes(conditions));
assert.ok(["Day", "Dusk", "Night"].includes(daylight));
const selected =
  process.env.GARAGE === "1"
    ? cars.map((_, n) => n)
    : (process.env.CAR ?? "0").split(",").map(Number);
assert.ok(
  selected.length && selected.every((n) => Number.isInteger(n) && !!cars[n]),
);
const server = await createServer({
  server: { host: "127.0.0.1", port: 5199, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1152, height: 648 } });
page.setDefaultTimeout(45000);
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message.slice(0, 200));
});
page.on("console", (m) => {
  if (m.type() === "error") {
    errors.push(m.text());
    console.error(m.text().slice(0, 300));
  }
});
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({
      path: resolve(process.env.SHOTS, label + ".jpg"),
      quality: 90,
    });
};
try {
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\n" +
        driveLine.toString() +
        `
    window.courseTest={
      get stage(){return stage},
      get course(){return course},
      async load(i,j,r){
        if(state!=="menu")home();
        if(stage!==i || course.variant!==j || course.reverse!==r) {
          changeStage(i,j,r);
          await vehicleReady;
        }
      },
      async selectCar(index) {
        if (state!=="menu") home();
        if (vehicle!==index) {
          changeCar(index);
          await vehicleReady;
        }
        if(!car.userData.detailed)throw Error("Fallback car "+index);
      },
      enter(){
        body.damageEnabled=${wear};
        conditions=${JSON.stringify(conditions)};daylight=${JSON.stringify(daylight)};sound=false;applyConditions();start();
        cancelAnimationFrame(frame);
        clock.advance(3);
        $("countdown").textContent="";
      },
      place(d,where=0) {
        view=where;
        reset(d);
        body.v=17;
        sampleConditions(d);
        render(.04);
        return {chunks:course.surfaces.length,draws:renderer.info.render.calls,
          v:body.v,grip:course.grip,condition:course.weather,yaw:body.angle,
          point:car.position.toArray(), triangles:renderer.info.render.triangles};
      },
      drive(){
        reset(0);
        const b=body;
        let hits=0,stuck=0,flying=0,peakOffset=0,steps=0,maxChunks=0;
        const recoveries=[];
        let lastImpact;
        const across=new Set();
        const keys={};
        while(b.d<course.len && steps<course.len*32) {
          const prev=b.d;
          sampleConditions(prev);
          if(steps%300===0) {
            course.update(prev,steps/100);
            maxChunks=Math.max(maxChunks,course.surfaces.length);
            across.add(course.weather);
          }
          driveLine(course,b,keys);
          const resetNeeded=stepVehicle(b,course,car,vehicle,keys,.01);
          if(!Number.isFinite(b.d+b.v+b.X+b.height+b.angle))throw Error("Nonfinite state at "+prev);
          if(b.impact>0){
            hits++;
            lastImpact={at:Math.floor(b.d),x:+b.X.toFixed(2),kmh:Math.round(b.v*3.6)};
          }
          if(b.airborne)flying++;
          peakOffset=Math.max(peakOffset,Math.abs(b.X));
          stuck=b.d-prev<.002?stuck+1:0;
          if(stuck>120 || resetNeeded){
            recoveries.push({at:Math.floor(b.d), reason:resetNeeded?"off":"stopped", x:+b.X.toFixed(2),
              kmh:Math.round(b.v*3.6),yaw:+(b.angle-course.yaw(b.d)).toFixed(2),lastImpact});
            reset(Math.max(0,b.d));
            stuck=0;
          }
          steps++;
          if(${ghosts})replay.record(steps/100+3*recoveries.length,b);
        }
        render(.01);
        const run=${ghosts}?{...selection(),version:1,name:"Test",timeMs:steps*10+recoveries.length*3000,
          penalties:recoveries.length*3,signature:replay.signature,trace:replay.trace()}:undefined;
        return {run,id:course.id,car:vehicle,d:Math.floor(b.d),length:course.len,seconds:steps/100,peakOffset:+peakOffset.toFixed(2),resets:recoveries.length,recoveries,hits,flying,maxChunks,daylight,weather:[...across].join("/")};
      },
    };`,
    });
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await shot("stage-home");
  await page.click("#setup");
  await page.selectOption("#route", { index: 2 });
  await page.selectOption("#direction", "Reverse");
  await page.selectOption("#weather", "Dynamic");
  assert.match(await page.textContent("#routeDistance"), /13.60/);
  await shot("stage-picker");
  await page.getByText("Apply", { exact: true }).click();
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  assert.match(await page.textContent("#track"), /Lake District · Reverse/);
  await page.click("#setup");
  await page.selectOption("#route", { index: 0 });
  await page.getByText("Cancel", { exact: true }).click();
  assert.match(await page.textContent("#track"), /Lake District · Reverse/);
  const world = process.env.WORLD === "1";
  const matrix = world || process.env.MATRIX === "1";
  const list = world
    ? stages.flatMap((_, i) => [
        [i, 3, false],
        [i, 3, true],
      ])
    : matrix
      ? stages.flatMap((_, i) =>
          stageChoices(i).flatMap((_, j) => [
            [i, j, false],
            [i, j, true],
          ]),
        )
      : [
          [0, 0, false],
          [1, 0, false],
          [2, 1, true],
          [3, 2, true],
        ];
  let driven = 0;
  for (const entry of list) {
    const [i, j, r] = entry;
    const label = [i, j, r ? "r" : "f"].join("-");
    if (
      process.env.ONLY &&
      !process.env.ONLY.split(",").some((key) => label.startsWith(key))
    )
      continue;
    const sites = await page.evaluate(
      async ([i, j, r, first]) => {
        const t = window.courseTest;
        await t.load(i, j, r);
        await t.selectCar(first);
        t.enter();
        const c = t.course;
        return {
          len: c.len,
          sites: c.features,
          hairpins: c.route.hairpins,
          reverse: c.reverse,
        };
      },
      [...entry, selected[0]],
    );
    assert.equal(sites.reverse, r);
    const place = async (d, tag, view = 0) => {
      const sample = await page.evaluate(
        ([d, v]) => courseTest.place(d, v),
        [d, view],
      );
      assert.ok(
        sample.point.every(Number.isFinite) &&
          sample.chunks > 0 &&
          sample.draws > 0,
      );
      if (!matrix && tag === "start") console.log(label, sample);
      await shot(label + "-" + tag);
      return sample;
    };
    if (!matrix || process.env.SHOTS) {
      await place(0, "start");
      for (const type of ["crossing", "bridge", "village"]) {
        const site = sites.sites.find((s) => s.type === type);
        if (site) await place(site.start - (type === "crossing" ? 2 : 6), type);
      }
      if (sites.hairpins.length) await place(sites.hairpins[0] - 19, "hairpin");
      const storm = await place(sites.len * 0.34, "storm", 1);
      const fog = await place(sites.len * 0.67, "fog");
      assert.equal(
        storm.condition,
        conditions === "Dynamic"
          ? i === 2 && !world
            ? "Snow"
            : "Rain"
          : conditions,
      );
      assert.equal(
        fog.condition,
        conditions === "Dynamic" ? "Fog" : conditions,
      );
      await place(sites.len - 23, "finish");
    }

    for (const vehicle of selected) {
      if (vehicle !== selected[0]) {
        await page.evaluate(async (index) => {
          await courseTest.selectCar(index);
          courseTest.enter();
        }, vehicle);
      }
      const result = await page.evaluate(() => courseTest.drive());
      if (ghosts) {
        try {
          verifyRun(result.run);
          result.ghostBytes = result.run.trace.length;
        } catch (e) {
          throw new Error(
            "Rejected ghost " +
              label +
              " car " +
              vehicle +
              " " +
              conditions +
              " " +
              daylight +
              ": " +
              e.message,
            { cause: e },
          );
        }
        delete result.run;
      }
      driven++;
      console.log(JSON.stringify(result));
      assert.equal(result.car, vehicle);
      assert.equal(result.d, result.length);
      assert.ok(result.resets < result.length / 150);
      assert.ok(result.maxChunks < 45);
      assert.deepEqual(errors, []);
    }
  }
  assert.ok(driven > 0, "No matching stages");
  console.log("Stage checks passed", driven);
} finally {
  await browser.close();
  await server.close();
}

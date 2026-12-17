// A fresh browser page per car keeps the first switch meaningful. Report
// measurements instead of imposing a hardware-specific frame-time budget.
import { chromium } from "playwright";
import { createServer } from "vite";
import { cars } from "./garage.js";
import assert from "node:assert/strict";
const server = await createServer({
  server: { watch: null, hmr: false, host: "127.0.0.1", port: 5389 },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const profiles = [
  [0, "Dynamic"],
  [3, "Rain"],
  [1, "Clear"],
  [2, "Snow"],
  [2, "Dynamic"],
];
try {
  const results = [];
  for (const [index, [name]] of cars.entries()) {
    const [stage, weather] = profiles[index % profiles.length];
    const page = await browser.newPage({
      viewport: { width: 960, height: 540 },
    });
    page.on("pageerror", (err) => errors.push(err.message));
    await page.route("**/main.js*", async (route) => {
      const response = await route.fetch();
      const src =
        (await response.text()) +
        `
       window.measureView=async(stageIndex,index,mode)=>{
         sound=false;
         vehicle=index;
         conditions=mode;
         daylight="Dusk";
         changeStage(stageIndex);
         await vehicleReady;
         const next=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())));
         const t0=await next();
         start();
         cancelAnimationFrame(frame);
         const t1=performance.now();
         const startView=view;
         const startSignal=clock.signal;
         const startTime=clock.elapsed;
         clock.advance(3);
         reset(course.len*.34);
         sampleConditions(body.d);
         for(let i=0;i<10;i++){render(.016);await next();}
         const before=renderer.info.programs.length;
         const t2=await next();
         toggleView();
         const t3=performance.now();
         const t4=await next();
         render(.016);
         const t5=await next();
         return {startView,startSignal,startTime,view,inside:$("hud").classList.contains("driver"),
           start:Math.round(t1-t0),switch:Math.round(t3-t2),frame:Math.round(t4-t2),
           next:Math.round(t5-t4),newShaders:renderer.info.programs.length-before};
       };
     `;
      await route.fulfill({ response, body: src });
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForSelector("#menu:not([inert]) #start:enabled");
    const { startView, startSignal, startTime, view, inside, ...metrics } =
      await page.evaluate(
        (args) => measureView(...args),
        [stage, index, weather],
      );
    assert.equal(startView, 0);
    assert.equal(startSignal, "3");
    assert.equal(startTime, 0);
    assert.equal(view, 1);
    assert.ok(inside);
    assert.deepEqual(errors, []);
    results.push({ name, weather, ...metrics });
    await page.close();
  }
  console.table(results);
  const values = results.map((r) => r.switch).sort((a, b) => a - b);
  console.log(
    "First cockpit switch in ms (min, median, max)",
    values[0],
    values[Math.floor(values.length / 2)],
    values.at(-1),
  );
} finally {
  await browser.close();
  await server.close();
}

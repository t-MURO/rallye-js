import { chromium } from "playwright";
import { createServer } from "vite";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { driveLine } from "./test-driver.mjs";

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
  const errors = [];
  const button = (page, name) =>
    page.locator("#modal").getByRole("button", { name, exact: true }).click();
  const shot = async (page, label) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, "lobby-" + label + ".jpg"),
      });
  };
  const player = async (name, width) => {
    const page = await browser.newPage({ viewport: { width, height: 720 } });
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(name, e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text().slice(0, 200));
        console.error(name, m.text().slice(0, 200));
      }
    });
    // Only the intercepted test response gets a pilot. Keep the game clocks,
    // server, network and room lifecycle on their production code paths.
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
 window.lobbyPilot={
   started:()=>state==="race" && season?.lobby && !clock.waiting,
   snapshot:()=>({state,room:season?.room?.(),elapsed:clock?.elapsed,wear:!!body.wear,setup:selection()}),
   drive(fraction){
     if(!this.started())throw Error("Not started: "+state);
     let stuck=0;
     for(let i=0;body.d<course.len*fraction && i<course.len*35;i++){
       const before=body.d;
       if(i%300===0)course.update(before,clock.elapsed);
       driveLine(course,body,inputs);
       physics(.01);
       stuck=body.d-before<.002?stuck+1:0;
       if(stuck>120){recover();stuck=0}
     }
     if(!(body.d>=course.len*fraction))throw Error("Pilot stalled");
     if(fraction===1){cancelAnimationFrame(frame);finish();}
   }
 };`,
      });
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForSelector(
      "#menu:not([hidden]):not([inert]) #start:enabled",
    );
    await page.click("#championship");
    await page.click("#lobbyEvent");
    await page.fill("#lobbyName", name);
    return page;
  };
  const [a, b] = await Promise.all([player("Ari", 1000), player("Liv", 386)]);
  await shot(b, "join");
  await button(a, "Create room");
  const code = await a.innerText("#inviteCode");
  assert.equal(code.length, 6);
  await b.fill("#lobbyCode", code);
  await button(b, "Join room");
  await b.waitForSelector("#inviteCode");
  assert.equal(await b.isVisible('[data-action="1"]'), false);
  await Promise.all([button(a, "Ready"), button(b, "Ready")]);
  await a.waitForSelector('.lobbyPanel [data-action="1"]:enabled');
  await shot(a, "host");
  await shot(b, "guest");
  await button(a, "Start rally");
  console.log("Both drivers ready, server released start order");
  await a.waitForFunction(() => window.lobbyPilot.started());
  const host = await a.evaluate(() => window.lobbyPilot.snapshot());
  assert.equal(host.room.members[1].start - host.room.members[0].start, 5000);
  assert.ok(host.wear);
  assert.equal(await b.evaluate(() => !!window.lobbyPilot.started()), false);
  await a.evaluate(() => lobbyPilot.drive(0.22));
  await b.waitForFunction(() => window.lobbyPilot.started());
  await b.waitForFunction(
    () => lobbyPilot.snapshot().room.members[0].progress >= 20,
  );
  await b.evaluate(() => lobbyPilot.drive(0.4));
  await a.waitForFunction(
    () => lobbyPilot.snapshot().room.members[1].progress >= 38,
  );
  const guest = await b.evaluate(() => lobbyPilot.snapshot());
  assert.deepEqual(host.setup, guest.setup);
  await shot(b, "stage");
  console.log(
    "Both entries started 5 seconds apart and exchanged live progress",
  );
  await b.keyboard.press("Escape");
  await b.waitForSelector("#modal[open]");
  assert.equal(await b.getByText("Restart stage", { exact: true }).count(), 0);
  await button(b, "Resume");
  // Wait out the server's speed plausibility floor before completing the rest
  // of the stage in accelerated simulation.
  await b.waitForFunction(
    () => {
      const room = lobbyPilot.snapshot().room;
      return room.now - room.members[1].start >= 39000;
    },
    undefined,
    { timeout: 55000, polling: 500 },
  );
  for (const page of [a, b]) {
    await page.evaluate(() => lobbyPilot.drive(1));
    await page.click("#skip");
    await page.waitForSelector(".lobbyRows .lobbyMine progress[value='100']");
  }
  for (const page of [a, b]) {
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.lobbyRows progress[value="100"]').length ===
        2,
    );
    assert.equal(await page.locator(".lobbyEntry").count(), 2);
    assert.match(await page.innerText(".lobbyRows"), /Fastest/);
    await shot(page, page === a ? "results" : "mobile");
  }
  await button(a, "Leave room");
  await a.waitForSelector("#menu:not([hidden]):not([inert]) #start:enabled");
  await button(b, "Leave room");
  await b.waitForSelector("#menu:not([hidden]):not([inert]) #start:enabled");
  assert.deepEqual(errors, []);
  console.log(
    "Live rally passed two isolated profiles, shared setup, release, progress, pause, results and exit",
  );
} finally {
  await browser.close();
  await server.close();
}

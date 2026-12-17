import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

// Keep the test's season, ghosts and leaderboard separate from a running game.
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
    viewport: { width: 568, height: 320 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.pad = {
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [window.pad],
    });
  });
  const press = async (code) =>
    page.evaluate(async (code) => {
      const button = window.pad.buttons[code];
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      button.pressed = true;
      await frame();
      await frame();
      button.pressed = false;
      await frame();
      await frame();
    }, code);
  const focus = async (selector) => {
    const handle = page.locator(selector + ":focus");
    assert.equal(await handle.count(), 1, selector + " should be focused");
    assert.ok(
      await handle.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
        );
      }),
      selector + " is behind another control",
    );
  };
  const ready = () => page.waitForSelector("#menu:not([inert]) #start:enabled");
  await page.goto(server.resolvedUrls.local[0]);
  await ready();
  const key = (name) => page.keyboard.press(name);
  await key("ArrowLeft");
  await focus("#view");
  await key("ArrowRight");
  await focus("#start");
  await key("ArrowUp");
  await focus("#setup");
  await key("Enter");
  await focus("#route");
  await key("ArrowDown");
  await focus("#direction");
  await key("ArrowRight");
  assert.equal(await page.inputValue("#direction"), "Reverse");
  await key("Escape");
  await focus("#setup");
  await key("ArrowLeft");
  await focus("#next");
  await key("Enter");
  await ready();
  await focus("#next");
  await key("ArrowUp");
  await focus("#track");
  await key("ArrowUp");
  await focus("#championship");
  await key("ArrowRight");
  await focus("#audio");
  await key("ArrowRight");
  await focus("#settings");
  await key("Enter");
  await focus("#language");
  await key("ArrowDown");
  await focus("#damageEnabled");
  await key("ArrowDown");
  await focus("#ghost");
  const checked = await page.isChecked("#ghost");
  await key("Enter");
  assert.equal(await page.isChecked("#ghost"), !checked);
  await key("ArrowDown");
  await focus("#steerZone");
  const zone = Number(await page.inputValue("#steerZone"));
  await key("ArrowRight");
  assert.equal(Number(await page.inputValue("#steerZone")), zone + 1);
  // Closed steering-wheel controls must not trap focus before Done.
  await page.focus(".wheelSetup summary");
  for (
    let i = 0;
    i < 10 && !(await page.locator("#modal > button:focus").count());
    i++
  )
    await key("ArrowDown");
  await focus("#modal > button");
  await key("Enter");
  await focus("#settings");
  await key("ArrowRight");
  await focus("#championship");
  await key("Enter");
  await press(15);
  await focus("#quickEvent");
  assert.notEqual(
    await page
      .locator(":focus")
      .evaluate((el) => getComputedStyle(el).outlineStyle),
    "none",
  );
  await press(0);
  await page.locator(".rounds").waitFor();
  await press(1);
  await focus("#quickEvent");
  await press(0);
  await page.keyboard.press("Escape");
  await focus("#quickEvent");
  await press(13);
  await focus("#weeklyEvent");
  await press(0);
  await focus('[data-action="0"]');
  await press(15);
  await press(0);
  await focus('.boardPanel [data-action="0"]');
  await press(1);
  await focus('[data-action="1"]');
  await press(1);
  await focus("#weeklyEvent");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await focus("#careerEvent");
  await page.keyboard.press("Enter");
  await focus("#eraChoice");
  await press(15);
  assert.equal(await page.inputValue("#eraChoice"), "group4");
  await page.keyboard.press("Tab");
  await focus("#entryCar");
  await press(13);
  await focus("#levelChoice");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.inputValue("#levelChoice"), "Easy");
  await press(13);
  await press(0);
  await focus('[data-action="0"]');
  assert.match(await page.innerText("h2"), /GROUP 4/);
  await press(1);
  await focus("#careerEvent");

  // A portrait touch flow should protect an existing season. Restore the
  // selected tile after Cancel and ensure the hidden importer is skipped.
  await page.setViewportSize({ width: 320, height: 568 });
  await page.tap("#manageCareer");
  await page.tap('[data-action="0"]');
  await focus('[data-action="1"]');
  await page.keyboard.press("Enter");
  await focus("#manageCareer");
  await page.focus("#importRace");
  await page.keyboard.press("Tab");
  await focus('.eventHome [data-action="0"]');
  await page.keyboard.press("Escape");
  await press(13);
  await focus(".tile[aria-pressed=true]");
  await page.tap('[data-class="GROUP B"]');
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await press(13);
  await focus('[data-entry="4"]');
  await press(12);
  await focus('[data-class="GROUP 4"]');
  await press(1);

  // Seed the next service visit in this disposable profile.
  await page.evaluate(async () => {
    const { createCareerStore } = await import("/career.js");
    createCareerStore().active.finish(212, 0, {
      tires: 0.34,
      suspension: 0.2,
      engine: 0.1,
      drivetrain: 0,
      damage: 0,
    });
  });
  await page.reload();
  await ready();
  await press(3);
  await press(0);
  await focus('[data-repair="tires"]');
  await page.tap('[data-action="1"]');
  await focus("[data-stage]");
  await press(15);
  await focus("[data-standings]");
  assert.equal(
    await page.getAttribute("[data-standings]", "aria-pressed"),
    "true",
  );
  await page.keyboard.press("ArrowLeft");
  await focus("[data-stage]");
  assert.deepEqual(errors, []);
  console.log("Events, career, standings and garage navigation passed");
} finally {
  await browser.close();
  await server.close();
}

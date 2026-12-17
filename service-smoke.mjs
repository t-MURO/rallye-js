import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { resolve } from "node:path";

// Stage a real career service park without loading the 3D race scene.
const server = await createServer({
  server: { port: 5283, host: "127.0.0.1", hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/service-check", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/node_modules/@fontsource/barlow/latin-600.css">
    <link rel="stylesheet" href="/node_modules/@fontsource/barlow/latin-700.css">
    <link rel="stylesheet" href="/node_modules/@fontsource/barlow-condensed/latin-800.css">
    <dialog id="modal"></dialog>`,
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "service-check");
  await page.evaluate(async () => {
    await import("/style.css");
    const { createCareerUI } = await import("/career-ui.js");
    const { createPanels } = await import("/event-panel.js");
    const { mountService } = await import("/service-ui.js");
    const dialog = document.querySelector("dialog");
    const { navigateDialog } = await import("/controls.js");
    window.press = (key) => navigateDialog(dialog, (code) => code === key);
    const { show } = createPanels((title, content) => {
      dialog.innerHTML = "<h2>" + title + "</h2>" + content;
      if (!dialog.open) dialog.showModal();
    });
    const ui = createCareerUI({
      show,
      launch(_, _ghost, active) {
        window.departure = { wear: active.wear, elapsed: active.last.elapsed };
      },
    });
    const worn = {
      tires: 0.54,
      suspension: 0.76,
      drivetrain: 0.23,
      engine: 0.932,
      damage: 0.27,
    };
    window.enterPark = () => {
      const active = ui.store.start("group4", 4, "Club", 4711);
      active.finish(218, 0, worn);
      window.departure = null;
      ui.brief(active);
    };
    window.show = (value = worn, budget = 20) =>
      mountService(
        document.querySelector(".serviceArea"),
        value,
        (plan) => (window.plan = plan),
        budget,
      );
    window.enterPark();
    await document.fonts.ready;
  });
  const button = (key) => page.locator('[data-repair="' + key + '"]');
  for (const [width, height] of [
    [1360, 765],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.enterPark());
    const engine = button("engine");
    await engine.focus();
    await page.keyboard.press("Space");
    assert.equal(await engine.getAttribute("aria-pressed"), "true");
    assert.equal(
      await page.textContent(".serviceTime output"),
      "2 of 20 min left",
    );
    assert.ok(await button("tires").isDisabled());
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.repair),
      "engine",
    );
    await page.keyboard.press("Enter");
    await button("tires").click();
    await page.evaluate(() => {
      window.press(13);
      window.press(0);
    });
    assert.equal(
      await button("suspension").getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await page.textContent(".serviceTime output"),
      "4 of 20 min left",
    );
    await button("damage").click();
    assert.equal(
      await page.textContent(".serviceTime output"),
      "0 of 20 min left",
    );
    assert.ok(await engine.isDisabled());
    const overflow = await page.evaluate(() => {
      document.querySelector("dialog").scrollTop = 0;
      return [
        ...document.querySelectorAll(
          "dialog, [data-repair], .serviceName, .serviceCost",
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth)
        .map((el) => el.className || el.tagName);
    });
    assert.deepEqual(overflow, [], width + "px");
    const obscured = await page
      .locator("[data-repair]")
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const { left, top, width, height } = button.getBoundingClientRect();
            return !button.contains(
              document.elementFromPoint(left + width / 2, top + height / 2),
            );
          })
          .map((button) => button.dataset.repair),
      );
    assert.deepEqual(obscured, [], width + "px repairs covered by footer");
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, "service-" + width + ".png"),
      });
    await page.locator(".eventActions button").first().click();
    assert.deepEqual(await page.evaluate(() => window.departure), {
      wear: {
        tires: 0,
        suspension: 0,
        drivetrain: 0.23,
        engine: 0.932,
        damage: 0,
      },
      elapsed: 218,
    });
  }
  await page.evaluate(() => window.show({}, 20));
  assert.equal(await page.locator("[data-repair]:enabled").count(), 0);
  assert.match(await page.textContent(".serviceHint"), /No repairs needed/);
  await page.evaluate(() => window.show(undefined, 5));
  assert.equal(await page.locator("[data-repair]:enabled").count(), 2);
  assert.match(await page.textContent(".serviceHint"), /Select repairs/);
  await page.evaluate(() => window.show(undefined, 0));
  assert.equal(await page.locator("[data-repair]:enabled").count(), 0);
  assert.match(await page.textContent(".serviceHint"), /No repairs fit/);
  assert.deepEqual(errors, []);
  console.log(
    "Service toggles, keyboard and gamepad focus, budgets and four viewport sizes passed.",
  );
} finally {
  await browser.close();
  await server.close();
}

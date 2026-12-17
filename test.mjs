import { stages } from "./locations.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const url = new URL("./dist/index.html", import.meta.url).href;
  await page.goto(url);
  await page.waitForSelector("[data-quality=detailed]");
  async function checkFullscreen() {
    await page.keyboard.down("f");
    await page.waitForFunction(
      () => document.fullscreenElement === document.documentElement,
    );
    await page.keyboard.down("f");
    await page.keyboard.up("f");
    assert.ok(await page.evaluate(() => !!document.fullscreenElement));
    await page.keyboard.press("f");
    await page.waitForFunction(() => !document.fullscreenElement);
  }
  await checkFullscreen();
  await page.screenshot({ path: "/tmp/rallye-menu.jpg" });
  for (const [name] of [...stages.slice(1), stages[0]]) {
    const country = name.toUpperCase();
    await page.click("#next");
    await page.click("#right");
    await page.waitForSelector("[data-quality=detailed]");
    assert.equal(await page.innerText("#country"), country);
    if (country === "MONACO") {
      await page.click("#view");
      await page.click("#start");
      await page.waitForSelector("#hud.driver");
      await checkFullscreen();
      await page.keyboard.down("w");
      await page.waitForFunction(
        () => parseInt(document.querySelector("#speed").innerText) > 8,
      );
      await page.keyboard.up("w");
      await page.keyboard.down("Space");
      await page.waitForFunction(
        () => parseInt(document.querySelector("#speed").innerText) === 0,
        null,
        { timeout: 3500 },
      );
      await page.keyboard.down("w");
      await page.waitForTimeout(350);
      assert.equal(parseInt(await page.innerText("#speed")), 0);
      await page.keyboard.up("Space");
      await page.waitForFunction(
        () => parseInt(document.querySelector("#speed").innerText) > 5,
      );
      await page.keyboard.up("w");
      for (let i = 0; i < 3; i++) await page.keyboard.press("c");
      await page.waitForSelector("#hud:not(.driver)");
      await page.click("#pause");
      await page.getByRole("button", { name: "Stage select" }).click();
    }
  }
  await page.click("#view");
  await page.click("#start");
  await page.keyboard.down("ArrowUp");
  await page.waitForFunction(
    () => parseInt(document.querySelector("#speed").innerText) > 10,
  );
  await page.keyboard.up("ArrowUp");
  assert.ok(await page.isVisible("#hud.driver"));
  assert.ok(!(await page.isVisible("#cabin")));
  await page.keyboard.press("Escape");
  await page.getByText("Resume").click();
  await page.keyboard.press("r");
  await page.keyboard.press("c");
  assert.ok(!(await page.isVisible("#hud.driver")));
  assert.ok(!(await page.isVisible("#cabin")));
  await page.click("#pause");
  await page.getByRole("button", { name: "Stage select" }).click();
  await page.click("#settings");
  assert.equal(await page.locator("#assist").count(), 0);
  await page.click("#sound");
  await page.getByText("Done", { exact: true }).click();
  // Exercise the real finish trigger on a short test course.
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL(url), "utf8");
  const short = html.replace(/(Ouninpohja.{1,24})3[.]24/, "$1.01");
  assert.notEqual(short.length, html.length);
  await page.route("http://rally.test/", (route) =>
    route.fulfill({ contentType: "text/html", body: short }),
  );
  await page.goto("http://rally.test/");
  await page.click("#start");
  await page.keyboard.down("w");
  await page.click("#skip", { timeout: 20000 });
  await page.getByText("STAGE FINISH").waitFor({ timeout: 15000 });
  assert.ok(
    await page.evaluate(() =>
      Object.keys(localStorage).some(
        (key) =>
          key.startsWith("rallye-v3-") &&
          JSON.parse(localStorage.getItem(key)).at(-1) > 0,
      ),
    ),
  );
  await page.getByText("Race again").click();
  assert.ok(await page.isVisible("#hud"));
  assert.deepEqual(errors, []);
  console.log(
    "Offline launch, fullscreen, stage and car selection, driving, cockpit, pause, restart, settings and shortened finish passed.",
  );
} finally {
  await browser.close();
}

import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Exercise the release controls without exposing the simulation to the page.
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 896, height: 504 },
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
page.setDefaultTimeout(25000);
const gear = (value) =>
  page.waitForFunction(
    (value) => document.getElementById("gear").textContent === value,
    String(value),
  );
const speed = (value) =>
  page.waitForFunction(
    (value) => Number(document.getElementById("speed").textContent) >= value,
    value,
  );
const button = (name) =>
  page.getByRole("button", { name, exact: true }).click();
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: resolve(process.env.SHOTS, label + ".jpg") });
};
try {
  await page.goto(
    process.argv[2] ?? pathToFileURL(resolve("dist/index.html")).href,
  );
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  const duplicateIds = await page.evaluate(() => {
    const ids = Array.from(document.querySelectorAll("[id]"), (el) => el.id);
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
  assert.deepEqual(duplicateIds, []);
  await page.click("#settings");
  await page.uncheck("#sound");
  await button("Done");
  await page.click("#setup");
  assert.equal(await page.inputValue("#gearbox"), "Auto");
  assert.equal(await page.inputValue("#tires"), "Auto");
  await page.selectOption("#gearbox", "Manual");
  await page.selectOption("#weather", "Rain");
  assert.match(await page.textContent("#setupHint"), /Wet/);
  await page.selectOption("#weather", "Clear");
  await page.selectOption("#tires", "Gravel");
  await shot("gear-setup");
  await button("Apply");
  await page.click("#setup");
  assert.equal(await page.inputValue("#gearbox"), "Manual");
  assert.equal(await page.inputValue("#tires"), "Gravel");
  await page.selectOption("#gearbox", "Auto");
  await button("Cancel");
  await page.click("#start");
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await speed(30);
  await gear(1);
  assert.ok(
    Number(await page.textContent("#rpm")) > 2000,
    "tachometer should work with audio muted",
  );
  await page.keyboard.down("e");
  await gear(2);
  await page.keyboard.down("e"); // browser auto-repeat
  await page.keyboard.up("e");
  await speed(38);
  assert.doesNotMatch(await page.innerText("#telemetry"), /boost/i);
  await shot("gear-driving");
  assert.equal(await page.textContent("#gear"), "2");
  await page.keyboard.up("w");
  await page.keyboard.press("Escape");
  await page.keyboard.press("q");
  const pausedTime = await page.textContent("#time");
  await page.getByRole("button", { name: "Settings", exact: true }).tap();
  assert.equal(await page.isChecked("#sound"), false);
  await page.fill("#fov", "82");
  await page.check("#damageEnabled");
  await button("Done");
  assert.match(await page.innerText("#modal"), /PAUSED[\s\S]*Damage off/);
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.innerText(":focus"), "Settings");
  await page.keyboard.press("Enter");
  assert.equal(await page.inputValue("#fov"), "82");
  assert.equal(await page.isChecked("#damageEnabled"), true);
  await page.keyboard.press("Escape");
  await page.getByText("PAUSED", { exact: true }).waitFor();
  assert.equal(await page.textContent("#time"), pausedTime);
  assert.equal(await page.textContent("#gear"), "2");
  await shot("pause-settings");
  await button("Resume");
  await page.waitForFunction(
    () => Number(document.getElementById("speed").textContent) < 34,
  );
  assert.equal(await page.textContent("#gear"), "2");
  await page.keyboard.press("q");
  await gear(1);
  // Let the sequential box finish the downshift before requesting another.
  const shiftTime = await page.textContent("#time");
  await page.waitForFunction((start) => {
    const seconds = (value) => Number(value.split(":")[1]);
    return (
      seconds(document.getElementById("time").textContent) >
      seconds(start) + 0.3
    );
  }, shiftTime);
  await page.locator('[data-shift="1"]').tap();
  await gear(2);
  await page.keyboard.press("r");
  await gear(1);
  await page.keyboard.down("s");
  await gear("R");
  await page.waitForFunction(
    () => document.getElementById("note").textContent === "WRONG WAY",
  );
  await page.keyboard.up("s");
  await page.keyboard.press("Escape");
  await button("Main menu");
  await page.click("#setup");
  await page.selectOption("#gearbox", "Auto");
  await button("Apply");
  await page.click("#start");
  await page.keyboard.down("w");
  await gear(2);
  await page.keyboard.up("w");
  await page.click("#pause");
  await page.waitForSelector("#modal .wearReport");
  await button("Settings");
  await button("Done");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#modal", { state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "Passed manual keyboard and touch, muted instruments, reverse, recovery and automatic upshift",
  );
} finally {
  await browser.close();
}

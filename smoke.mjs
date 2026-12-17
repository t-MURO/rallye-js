import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const name = process.env.BROWSER ?? "chrome";
const engines = { chrome: chromium, firefox, webkit };
assert.ok(Object.hasOwn(engines, name), "Use chrome, firefox or webkit");
const browser = await engines[name].launch(
  name === "chrome"
    ? { channel: "chrome", args: ["--enable-unsafe-swiftshader"] }
    : {},
);
console.log("Testing", name, browser.version());
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message.slice(0, 200));
});
page.on("console", (msg) => {
  if (msg.type() === "error") {
    errors.push(msg.text().slice(0, 200));
    console.error(msg.text().slice(0, 200));
  }
});
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: resolve(process.env.SHOTS, label + ".jpg") });
};
const ready = async () => {
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await page.waitForSelector("#model[data-quality=detailed]");
  console.log(await page.innerText("#country"), await page.innerText("#model"));
};
try {
  await page.goto(
    process.argv[2] ?? pathToFileURL(resolve("dist/index.html")).href,
  );
  await ready();
  await shot("menu-new");
  assert.match(await page.title(), /Rallye JS/);
  await page.click("#setup");
  await page.selectOption("#weather", "Rain");
  await page.selectOption("#daylight", "Night");
  await page.getByText("Apply", { exact: true }).click();
  assert.equal(await page.textContent("#conditions"), "Rain · Night");
  await page.click("#setup");
  await page.selectOption("#weather", "Clear");
  await page.getByText("Cancel", { exact: true }).click();
  assert.equal(await page.textContent("#conditions"), "Rain · Night");
  await page.click("#settings");
  assert.equal(await page.locator("#assist").count(), 0);
  assert.equal(await page.isChecked("#damageEnabled"), false);
  await page.check("#damageEnabled");
  await page.click("#modal button");
  await page.click("#settings");
  assert.equal(await page.isChecked("#damageEnabled"), true);
  await page.uncheck("#damageEnabled");
  assert.equal(await page.isChecked("#spoken"), false);
  await page.fill("#fov", "80");
  assert.equal(await page.innerText("#degrees"), "80°");
  await page.click("#modal button");
  await page.keyboard.press("f");
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.keyboard.press("f");
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.click("#start");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => document.querySelector("#countdown").textContent === "2",
  );
  assert.equal(await page.innerText("#time"), "00:00.000");
  await shot("count");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#modal[open]");
  assert.match(await page.innerText("#modal"), /Damage off/);
  await page.getByText("Resume", { exact: true }).click();
  await page.keyboard.up("w");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => parseInt(document.querySelector("#speed").innerText) > 35,
  );
  await shot("chase");
  for (const name of ["cockpit", "hood", "bumper", "back"]) {
    await page.keyboard.press("c");
    await shot(name);
  }
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.waitForFunction(() =>
    document.querySelector("#split").textContent.includes("RESET"),
  );
  await page.keyboard.press("Escape");
  await page.getByText("Stage select", { exact: true }).click();
  for (let i = 1; i < 4; i++) {
    await page.click("#next");
    await ready();
    await page.click("#right");
    await ready();
    await page.click("#start");
    await page.keyboard.press("c");
    await page.keyboard.press("Escape");
    await page.getByText("Stage select", { exact: true }).click();
  }
  await page.setViewportSize({ width: 390, height: 780 });
  await shot("phone");
  assert.deepEqual(errors, []);
  console.log("Passed");
} finally {
  await browser.close();
}

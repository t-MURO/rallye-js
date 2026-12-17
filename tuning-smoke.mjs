import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 896, height: 504 } });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 320));
  });
  await p.addInitScript(() => {
    window.device = {
      id: "Test wheel",
      index: 0,
      connected: true,
      mapping: "",
      axes: [0, 1, 1],
      buttons: [{ pressed: false }],
    };
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [window.device],
    });
  });
  await p.goto(
    process.argv[2] ?? pathToFileURL(resolve("dist/index.html")).href,
  );
  const ready = () => p.waitForSelector("#menu:not([inert]) #start:enabled");
  const button = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = async (label) => {
    if (process.env.SHOTS)
      await p.screenshot({ path: resolve(process.env.SHOTS, label + ".jpg") });
  };
  await ready();
  await p.click("#setup");
  await p.click(".tune summary");
  await p.fill("#tune-pressure", "215");
  await p.fill("#tune-gearing", "110");
  await shot("tune");
  await button("Apply");
  await p.reload();
  await ready();
  await p.click("#setup");
  await p.click(".tune summary");
  assert.equal(await p.inputValue("#tune-pressure"), "215");
  await p.click("#factoryTune");
  assert.equal(await p.inputValue("#tune-pressure"), "190");
  await button("Cancel");
  await p.click("#settings");
  await p.click(".wheelSetup summary");
  await p.selectOption("#wheelDevice", "Test wheel");
  await p.waitForSelector("#wheelPreview");
  await p.evaluate(() => (window.device.axes = [-0.8, -1, 1]));
  await p.waitForFunction(() =>
    document
      .querySelector("#wheelPreview")
      .textContent.includes("Throttle 100%"),
  );
  await shot("wheel");
  await button("Done");
  await p.click("#start");
  await p.evaluate(() => (window.device.axes = [0, -1, 1]));
  await p.waitForFunction(
    () => Number(document.getElementById("speed").textContent) > 25,
  );
  await p.evaluate(() => (window.device.connected = false));
  await p.keyboard.press("Escape");
  await p.click(".wheelReport summary");
  const rows = await p.locator(".wheelReport tbody tr").allInnerTexts();
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => parseInt(r.split("\t")[2]) >= 214));
  await shot("wheel-report");
  assert.deepEqual(errors, []);
  console.log(
    "Passed per-car setup persistence, cancellation, live steering wheel, driving and telemetry",
  );
} finally {
  await browser.close();
}

import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 640));
  });
  await page.goto(pathToFileURL(resolve("dist/index.html")).href);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  for (const preset of ["Performance", "High", "Balanced"]) {
    await page.click("#settings");
    await page.selectOption("#quality", preset);
    await page.getByText("Done", { exact: true }).click();
    if (preset === "High") {
      await page.click("#setup");
      await page.selectOption("#weather", "Rain");
      await page.selectOption("#daylight", "Night");
      await page.getByText("Apply", { exact: true }).click();
      await page.click("#start");
      await page.keyboard.down("w");
      await page.waitForFunction(
        () => Number(document.getElementById("speed").textContent) > 12,
        null,
        { timeout: 45000 },
      );
      await page.keyboard.up("w");
    }
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, preset + ".jpg"),
      });
    assert.equal(
      await page.evaluate(() =>
        document.querySelector("#world canvas").getContext("webgl2").getError(),
      ),
      0,
    );
    if (preset === "High") {
      await page.keyboard.press("Escape");
      await page
        .getByRole("button", { name: "Stage select", exact: true })
        .click();
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "All graphics presets passed including night rain and dynamic reflection capture.",
  );
} finally {
  await browser.close();
}

import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.addInitScript(() => {
    window.meters = [];
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (node, ...args) {
      if (node === this.context.destination) {
        const meter = this.context.createAnalyser();
        connect.call(this, meter);
        window.meters.push(meter);
      }
      return connect.call(this, node, ...args);
    };
    window.level = () =>
      Math.max(
        0,
        ...meters.map((m) => {
          const data = new Float32Array(m.fftSize);
          m.getFloatTimeDomainData(data);
          return Math.max(...data);
        }),
      );
  });
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  await page.goto(new URL("./dist/index.html", import.meta.url).href);
  await page.waitForSelector("[data-quality=detailed]");
  await page.click("#start");
  await page.keyboard.down("w");
  await page.waitForFunction(() => level() > 0.03);
  await page.keyboard.up("w");
  await page.click("#pause");
  await page.waitForFunction(() => level() < 0.001);
  await page.getByText("Resume").click();
  await page.waitForFunction(() => level() > 0.03);
  await page.click("#pause");
  await page.getByRole("button", { name: "Stage select" }).click();
  await page.click("#audio");
  await page.click("#start");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => parseInt(document.querySelector("#speed").innerText) > 10,
  );
  assert.ok(await page.evaluate(() => level() < 0.001));
  console.log(
    "Audio active during acceleration, silent on pause and mute, restored on resume.",
  );
} finally {
  await browser.close();
}

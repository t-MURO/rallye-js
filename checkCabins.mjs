import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { cars } from "./garage.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const output = process.env.SHOTS ?? "/tmp/rallye-cabins";
await mkdir(output, { recursive: true });
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  let p = await b.newPage({ viewport: { width: 1440, height: 840 } });
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });
  await p.goto(
    process.argv[2] || new URL("./dist/index.html", import.meta.url).href,
  );
  for (let i = 0; i < cars.length; i++) {
    if (i) await p.click("#right");
    await p.waitForSelector("[data-quality=detailed]");
    await p.screenshot({
      path: resolve(output, "car" + i + "menu.jpg"),
      quality: 94,
    });
    await p.mouse.move(1050, 420);
    await p.mouse.down();
    await p.mouse.move(740, 420, { steps: 3 });
    await p.mouse.up();
    await p.screenshot({
      path: resolve(output, "car" + i + "rear.jpg"),
      quality: 94,
    });
    await p.locator("#turntable").press("Home");
    await p.click("#view");
    await p.click("#start");
    await p.waitForSelector("#hud.driver");
    const snap = async (n) =>
      p.screenshot({
        path: resolve(output, "cab" + i + n + ".jpg"),
        quality: 94,
      });
    await snap("start");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () => parseInt(document.querySelector("#speed").innerText) > 24,
    );
    await p.keyboard.down("a");
    await p.waitForTimeout(280);
    await snap("drive");
    await p.keyboard.up("a");
    await p.keyboard.up("w");
    for (const [mode, name] of [
      ["Hood", "hood"],
      ["Bumper", "bumper"],
      ["Third person", "chase"],
    ]) {
      await p.keyboard.press("c");
      assert.equal(await p.textContent("#mode"), mode);
      if (name !== "chase") await snap(name);
    }
    await p.waitForSelector("#hud:not(.driver)");
    await snap("chase");
    await p.keyboard.down("s");
    await p.waitForTimeout(140);
    await snap("brake");
    await p.keyboard.up("s");
    await p.click("#pause");
    await p.getByRole("button", { name: "Stage select" }).click();
    assert.deepEqual(errors, []);
    console.log("passed", i, cars[i][0]);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}

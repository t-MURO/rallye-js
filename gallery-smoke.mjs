import { chromium } from "playwright";
import { cars } from "./garage.js";
import { stages } from "./locations.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 1440, height: 855 },
  });
  const shot = async (label) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, label + ".jpg"),
        quality: 90,
      });
  };
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });
  const ready = async () => {
    await page.waitForSelector("#menu:not([inert]) #start:enabled");
    assert.equal(await page.getAttribute("#model", "data-quality"), "detailed");
    assert.deepEqual(errors, []);
  };
  await page.goto(
    process.argv[2] ?? pathToFileURL(resolve("dist/index.html")).href,
  );
  await ready();
  await shot("home");
  await page.click("#garage");
  const count = async () => await page.locator(".tile:visible").count();
  assert.equal(await count(), cars.length);
  const loaded = async () =>
    page.waitForFunction(() =>
      [...document.querySelectorAll(".gallery img")].every(
        (i) => i.complete && i.naturalWidth,
      ),
    );
  await loaded();
  await shot("garage");
  await page.click('[data-class="GROUP B"]');
  assert.equal(await count(), cars.filter((c) => c[6] === "GROUP B").length);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  assert.equal(await count(), 1);
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.getAttribute(":focus", "data-entry"), "4");
  await page.keyboard.press("ArrowUp");
  assert.equal(await page.getAttribute(":focus", "data-class"), "GROUP 4");
  await page.click('[data-class="ALL"]');
  await page.click('[data-entry="4"]');
  await ready();
  await shot("stratos");
  await page.click("#countryPicker");
  assert.equal(await count(), stages.length);
  await loaded();
  await shot("countries");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await ready();
  assert.equal(await page.textContent("#country"), "MONACO");
  for (let i = 0; i < cars.length; i++) {
    await page.click("#garage");
    await page.click('[data-entry="' + i + '"]');
    await ready();
    assert.equal(await page.textContent("#model"), cars[i][0]);
    if (i >= 4) await shot("car-" + i);
  }
  for (let n = 0; n < stages.length; n++) {
    await page.click("#countryPicker");
    await page.click('[data-entry="' + n + '"]');
    await ready();
    assert.equal(
      await page.textContent("#country"),
      stages[n][0].toUpperCase(),
    );
    await shot("country-" + n);
  }
  await page.click("#garage");
  await page.click('[data-entry="9"]');
  await ready();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [740, 414],
    [768, 1024],
    [1040, 650],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const bad = await page.evaluate(() => {
      const boxes = [
        "#garage",
        "#start",
        "#view",
        "#countryPicker",
        "#setup",
        "#prev",
        "#next",
        "#settings",
        "#model",
        "#spec",
        "#era",
      ].map((q) => [q, document.querySelector(q).getBoundingClientRect()]);
      return boxes
        .filter(
          ([, b]) =>
            b.x < 0 ||
            b.y < 0 ||
            b.right > innerWidth + 1 ||
            b.bottom > innerHeight + 1,
        )
        .map(([q]) => q);
    });
    assert.deepEqual(bad, [], width + "px");
    await shot("menu-" + width);
    for (const id of ["garage", "countryPicker"]) {
      await page.click("#" + id);
      await loaded();
      assert.ok(
        await page.evaluate(
          () =>
            document.querySelector("#modal").scrollWidth <=
            document.querySelector("#modal").clientWidth + 1,
        ),
      );
      await shot(id + "-" + width);
      const geometry = await page.evaluate(() => {
        const grid = document.querySelector(".gallery");
        for (const tile of grid.querySelectorAll(".tile")) {
          const label = tile
            .querySelector("span:last-child")
            .getBoundingClientRect();
          if (label.bottom > tile.getBoundingClientRect().bottom + 1)
            throw new Error("Clipped card " + tile.textContent.trim());
        }
        const rect = grid.getBoundingClientRect();
        const top = document
          .querySelector("#modal > button")
          .getBoundingClientRect().top;
        grid.scrollTop = grid.scrollHeight;
        const end = grid.lastElementChild.getBoundingClientRect();
        return [
          rect.height > 90,
          rect.bottom <= innerHeight,
          end.bottom <= rect.bottom + 1,
          top ===
            document.querySelector("#modal > button").getBoundingClientRect()
              .top,
        ];
      });
      assert.deepEqual(geometry, [true, true, true, true], id + " " + width);
      await page.keyboard.press("Escape");
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.tap("#garage");
  await page.tap('[data-class="WRC"]');
  await page.tap('[data-entry="14"]');
  await ready();
  assert.equal(await page.textContent("#model"), cars[14][0]);
  await page.tap("#countryPicker");
  await page.tap('[data-entry="8"]');
  await ready();
  assert.equal(await page.textContent("#country"), "ITALY");
  assert.deepEqual(errors, []);
  console.log(
    "Passed",
    cars.length,
    "detailed cars,",
    stages.length,
    "countries, keyboard navigation, filtering and six layouts",
  );
} finally {
  await browser.close();
}

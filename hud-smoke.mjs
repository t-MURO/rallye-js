import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [412, 915],
  [568, 320],
  [640, 360],
  [667, 375],
  [740, 360],
  [844, 390],
  [896, 414],
  [768, 1024],
  [1024, 768],
  [1400, 850],
];
const errors = [];
const overlaps = [];
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(new URL("./dist/index.html", import.meta.url).href);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  const snap = async (label) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, label + ".jpg"),
        quality: 90,
      });
  };
  async function check(width, height, ids, label) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const collisions = await page.evaluate((keys) => {
      const issues = [];
      const visible = [];
      for (const id of keys) {
        const el = document.querySelector(id);
        if (!el || !el.getClientRects().length) continue;
        const r = el.getBoundingClientRect();
        if (
          r.left < -0.5 ||
          r.top < -0.5 ||
          r.right > innerWidth + 0.5 ||
          r.bottom > innerHeight + 0.5
        )
          issues.push(id + " outside");
        if (el.scrollWidth > el.clientWidth + 2 && id !== "#noteQueue")
          issues.push(id + " clipped");
        for (const [name, b] of visible) {
          const w = Math.min(r.right, b.right) - Math.max(r.left, b.left);
          const h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
          if (w > 1 && h > 1)
            issues.push(
              [name, id, Math.round(w) + "x" + Math.round(h)].join(" "),
            );
        }
        visible.push([id, r]);
      }
      return issues;
    }, ids);
    if (collisions.length) overlaps.push([width, height, label, collisions]);
    await snap(label + "-" + width + "-" + height);
  }
  for (const [width, height] of sizes)
    await check(
      width,
      height,
      ["header .logo", "#championship", "#audio", "#settings"],
      "header",
    );
  await page.tap("#start");
  await page.waitForSelector("#hud:not([hidden])");
  // Freeze just the browser test. Use a long name, a warning, two notes and
  // a split together to test the timing HUD without a several-minute drive.
  await page.evaluate(() => {
    const fields = {
      round: "WWWWWWWWWWWWWWWWWWWW · 14:59.983",
      damage: "Limp · Drivetrain 100%",
      time: "15:02.113",
      note: "HAIRPIN LEFT · 100 m",
      noteQueue: "CREST   /   RIGHT 3 TIGHTENS",
      split: "S3  03:42.190  +123.32 s",
      speed: "108",
      rpm: "5500",
      gear: "4",
      gearMode: "MAN",
      countdown: "",
    };
    window.sampleHud = () => {
      for (const [k, v] of Object.entries(fields))
        document.getElementById(k).textContent = v;
      document.getElementById("touch").classList.add("manual");
    };
  });
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    document.getElementById("modal").close();
    document.getElementById("hud").hidden = false;
    window.sampleHud();
  });
  for (const [width, height] of sizes)
    await check(
      width,
      height,
      [
        "#round",
        "#damage",
        "#switches",
        "#time",
        "#pause",
        "#swap",
        "#note",
        "#noteQueue",
        "#split",
        "#progress",
        "#telemetry",
        "#touch",
      ],
      "hud",
    );
  console.log(JSON.stringify(overlaps));
  assert.deepEqual(errors, []);
  assert.equal(overlaps.length, 0);
  console.log(
    "Menu and competition HUD fit",
    sizes.length,
    "touchscreen sizes",
  );
} finally {
  await browser.close();
}

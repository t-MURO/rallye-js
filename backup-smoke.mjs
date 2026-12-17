// Take a service-park save from the standalone game to a different origin.
import { chromium } from "playwright";
import { preview } from "vite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createCareerStore } from "./career.js";

process.env.RALLYE_DATABASE = ":memory:";
const server = await preview({
  preview: { port: 0, host: "127.0.0.1" },
  logLevel: "error",
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const key = "rallye-career-1";
const button = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const saved = (page) => page.evaluate((key) => localStorage.getItem(key), key);
const entry = async (url, value) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 720 } });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
      localStorage.setItem(
        "rallye-player-1",
        JSON.stringify({ name: "Private", key: "test-secret" }),
      );
    },
    { key, value },
  );
  await page.goto(url);
  await page.waitForSelector("#menu:not([inert]) #start:enabled");
  await page.click("#championship");
  await page.click("#driverProfile");
  return page;
};
const createSave = (seeded) => {
  let value = null;
  const store = createCareerStore({
    getItem: () => value,
    setItem: (_, text) => {
      value = text;
    },
  });
  if (seeded) {
    const career = store.start("groupb", 1, "Club", 42);
    career.finish(231.1, 3, {
      tires: 0.22,
      suspension: 0.1,
      engine: 0.4,
      drivetrain: 0.3,
      damage: 0.6,
    });
    career.queueRepairs(["tires", "damage"]);
    career.configure({ manual: true, tires: "Snow" });
  } else store.start("group4", 4);
  return value;
};
try {
  const original = createSave(true);
  const from = await entry(
    new URL("./dist/index.html", import.meta.url).href,
    original,
  );
  const wait = from.waitForEvent("download");
  await button(from, "Save backup");
  const file = await wait;
  const data = await readFile(await file.path());
  assert.ok(!data.toString().includes("test-secret"));
  await from.close();
  const target = createSave(false);
  const to = await entry(server.resolvedUrls.local[0], target);
  const upload = async (buffer) => {
    const picker = to.waitForEvent("filechooser");
    await button(to, "Restore backup");
    await (
      await picker
    ).setFiles({
      name: file.suggestedFilename(),
      mimeType: "application/json",
      buffer,
    });
  };
  await upload(Buffer.from("{}"));
  await to.getByText(/Choose a valid Rallye JS career backup/).waitFor();
  assert.equal(await saved(to), target);
  await upload(data);
  await to.getByRole("button", { name: "Cancel" }).waitFor();
  assert.equal(
    await to.evaluate(() => document.activeElement.textContent),
    "Cancel",
  );
  await to.keyboard.press("Enter");
  assert.equal(await saved(to), target);
  await upload(data);
  await button(to, "Restore career");
  await to.locator("#careerEvent").waitFor();
  assert.deepEqual(JSON.parse(await saved(to)), JSON.parse(original));
  await to.reload();
  await to.click("#championship");
  await to.click("#careerEvent");
  await to.locator(".servicePark").waitFor();
  assert.equal(await to.locator("[data-repair][aria-pressed=true]").count(), 2);
  assert.equal(await to.inputValue("#careerTires"), "Snow");
  assert.equal(await to.inputValue("#careerGearbox"), "Manual");
  assert.deepEqual(errors, []);
  console.log(
    "Restored an offline service stop in the served game. Invalid and canceled imports left the prior career in place.",
  );
} finally {
  await browser.close();
  await server.close();
}

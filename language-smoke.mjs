import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const ready = () => page.waitForSelector("#menu:not([inert]) #start:enabled");
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, name + ".jpg"),
      });
    if (process.env.REPORT)
      console.log(
        name,
        await page
          .locator(
            "#modal[open], #menu:not([hidden]):not(:has(~ dialog[open]))",
          )
          .first()
          .innerText()
          .then((s) => s.slice(0, 1200)),
      );
  };
  const set = async (locale) => {
    await page.selectOption("#language", locale);
    assert.equal(await page.getAttribute("html", "lang"), locale);
  };
  const escape = () => page.keyboard.press("Escape");
  await page.goto(
    process.argv[2] ?? pathToFileURL(resolve("dist/index.html")).href,
  );
  await ready();
  await page.click("#settings");
  await set("de");
  await shot("de-options");
  await button("Fertig");
  assert.equal(await page.textContent("#country"), "FINNLAND");
  assert.match(await page.title(), /Hauptmenü/);
  await page.reload();
  await ready();
  for (const [locale, menu, apply, done, pause, settings, resume, home] of [
    [
      "de",
      "HAUPTMENÜ",
      "Übernehmen",
      "Fertig",
      "PAUSIERT",
      "Einstellungen",
      "Fortsetzen",
      "Hauptmenü",
    ],
    [
      "es",
      "MENÚ PRINCIPAL",
      "Aplicar",
      "Listo",
      "EN PAUSA",
      "Ajustes",
      "Reanudar",
      "Menú principal",
    ],
  ]) {
    assert.equal(await page.getAttribute("html", "lang"), locale);
    assert.equal((await page.textContent(".eyebrow")).trim(), menu);
    await shot(locale + "-menu");
    await page.click("#setup");
    await page.selectOption("#weather", "Rain");
    await page.selectOption("#daylight", "Night");
    await page.selectOption("#gearbox", "Manual");
    await page.selectOption("#direction", "Reverse");
    assert.equal(
      await page.locator("#weather option:checked").innerText(),
      locale === "de" ? "Regen" : "Lluvia",
    );
    await shot(locale + "-setup");
    await button(apply);
    await ready();
    assert.equal(
      await page.textContent("#conditions"),
      locale === "de" ? "Regen · Nacht" : "Lluvia · Noche",
    );
    await page.click("#setup");
    for (const [id, value] of Object.entries({
      weather: "Rain",
      daylight: "Night",
      gearbox: "Manual",
      direction: "Reverse",
    }))
      assert.equal(await page.inputValue("#" + id), value);
    await escape();
    await page.click("#garage");
    await shot(locale + "-garage");
    await escape();
    await page.click("#championship");
    await shot(locale + "-events");
    for (const [name, id, german, spanish] of [
      ["career", "careerEvent", "NEUE SAISON", "NUEVA TEMPORADA"],
      ["world", "explorerEvent", "STRECKENÜBERSICHT", "EXPLORAR TRAMOS"],
      ["builder", "builderEvent", "RALLYE PLANEN", "CREAR RALLY"],
      ["privateer", "privateerEvent", "TEAM GRÜNDEN", "CREAR EQUIPO"],
      ["lobby", "lobbyEvent", "LIVE-RALLYE", "RALLY EN LÍNEA"],
      ["board", "stageScores", "RANGLISTE", "CLASIFICACIÓN"],
      ["profile", "driverProfile", "FAHRERPROFIL", "HISTORIAL"],
    ]) {
      await page.click("#" + id);
      assert.equal(
        await page.innerText("#modal h2"),
        locale === "de" ? german : spanish,
      );
      await shot(locale + "-" + name);
      await escape();
    }
    await escape();
    await page.setViewportSize({ width: 360, height: 720 });
    await shot(locale + "-mobile");
    await page.click("#start");
    await page.waitForSelector("#hud:not([hidden])");
    await escape();
    assert.equal(await page.innerText("#modal h2"), pause);
    const time = await page.textContent("#time");
    await shot(locale + "-pause");
    await button(settings);
    await shot(locale + "-mobile-settings");
    await set(locale === "de" ? "es" : "de");
    await escape();
    await button(locale === "de" ? "Ajustes" : "Einstellungen");
    await set(locale);
    await button(done);
    assert.equal(await page.textContent("#time"), time);
    await button(resume);
    await page.keyboard.down("ArrowUp");
    await page.waitForFunction(
      () => Number(document.getElementById("speed").textContent) > 5,
    );
    await page.keyboard.up("ArrowUp");
    await escape();
    await button(home);
    await ready();
    await page.setViewportSize({ width: 1100, height: 720 });
    await page.click("#settings");
    await set(locale === "de" ? "es" : "en");
    await escape();
    await page.reload();
    await ready();
  }
  assert.equal(await page.innerText("#country"), "FINLAND");
  assert.match(await page.title(), /Main Menu/);
  assert.deepEqual(errors, []);
  console.log(
    "Language switching, option values, pause, driving, menus and persistence passed",
  );
} finally {
  await browser.close();
}

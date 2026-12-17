import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { achievements, createCareerStore, points, seasons } from "./career.js";
import { stageInfo } from "./locations.js";
import { planService } from "./service.js";
import { driveLine } from "./test-driver.mjs";
import { format } from "./timing.js";
import { recommendedTires, tireOptions } from "./physics.js";
import { signedGap } from "./split-targets.js";

process.env.RALLYE_DATABASE = ":memory:";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1100, height: 750 },
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });

  // Only the intercepted dev module gets a test pilot. All entries, service
  // choices, restarts, replays and exits go through the regular game controls.
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\n" +
        driveLine.toString() +
        `
      sound = false;
      window.careerPilot = {
        selection,
        hold() {
          if (state !== "race") return false;
          cancelAnimationFrame(frame);
          return true;
        },
        read() {
          return {wear:snapshotWear(body), penalties:clock.penalties, d:body.d,
            setup:selection(), detailed:car.userData.detailed};
        },
        drive(until=course.len) {
          if (!this.hold() || !season) throw Error("Season has not started");
          clock.advance(3);
          let stuck=0;
          for(let step=0; body.d<until && step<course.len*32; step++) {
            const d=body.d;
            if (step%300===0) course.update(d,clock.elapsed);
            driveLine(course,body,inputs);
            physics(.01);
            if (!Number.isFinite(body.d+body.v+body.X)) throw Error("Invalid physics at "+d);
            stuck=body.d-d<.002 ? stuck+1 : 0;
            if (stuck>120) { recover(); stuck=0; }
          }
          if (body.d<until) throw Error("Pilot stalled at "+body.d+" on "+course.id);
          const report={...this.read(), elapsed:Math.round(clock.elapsed*1000)/1000};
          render(.01);
          if (body.d>=course.len) finish();
          return report;
        }
      };`,
    });
  });
  const shot = async (label) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: resolve(process.env.SHOTS, "career-" + label + ".jpg"),
      });
  };
  const button = (name) =>
    page.locator("#modal").getByText(name, { exact: true }).click();
  const menu = async () => {
    await page.waitForSelector(
      "#menu:not([hidden]):not([inert]) #start:enabled",
    );
    return page.evaluate(() => careerPilot.selection());
  };
  const raw = () =>
    page.evaluate(() => localStorage.getItem("rallye-career-1"));
  const saved = async () => {
    const data = await raw();
    const store = createCareerStore({ getItem: () => data });
    assert.ok(
      store.saved && store.active,
      "A complete career save should be readable",
    );
    return store;
  };
  async function reload() {
    const before = await raw();
    await page.reload();
    await menu();
    assert.equal(await raw(), before);
    await page.click("#championship");
  }
  async function atStart(round, vehicle, wear) {
    await page.waitForFunction(() => window.careerPilot?.hold());
    const live = await page.evaluate(() => careerPilot.read());
    assert.ok(live.detailed);
    assert.ok(live.d < 1);
    assert.equal(live.penalties, 0);
    assert.deepEqual(live.wear, wear);
    for (const [key, value] of Object.entries({ ...round, vehicle }))
      assert.equal(live.setup[key], value, key);
    const { active } = await saved();
    assert.equal(active.state, "stage");
    assert.equal(live.setup.manual, active.manual);
    assert.equal(live.setup.tires, active.tires);
    assert.deepEqual(active.queuedRepairs, []);
    assert.deepEqual(active.wear, wear);
    assert.equal(
      await page.textContent("#round"),
      "SS " +
        (active.index + 1) +
        "/" +
        active.rounds.length +
        " · Target " +
        format(active.target),
    );
  }
  async function entry(cup, vehicle, level) {
    await page.selectOption("#eraChoice", cup.id);
    assert.deepEqual(
      await page
        .locator("#entryCar option")
        .evaluateAll((options) => options.map((o) => Number(o.value))),
      cup.vehicles,
    );
    await page.selectOption("#entryCar", String(vehicle));
    await page.selectOption("#levelChoice", level);
    const calendar = page.locator("#calendar li");
    assert.equal(await calendar.count(), cup.rounds.length);
    for (const [i, r] of cup.rounds.entries()) {
      const info = stageInfo(r.stage, r.variant, r.reverse);
      const text = await calendar.nth(i).textContent();
      assert.ok(
        text.includes(info.country) &&
          text.includes(info.name) &&
          text.includes(r.conditions + " · " + r.daylight),
      );
    }
    await button("Enter season");
  }
  async function checkSetup(active) {
    const { stage, variant, conditions } = active.next;
    const compound = recommendedTires(
      stageInfo(stage, variant).surface,
      conditions,
    );
    assert.equal(
      await page.inputValue("#careerGearbox"),
      active.manual ? "Manual" : "Auto",
    );
    assert.equal(await page.inputValue("#careerTires"), active.tires);
    assert.deepEqual(
      await page
        .locator("#careerTires option")
        .evaluateAll((options) => options.map((o) => o.value)),
      tireOptions,
    );
    assert.ok(
      (await page.textContent("#careerTireHint")).includes(
        compound + " recommended",
      ),
    );
    const focus =
      active.state === "stage"
        ? '.briefPanel [data-action="0"]'
        : "[data-repair]:enabled";
    assert.ok(
      await page
        .locator(focus)
        .first()
        .evaluate((node) => node === document.activeElement),
      focus,
    );
  }
  async function checkSectors(last) {
    const leader = last.order.find((row) => !row.player);
    const detail = page.locator(".stageSplits");
    assert.ok(
      (await detail.locator("summary").textContent()).includes(leader.name),
    );
    await detail.locator("summary").click();
    const gaps = detail.locator(".sectorGap:visible");
    assert.equal(await gaps.count(), 4);
    const { sectors, targets } = last.splits;
    assert.ok(Math.abs(targets[3] - leader.elapsed) < 0.001);
    assert.deepEqual(
      await gaps.allTextContents(),
      sectors.map(
        (time, i) =>
          signedGap(time - (targets[i] - (targets[i - 1] ?? 0))) + " s",
      ),
    );
    await detail.locator("summary").click();
  }
  async function checkTable(rows, overall) {
    const area = page.locator(".standingsArea");
    await page.click(overall ? "[data-standings]" : "[data-stage]");
    assert.equal(
      await area.locator("[role=table]").getAttribute("aria-label"),
      overall ? "Championship points" : "Stage times",
    );
    const actual = await area
      .locator(".timingRow:not(:first-child)")
      .evaluateAll((list) =>
        list.map((el) => {
          const [rank, driver, time, score] = el.children;
          return [
            Number(rank.textContent),
            driver.querySelector("b").textContent,
            time.textContent,
            Number(score.textContent),
            el.classList.contains("isPlayer"),
          ];
        }),
      );
    assert.deepEqual(
      actual,
      rows.map((r, i) => [
        r.rank,
        r.name,
        overall || i === 0
          ? format(r.elapsed)
          : "+" + (r.elapsed - rows[0].elapsed).toFixed(3),
        r.points,
        r.player,
      ]),
    );
  }
  async function checkPlan(wear, selected) {
    const { active } = await saved();
    const plan = planService(wear, selected);
    assert.deepEqual(active.queuedRepairs, selected);
    assert.deepEqual(
      active.wear,
      wear,
      "Scheduling a job must not apply it before departure",
    );
    assert.deepEqual(
      await page
        .locator('[data-repair][aria-pressed="true"]')
        .evaluateAll((list) => list.map((el) => el.dataset.repair)),
      selected,
    );
    assert.equal(
      await page.textContent(".serviceTime output"),
      plan.remaining + " of 20 min left",
    );
    return plan.wear;
  }
  async function checkReset() {
    const before = await page.evaluate(() => careerPilot.drive(160));
    assert.ok(before.wear.tires > 0);
    await page.keyboard.press("r");
    const after = await page.evaluate(() => careerPilot.read());
    assert.deepEqual(after.wear, before.wear);
    assert.equal(after.penalties, before.penalties + 3);
  }

  await page.goto(server.resolvedUrls.local[0]);
  await menu();
  await page.click("#setup");
  await page.selectOption("#route", { index: 1 });
  await page.selectOption("#direction", "Reverse");
  await page.selectOption("#weather", "Rain");
  await page.selectOption("#daylight", "Dusk");
  await page.selectOption("#gearbox", "Manual");
  await page.selectOption("#tires", "Wet");
  await button("Apply");
  const original = await menu();
  assert.equal(original.reverse, true);
  await page.click("#championship");
  await page.click("#careerEvent");
  await entry(seasons[3], 14, "Club");
  const trial = (await saved()).active;
  assert.equal(trial.manual, true);
  assert.equal(trial.tires, "Auto");
  await checkSetup(trial);
  await button("Start stage");
  await atStart(seasons[3].rounds[0], 14, (await saved()).active.wear);
  await page.keyboard.press("Escape");
  await button("Exit to stage select");
  assert.deepEqual(await menu(), original);
  const abandoned = await raw();
  await page.click("#championship");
  await page.click("#manageCareer");
  await entry(seasons[0], 4, "Easy");
  await button("Keep current season");
  assert.equal(await raw(), abandoned);

  let finishes = 0;
  const cups = process.env.MATRIX === "1" ? seasons : seasons.slice(0, 1);
  for (const [number, cup] of cups.entries()) {
    const vehicle = [4, 1, 2, 14][number],
      level = ["Easy", "Club", "Club", "Expert"][number];
    await page.click(number === 0 ? "#manageCareer" : "#careerEvent");
    await entry(cup, vehicle, level);
    if (!number) await button("Replace season");
    const initial = (await saved()).active;
    assert.equal(initial.season.id, cup.id);
    assert.equal(initial.difficulty, level);
    assert.equal(initial.index, 0);
    assert.ok(Object.values(initial.wear).every((v) => v === 0));
    await checkSetup(initial);
    if (!number) {
      await page.selectOption("#careerGearbox", "Auto");
      await page.selectOption("#careerTires", "Tarmac");
    }
    await shot(cup.id + "-brief");
    await button("Start stage");
    let startWear = initial.wear,
      score = 0,
      elapsed = 0;
    for (const [i, round] of cup.rounds.entries()) {
      await atStart(round, vehicle, startWear);
      if (!number && !i) await checkReset();
      if (!number && i === 1) {
        // Recovery keeps live wear. Restart and reloading an unfinished stage
        // both return to the last committed departure from the service park.
        const before = await raw();
        await checkReset();
        await page.keyboard.press("Escape");
        await button("Restart stage");
        await atStart(round, vehicle, startWear);
        await page.evaluate(() => careerPilot.drive(120));
        assert.equal(await raw(), before);
        await reload();
        assert.match(await page.textContent("#careerEvent"), /Resume SS 2/);
        await page.click("#careerEvent");
        await checkSetup((await saved()).active);
        assert.equal(await page.inputValue("#careerTires"), "Snow");
        assert.equal(await page.inputValue("#careerGearbox"), "Manual");
        await page.selectOption("#careerGearbox", "Auto");
        await button("Start stage");
        await atStart(round, vehicle, startWear);
      }
      const run = await page.evaluate(() => careerPilot.drive());
      await page.click("#skip");
      await page.waitForSelector(".careerResults");
      const { active, profile } = await saved();
      const last = active.last;
      finishes++;
      assert.equal(profile.stages, finishes);
      assert.equal(active.index, i + 1);
      assert.equal(last.elapsed, run.elapsed);
      assert.equal(last.penalties, run.penalties);
      assert.equal(last.points, points[last.rank - 1]);
      assert.deepEqual(active.wear, run.wear);
      assert.ok(run.wear.tires > 0);
      if (!number && !i) assert.ok(run.penalties >= 3);
      score += last.points;
      elapsed += Math.round(run.elapsed * 1000);
      const player = active.standings.find((r) => r.player);
      assert.equal(player.points, score);
      assert.equal(player.elapsed, elapsed / 1000);
      await checkSectors(last);
      await checkTable(last.order, false);
      await checkTable(active.standings, true);
      console.log(
        cup.id,
        i + 1,
        stageInfo(round.stage, round.variant).name,
        format(last.elapsed),
        "P" + last.rank,
        score + " pts",
      );
      if (!i) {
        const before = await raw();
        await button("Watch replay");
        await page.waitForSelector("#skip");
        await page.keyboard.press("Escape");
        await page.waitForSelector(".careerResults");
        assert.equal(
          await raw(),
          before,
          "Watching the replay must not score a second finish",
        );
      }
      if (i + 1 === cup.rounds.length) {
        assert.equal(active.complete, true);
        assert.equal(
          await page.textContent("#modal h2"),
          player.rank === 1 ? "SEASON CHAMPION" : "SEASON FINISH",
        );
        await shot(cup.id + "-final");
        await button("Events");
        await menu();
        await reload();
        await page.click("#manageCareer");
        await checkSectors(last);
        await checkTable(active.standings, true);
        assert.equal(
          await page.getByText("Watch replay", { exact: true }).count(),
          0,
        );
        await button("Events");
        await page.click("#driverProfile");
        assert.equal(await page.locator(".bestSeason").count(), number + 1);
        assert.equal(
          await page.locator(".medals > div").count(),
          achievements.length,
        );
        assert.equal(
          await page.locator(".medals .unlocked").count(),
          profile.achievements.length,
        );
        await shot(cup.id + "-record");
        await button("Back");
        break;
      }
      assert.equal(active.state, "service");
      await button("Service park");
      await checkSetup(active);
      await checkPlan(run.wear, []);
      if (!number && !i) {
        await page.selectOption("#careerTires", "Snow");
        await page.selectOption("#careerGearbox", "Manual");
      }
      // A compound change on its own should carry existing wear into SS3.
      const skipTires = !number && i === 1;
      if (skipTires) await page.selectOption("#careerTires", "Auto");
      else await page.click('[data-repair="tires"]');
      if (!i) {
        await button("Standings");
        await checkTable(last.order, false);
        await button("Service park");
        await checkPlan(run.wear, ["tires"]);
        await button("Save & exit");
        if (!number) assert.deepEqual(await menu(), original);
        else await menu();
        await page.click("#championship");
        await page.click("#careerEvent");
        await checkPlan(run.wear, ["tires"]);
        await reload();
        assert.match(await page.textContent("#careerEvent"), /Resume service/);
        await page.click("#careerEvent");
        await checkSetup((await saved()).active);
        await checkPlan(run.wear, ["tires"]);
      }
      if (!number && !i) {
        await page.click('[data-repair="suspension"]');
        await page.click('[data-repair="drivetrain"]');
        await checkPlan(run.wear, ["tires", "suspension", "drivetrain"]);
        assert.equal(await page.isDisabled('[data-repair="engine"]'), true);
        await shot("service");
        await page.click('[data-repair="drivetrain"]');
        await page.click('[data-repair="suspension"]');
      }
      startWear = await checkPlan(run.wear, skipTires ? [] : ["tires"]);
      await button("Start SS " + (i + 2));
    }
  }
  assert.equal(
    finishes,
    cups.reduce((sum, c) => sum + c.rounds.length, 0),
  );
  assert.deepEqual(errors, []);
  console.log("Career checks passed:", finishes, "stages");
} finally {
  await browser?.close();
  await server.close();
}

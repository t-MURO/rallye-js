import test from "node:test";
import assert from "node:assert/strict";
import {
  achievements,
  createCareerStore,
  difficulties,
  points,
  seasons,
} from "./career.js";
import { cars } from "./garage.js";
import { stageInfo, stages } from "./locations.js";
import { championship, simulateRivals, validRival } from "./rivals.js";

const fresh = { tires: 0, suspension: 0, drivetrain: 0, engine: 0, damage: 0 };
const worn = {
  tires: 0.655,
  suspension: 0.16,
  drivetrain: 0.08,
  engine: 0.51,
  damage: 0.32,
};

function memory(value = null) {
  return {
    value,
    writes: 0,
    getItem() {
      return this.value;
    },
    setItem(key, value) {
      assert.equal(key, "rallye-career-1");
      this.writes++;
      this.value = value;
    },
  };
}

function play(entry, speed = 1) {
  while (!entry.complete) {
    entry.finish(entry.target / speed, 0, worn);
    if (!entry.complete) entry.depart(fresh);
  }
  return entry;
}

test("all garage cars enter exactly one period and the calendars span every country", () => {
  const available = seasons.flatMap((s) => s.vehicles);
  assert.deepEqual(
    available.sort((a, b) => a - b),
    cars.map((_, i) => i),
  );
  const countries = new Set();
  for (const season of seasons) {
    for (const v of season.vehicles) assert.equal(cars[v][6], season.category);
    let metres = 0;
    for (const round of season.rounds) {
      const info = stageInfo(round.stage, round.variant, round.reverse);
      metres += info.len;
      countries.add(info.country);
      assert.ok(
        ["Clear", "Rain", "Fog", "Dynamic", "Snow"].includes(round.conditions),
      );
      assert.ok(["Day", "Night", "Dusk"].includes(round.daylight));
    }
    assert.equal(season.km, metres / 1000);
  }
  assert.equal(countries.size, stages.length);
});

test("warm starts use committed wear and the next target, never unfinished repairs or mid-stage wear", () => {
  const storage = memory();
  let store = createCareerStore({ localStorage: storage });
  let entry = store.start("groupb", 1, "Club", 0);
  assert.equal(entry.state, "stage");
  assert.deepEqual(entry.wear, fresh);
  assert.equal(entry.last, null);
  assert.equal(entry.next, entry.rounds[0]);
  const first = entry.target;
  const result = entry.finish(first + 5, 5, worn);
  assert.deepEqual(result.earned, ["finish"]);
  assert.equal(result.order[0].elapsed, first);
  assert.equal(result.order.find((r) => r.player).elapsed, result.elapsed);
  assert.equal(entry.state, "service");
  assert.equal(entry.index, 1);
  assert.equal(storage.writes, 2);
  const target = entry.target;
  entry.wear.engine = 0;
  store.profile.starts = 0;
  result.order[0].name = "Edited";
  result.earned.length = 0;
  store = createCareerStore(storage);
  entry = store.active;
  assert.equal(entry.state, "service");
  assert.equal(store.profile.starts, 1);
  assert.deepEqual(entry.wear, worn);
  assert.deepEqual(entry.last.earned, ["finish"]);
  assert.notEqual(entry.last.order[0].name, "Edited");
  const repair = { ...worn, engine: 0 };
  entry.depart(repair);
  repair.engine = 1;
  assert.equal(storage.writes, 3);
  assert.equal(entry.wear.engine, 0);
  assert.equal(
    entry.standings.find((r) => r.player).elapsed,
    entry.last.elapsed,
  );
  const resume = createCareerStore(storage).active;
  assert.equal(resume.state, "stage");
  assert.equal(resume.target, target);
  assert.equal(resume.next, entry.rounds[1]);
  assert.deepEqual(resume.wear, { ...worn, engine: 0 });
  assert.deepEqual(resume.results, entry.results);
  assert.equal(storage.writes, 3);
});

test("all eras and difficulty levels survive reload, award unique badges and persist after abandonment", () => {
  const storage = memory();
  const unlocked = [];
  let distance = 0;
  for (const cup of seasons)
    for (const difficulty of difficulties) {
      const store = createCareerStore(storage);
      const season = play(
        store.start(cup.id, cup.vehicles[0], difficulty, 923),
        1.01,
      );
      unlocked.push(...season.results.flatMap((r) => r.earned));
      distance += cup.km;
      const saved = createCareerStore(storage).active;
      assert.equal(saved.complete, true);
      assert.equal(saved.next, null);
      assert.equal(saved.target, null);
      assert.equal(saved.last.rank, 1);
      assert.equal(saved.standings.length, points.length);
      assert.equal(saved.standings[0].wins, cup.rounds.length);
      assert.equal(saved.standings[0].points, cup.rounds.length * points[0]);
      assert.deepEqual(saved.standings, season.standings);
      assert.deepEqual(saved.results, season.results);
      assert.throws(() => saved.depart());
      assert.throws(() => saved.finish(100, 0, worn));
      store.abandon();
    }
  const store = createCareerStore(storage);
  assert.equal(store.active, null);
  assert.deepEqual(unlocked.sort(), achievements.map((a) => a.id).sort());
  assert.equal(store.profile.best.length, seasons.length * difficulties.length);
  assert.equal(store.profile.titles, store.profile.starts);
  assert.equal(store.profile.wins, store.profile.stages);
  assert.equal(store.profile.podiums, store.profile.stages);
  assert.equal(store.profile.distanceKm, Number(distance.toFixed(3)));
});

test("player pace cannot change a seeded field, target, time loss or future classification", () => {
  const start = () =>
    createCareerStore(memory()).start("wrc", 0, "Expert", 470);
  const fast = play(start(), 1.1),
    slow = play(start(), 0.45);
  const rivalRuns = (entry) =>
    entry.results.map((r) =>
      r.order
        .filter((row) => !row.player)
        .map(({ id, vehicle, elapsed, incident }) => ({
          id,
          vehicle,
          elapsed,
          incident,
        })),
    );
  assert.deepEqual(rivalRuns(fast), rivalRuns(slow));
  assert.equal(fast.standings[0].player, true);
  assert.equal(slow.standings.at(-1).player, true);
  assert.equal(new Set(fast.standings.map((r) => r.name)).size, points.length);
  assert.ok(
    fast.standings.every((r) => fast.season.vehicles.includes(r.vehicle)),
  );
  assert.ok(
    rivalRuns(fast)
      .flat()
      .some((r) => r.incident.includes(" +")),
  );
  for (const row of fast.standings) {
    const finished = fast.results.map((r) =>
      r.order.find((driver) => driver.id === row.id),
    );
    assert.equal(
      row.points,
      finished.reduce((sum, result) => sum + result.points, 0),
    );
    assert.equal(
      row.elapsed,
      Number(
        finished.reduce((sum, result) => sum + result.elapsed, 0).toFixed(3),
      ),
    );
  }
});

test("championship countback favors stage wins before cumulative time", () => {
  const cup = seasons[0];
  const order = [
    { id: "player", elapsed: 180, points: 16, wins: 0 },
    { id: "group4-0", elapsed: 187, points: 16, wins: 1 },
    { id: "group4-1", elapsed: 192, points: 16, wins: 1 },
    { id: "group4-2", elapsed: 202, points: 18, wins: 1 },
  ];
  assert.deepEqual(
    championship(cup, 4, [{ order }])
      .slice(0, 4)
      .map((row) => row.id),
    ["group4-2", "group4-0", "group4-1", "player"],
  );
});

test("career bests reward an improved rank, then points and then elapsed time", () => {
  const store = createCareerStore(memory());
  const run = (vehicle, speed) =>
    play(store.start("groupa", vehicle, "Club", 402), speed);
  run(2, 0.6);
  assert.equal(store.profile.best[0].rank, 8);
  run(9, 1.02);
  assert.equal(store.profile.best[0].rank, 1);
  run(10, 1.01);
  assert.equal(store.profile.best[0].vehicle, 9);
  run(11, 1.05);
  assert.equal(store.profile.best[0].vehicle, 11);
  assert.equal(store.profile.best.length, 1);
});

test("rival pace scales with difficulty, and weather and surface specialists trade stage wins", () => {
  const winners = new Set();
  let incidents = 0,
    runs = 0;
  const speeds = [0, 0, 0];
  for (const cup of seasons)
    for (let seed = 0; seed < 32; seed++) {
      const totals = [0, 0, 0];
      for (let i = 0; i < cup.rounds.length; i++) {
        const fields = difficulties.map((level) =>
          simulateRivals(cup, i, level, seed),
        );
        const [easy, club, expert] = fields;
        for (let j = 0; j < club.length; j++) {
          assert.ok(validRival(club[j]));
          assert.ok(
            easy[j].elapsed > club[j].elapsed &&
              club[j].elapsed > expert[j].elapsed,
          );
          if (club[j].issue !== -1) incidents++;
          runs++;
        }
        fields.forEach(
          (field, index) =>
            (totals[index] += Math.min(...field.map((r) => r.elapsed))),
        );
        winners.add(
          club.indexOf(club.reduce((a, b) => (a.elapsed < b.elapsed ? a : b))),
        );
      }
      totals.forEach(
        (seconds, index) =>
          (speeds[index] += (cup.km * 3600) / seconds / seasons.length / 32),
      );
    }
  assert.ok(incidents / runs > 0.04 && incidents / runs < 0.15);
  assert.ok(winners.size >= 4);
  assert.ok(speeds[0] > 41 && speeds[0] < 51);
  assert.ok(speeds[1] > 54 && speeds[1] < 64);
  assert.ok(speeds[2] > 65 && speeds[2] < 74);
});

test("invalid inputs and stale or duplicate actions leave the slot and scoring intact", () => {
  const storage = memory();
  const store = createCareerStore(storage);
  const race = store.start("groupb", 1);
  const initial = storage.value;
  assert.throws(() => store.start("groupb", 0));
  assert.throws(() => store.start("groupa", 2, "Professional"));
  assert.throws(() => race.depart());
  assert.throws(() => race.finish(0, 0, worn));
  assert.throws(() => race.finish(NaN, 0, worn));
  assert.throws(() => race.finish(20, 25, worn));
  assert.throws(() => race.finish(90, 5, { ...worn, tires: 1.2 }));
  assert.equal(storage.value, initial);
  race.finish(101, 2, worn);
  assert.throws(() => race.finish(102, 2, worn));
  assert.throws(() => race.depart({ ...worn, damage: NaN }));
  assert.equal(store.profile.stages, 1);
  assert.equal(race.state, "service");
  const replacement = store.start("group4", 4);
  assert.throws(() => race.depart());
  store.abandon();
  assert.throws(() => replacement.finish(100, 0, worn));
  assert.equal(store.active, null);
  assert.equal(store.profile.stages, 1);
});

test("bad saves and blocked storage never prevent a new season, and a full disk retries on departure", () => {
  for (const raw of [
    "{",
    "null",
    JSON.stringify({ version: 259 }),
    JSON.stringify({ version: 1, profile: {} }),
  ]) {
    const store = createCareerStore(memory(raw));
    assert.equal(store.active, null);
    assert.equal(store.saved, false);
    store.start("group4", 4);
    assert.equal(store.saved, true);
  }
  const blocked = createCareerStore({
    get localStorage() {
      throw new Error("disabled");
    },
  });
  assert.equal(play(blocked.start("group4", 4), 1.05).complete, true);
  assert.equal(blocked.saved, false);
  const host = memory();
  const store = createCareerStore(host);
  const entry = store.start("groupa", 2);
  const setItem = host.setItem;
  host.setItem = () => {
    throw new Error("full");
  };
  entry.finish(120, 1, worn);
  assert.equal(store.saved, false);
  host.setItem = setItem;
  entry.depart();
  assert.equal(store.saved, true);
  assert.equal(createCareerStore(host).active.index, 1);
});

test("invalid saved exploits are dropped without erasing a valid lifetime profile", () => {
  const storage = memory();
  const store = createCareerStore(storage);
  store.start("groupa", 9).finish(200, 0, worn);
  for (const edit of [
    (active) => (active.wear.engine = -1),
    (active) => (active.seasonId = "nonexistent"),
    (active) => (active.vehicle = 0),
    (active) => (active.state = "complete"),
    (active) => active.results[0].rivals.pop(),
    (active) => (active.results[0].rivals[1].issue = 999),
    (active) => (active.results[0].earned = ["unknown"]),
    (active) => (active.results[0].elapsed = -1),
  ]) {
    const data = JSON.parse(storage.value);
    edit(data.active);
    const resumed = createCareerStore(memory(JSON.stringify(data)));
    assert.equal(resumed.active, null);
    assert.equal(resumed.saved, false);
    assert.deepEqual(resumed.profile, store.profile);
  }
});

test("a stale tab cannot overwrite another tab's stage finish", () => {
  const storage = memory();
  const first = createCareerStore(storage);
  first.start("wrc", 13);
  const second = createCareerStore(storage);
  first.active.finish(120, 0, worn);
  second.active.finish(140, 0, fresh);
  assert.equal(second.saved, false);
  assert.equal(createCareerStore(storage).active.last.elapsed, 120);
});

test("repair choices survive reload before departure and do not reset the clock", () => {
  const storage = memory();
  const active = createCareerStore(storage).start("group4", 4);
  active.finish(270, 3, worn);
  active.queueRepairs(["tires", "engine"]);
  assert.deepEqual(active.wear, worn);
  assert.throws(() => active.queueRepairs(["tires", "engine", "drivetrain"]));
  assert.deepEqual(active.queuedRepairs, ["tires", "engine"]);
  const saved = createCareerStore(storage).active;
  assert.deepEqual(saved.queuedRepairs, ["tires", "engine"]);
  assert.deepEqual(saved.wear, worn);
  saved.depart();
  assert.equal(saved.last.elapsed, 270);
  assert.deepEqual(saved.wear, { ...worn, tires: 0, engine: 0 });
  assert.deepEqual(saved.queuedRepairs, []);
  assert.throws(() => saved.queueRepairs(["suspension"]));
  assert.deepEqual(createCareerStore(storage).active.wear, saved.wear);
});

test("the four rivals' split targets survive service and a reload without exposing the save object", () => {
  const storage = memory();
  const slot = () => createCareerStore({ localStorage: storage });
  const active = slot().start("group4", 4, "Club", 12);
  const sectors = [38, 46.5, 50, 59];
  const targets = [0.21, 0.43, 0.65, 1].map((f) => active.target * f);
  active.finish(193.5, 3, worn, { sectors, targets });
  const saved = slot().active;
  assert.deepEqual(saved.last.splits, { sectors, targets });
  saved.last.splits.sectors[0] = 0;
  assert.equal(saved.last.splits.sectors[0], 38);
  const data = JSON.parse(storage.value);
  data.active.results[0].splits.targets[0] = Infinity;
  storage.value = JSON.stringify(data);
  assert.equal(slot().active.last.splits, undefined);
  assert.equal(slot().active.index, 1);
});

test("career setup persists without repairing tires or affecting service decisions", () => {
  const storage = memory();
  const slot = () => createCareerStore(storage).active;
  const entry = createCareerStore(storage).start("group4", 4, "Club", 13, true);
  assert.equal(entry.manual, true);
  assert.equal(entry.tires, "Auto");
  entry.configure({ manual: false, tires: "Tarmac" });
  const stage = slot();
  assert.equal(stage.manual, false);
  assert.equal(stage.tires, "Tarmac");
  stage.finish(200, 0, worn);
  stage.queueRepairs(["suspension"]);
  stage.configure({ manual: true, tires: "Snow" });
  const service = slot();
  assert.equal(service.manual, true);
  assert.equal(service.tires, "Snow");
  assert.deepEqual(service.wear, worn);
  assert.deepEqual(service.queuedRepairs, ["suspension"]);
  service.depart();
  assert.deepEqual(slot().wear, { ...worn, suspension: 0 });
  assert.equal(slot().tires, "Snow");
  service.finish(240, 0, worn);
  service.configure({ manual: false, tires: "Gravel" });
  service.queueRepairs(["tires"]);
  service.depart();
  assert.deepEqual(slot().wear, { ...worn, tires: 0 });
  assert.equal(slot().tires, "Gravel");
  assert.equal(slot().manual, false);
});

test("old and invalid setups fall back safely and inactive seasons reject changes", () => {
  const storage = memory();
  const store = createCareerStore(storage);
  const entry = store.start("groupb", 1);
  assert.throws(() => entry.configure({ manual: false, tires: "invalid" }));
  assert.throws(() => entry.configure({ manual: "false", tires: "Auto" }));
  entry.finish(165, 0, worn);
  const data = JSON.parse(storage.value);
  for (const [manual, tires] of [
    [undefined, undefined],
    ["yes", "bad"],
  ]) {
    Object.assign(data.active, { manual, tires });
    const loaded = createCareerStore(memory(JSON.stringify(data))).active;
    assert.equal(loaded.manual, false);
    assert.equal(loaded.tires, "Auto");
    assert.equal(loaded.last.elapsed, 165);
    assert.deepEqual(loaded.wear, worn);
  }
  const done = play(store.start("group4", 4));
  for (const season of [entry, done])
    assert.throws(() => season.configure({ manual: true, tires: "Wet" }));
});

test("career backups carry one season, setup, pending repairs and awards without browser credentials", () => {
  const source = memory(),
    target = memory();
  const old = createCareerStore(source);
  assert.equal(old.backup(), null);
  const entry = old.start("groupb", 1, "Expert", 7, true);
  entry.finish(entry.target - 4, 0, worn);
  entry.queueRepairs(["tires"]);
  entry.configure({ manual: true, tires: "Gravel" });
  const text = old.backup();
  assert.equal(JSON.parse(text).game, "Rallye JS");
  const restored = createCareerStore(target);
  const stale = restored.start("group4", 4);
  restored.restore(text);
  assert.throws(() => stale.finish(180, 0, worn));
  const again = createCareerStore(target);
  assert.deepEqual(again.profile, old.profile);
  assert.deepEqual(again.active.last, old.active.last);
  assert.deepEqual(again.active.wear, worn);
  assert.equal(again.active.manual, true);
  assert.equal(again.active.tires, "Gravel");
  assert.deepEqual(again.active.queuedRepairs, ["tires"]);
  assert.equal(again.active.target, entry.target);
  again.active.depart();
  assert.equal(again.active.wear.tires, 0);
  assert.equal(again.active.wear.engine, worn.engine);
});
test("invalid files, quota failures and competing tabs never replace a driver's current career", () => {
  const target = memory();
  const current = createCareerStore(target);
  current.start("groupb", 1);
  const backup = createCareerStore(memory());
  backup.start("group4", 4);
  const original = target.value;
  const text = backup.backup();
  const invalid = JSON.parse(text);
  invalid.active.wear.tires = -2;
  for (const input of [
    "",
    text.slice(0, -1),
    JSON.stringify(invalid),
    text.replace("Rallye JS", "Different game"),
    text + " ".repeat(131072),
  ])
    assert.throws(() => current.restore(input));
  const write = target.setItem;
  target.setItem = () => {
    throw Error("disk full");
  };
  assert.throws(() => current.restore(text));
  assert.equal(current.active.vehicle, 1);
  assert.equal(target.value, original);
  target.setItem = write;
  createCareerStore(target).start("wrc", 14);
  assert.throws(() => current.restore(text));
  assert.equal(createCareerStore(target).active.vehicle, 14);
});

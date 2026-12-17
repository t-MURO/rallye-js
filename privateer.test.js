import test from "node:test";
import assert from "node:assert/strict";
import {
  createTeam,
  budget,
  kitPrice,
  price,
  unlocked,
  series,
  teamKey,
  estimateRepair,
  nextStage,
  carCondition,
  finishes,
} from "./privateer.js";
import { jobs } from "./service.js";
const keys = jobs.map((j) => j.key);
const wear = {
  tires: 0.43,
  engine: 0.31,
  drivetrain: 0.1,
  suspension: 0.25,
  damage: 0.15,
};
const memory = (value = null) => ({
  value,
  getItem(key) {
    assert.equal(key, teamKey);
    return this.value;
  },
  setItem(key, text) {
    assert.equal(key, teamKey);
    this.value = text;
  },
});
function complete(team, win = true, penalty = 0) {
  const entry = team.entry();
  return entry.finish(entry.target * (win ? 0.95 : 1.55), penalty, wear);
}
test("a privateer can restore the first project from the starting budget", () => {
  const db = memory(),
    team = createTeam(db);
  assert.throws(() => team.buy(0));
  assert.throws(() => team.stock(1));
  team.buy(4);
  assert.throws(() => team.buy(4));
  const original = team.state;
  assert.equal(original.cash, budget - price(4, false));
  const onSite = estimateRepair(team.state, keys);
  assert.equal(onSite.parts, 3);
  team.stock(3);
  const planned = estimateRepair(team.state, keys);
  assert.equal(onSite.total - planned.total - 3 * kitPrice, 600);
  team.repair(keys);
  assert.equal(carCondition(team.state.garage[4].wear), 1);
  assert.equal(team.state.garage[4].restored, true);
  assert.equal(team.state.spares, 0);
  assert.equal(team.state.cash, original.cash - 3 * kitPrice - planned.total);
  assert.deepEqual(createTeam(db).state, team.state);
});
test("unaffordable or duplicate transactions cannot spend team funds", () => {
  const db = memory(),
    team = createTeam(db);
  team.buy(4, true);
  const initial = db.value;
  for (const fn of [
    () => team.hire("mechanic"),
    () => team.stock(3),
    () => team.stock(-1),
    () => team.select(2),
    () => team.repair(keys),
    () => team.signSponsor("local"),
    () => team.signFactory("Lancia"),
  ])
    assert.throws(fn);
  assert.equal(db.value, initial);
  const run = team.entry();
  assert.throws(() => run.finish(NaN, 0, wear));
  assert.throws(() => run.finish(150, 0, {}));
  assert.equal(db.value, initial);
  run.finish(150, 0, wear);
  const once = db.value;
  run.finish(160, 0, wear);
  assert.equal(db.value, once);
  assert.equal(finishes(team.state), 1);
  assert.deepEqual(team.entry().wear, wear);
});
test("contracts pay on merit, crew affect workshop and stage rewards", () => {
  const team = createTeam(memory());
  team.buy(4);
  complete(team, false);
  team.signSponsor("local");
  assert.throws(() => team.signSponsor("pace"));
  const before = estimateRepair(team.state, keys);
  team.hire("mechanic");
  team.hire("navigator");
  assert.equal(team.entry().noteLeadBonus, 0.6);
  assert.ok(estimateRepair(team.state, keys).wages < before.wages * 0.61);
  const clean = complete(team);
  assert.equal(team.state.spares, 3);
  assert.deepEqual(
    clean.earnings.slice(-2).map(([, sum]) => sum),
    [900, 950],
  );
  team.signSponsor("pace");
  team.signFactory("Lancia");
  const run = complete(team, true, 3);
  assert.deepEqual(
    run.earnings.slice(-2).map(([, sum]) => sum),
    [2400, 1200],
  );
  assert.equal(run.firstCup, true);
  team.buy(7);
  assert.deepEqual(
    complete(team, false, 3).earnings.map(([label]) => label),
    ["Finish", "P8 prize"],
  );
  team.select(4);
  assert.deepEqual(team.entry().wear, wear);
  assert.equal(team.state.records[0].wins, 2);
});
test("12 finishes open all four eras, even in last place, with no free money on reload", () => {
  const db = memory();
  let team = createTeam(db);
  for (const [era, cup] of series.entries()) {
    assert.equal(unlocked(team.state), era);
    const v = [...cup.vehicles].sort((a, b) => price(a) - price(b))[0];
    while (team.state.cash < price(v)) complete(team, false);
    team.buy(v);
    for (let i = 0; i < 3; i++) {
      assert.equal(team.entry().index, i);
      assert.equal(nextStage(team.state).returning, false);
      assert.equal(complete(team, false).rank, 8);
      const reload = createTeam(db);
      assert.equal(reload.warning, "");
      assert.deepEqual(reload.state, team.state);
      team = reload;
    }
    assert.equal(nextStage(team.state).returning, true);
  }
  assert.equal(finishes(team.state), 12);
  assert.ok(
    team.state.records.every((record) =>
      record.best.every((r) => r.rank === 8),
    ),
  );
  assert.equal(complete(team).rank, 1);
  assert.equal(team.state.records[3].best[0].rank, 1);
  assert.deepEqual(createTeam(db).state, team.state);
});
test("unreadable saves and concurrent tabs cannot overwrite another team's progress", () => {
  const db = memory("broken"),
    broken = createTeam(db);
  broken.buy(4);
  assert.ok(broken.warning);
  assert.equal(db.value, "broken");
  db.value = null;
  const first = createTeam(db),
    second = createTeam(db);
  first.buy(4);
  second.buy(4, true);
  assert.ok(second.warning);
  assert.deepEqual(createTeam(db).state, first.state);
  const blocked = createTeam({
    getItem() {
      throw Error("Storage blocked");
    },
  });
  blocked.buy(4);
  complete(blocked);
  assert.ok(blocked.warning && finishes(blocked.state) === 1);
});

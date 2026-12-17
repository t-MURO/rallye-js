import { recording } from "./example-run.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { boardId, boardSetup, challenge, driverName } from "./competition.js";
import { stages, stageChoices } from "./locations.js";
import { cars } from "./garage.js";
import { encode, decode } from "./trace.js";
import { verifyRun } from "./verify-run.js";

const day = 86_400_000;
const epoch = Date.UTC(2026, 11, 17, 9);
test("daily and weekly starts use the same fixed UTC window for everyone", () => {
  for (const kind of ["daily", "weekly"]) {
    const event = challenge(kind, epoch);
    assert.deepEqual(challenge(kind, event.until - 1), event);
    assert.deepEqual(challenge(kind, event.from), event);
    assert.notEqual(challenge(kind, event.until).event, event.event);
    assert.equal(event.until - event.from, kind === "daily" ? day : 7 * day);
    if (kind === "weekly") assert.equal(new Date(event.from).getUTCDay(), 1);
    const carsUsed = new Set(),
      places = new Set(),
      weather = new Set();
    for (let i = 0; i < 75; i++) {
      const setup = challenge(kind, epoch + i * (event.until - event.from));
      assert.deepEqual(boardSetup(boardId(setup)), setup);
      assert.equal(setup.variant === 2, kind === "weekly");
      carsUsed.add(setup.vehicle);
      places.add(setup.stage);
      weather.add(setup.conditions);
    }
    assert.equal(carsUsed.size, cars.length);
    assert.equal(places.size, stages.length);
    assert.ok(weather.size >= 4);
  }
  for (const invalid of [
    "daily-2026-02-31",
    "weekly-2026-12-17",
    "weekly-no",
    "open-42-0-r-1-Day-Day",
    "open-0-0-z-1-Clear-Day",
    "open-0-0-f-000-Clear-Day",
    null,
  ])
    assert.equal(boardSetup(invalid), null);
});

test("open boards distinguish every car, stage, direction and setting", () => {
  const keys = new Set();
  for (const [stage] of stages.entries())
    for (const [variant] of stageChoices(stage).entries()) {
      for (const reverse of [true, false])
        for (const [vehicle] of cars.entries()) {
          for (const conditions of ["Clear", "Rain", "Fog", "Dynamic", "Snow"])
            for (const daylight of ["Day", "Dusk", "Night"]) {
              const race = {
                event: "open",
                stage,
                variant,
                reverse,
                vehicle,
                conditions,
                daylight,
              };
              const key = boardId(race);
              assert.ok(!keys.has(key));
              keys.add(key);
              assert.deepEqual(boardSetup(key), race);
            }
        }
    }
});

test("only plain driver aliases can be published", () => {
  assert.equal(driverName("  José  88  "), "José 88");
  assert.equal(driverName("高速"), "高速");
  for (const value of [
    null,
    "<race>",
    "**",
    "\r\n",
    "alias\u202ed",
    "a".repeat(21),
  ])
    assert.equal(driverName(value), "");
});

test("complete runs validate. Mismatched clocks, road profiles, setups and implausible jumps do not", () => {
  const run = recording();
  const copy = verifyRun({ ...run, secret: "drop this" }, { now: epoch });
  assert.equal(copy.trace, run.trace);
  assert.ok(!("secret" in copy));
  assert.throws(() => verifyRun(run, { now: epoch + day }), /closed/);
  assert.throws(() => verifyRun(run, { board: "wrong" }), /leaderboard/);
  for (const change of [
    { stage: 0 },
    { vehicle: -1 },
    { tires: "Snow" },
    { signature: "old" },
    { timeMs: 1 },
    { penalties: 12 },
    { version: 5 },
    { trace: "?" },
    { trace: "AAAA" },
    { timeMs: run.timeMs + 5 },
  ])
    assert.throws(() => verifyRun({ ...run, ...change }));
  const bytes = Buffer.from(run.trace, "base64");
  bytes.writeInt32BE(50000, 20 * 17 + 4);
  assert.throws(() => verifyRun({ ...run, trace: bytes.toString("base64") }));
  const poses = decode(run.trace);
  const half = Math.floor(poses.length / 2);
  for (let i = half; i < poses.length; i++) poses[i].time += 3;
  const trace = encode(poses.flatMap((p) => [p, p]));
  assert.doesNotThrow(() =>
    verifyRun({ ...run, timeMs: run.timeMs + 3000, penalties: 3, trace }),
  );
});

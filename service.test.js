import test from "node:test";
import assert from "node:assert/strict";
import {
  beginWear,
  snapshotWear,
  planService,
  stepWear,
  wearEffects,
  wearIndicator,
} from "./service.js";
import { resetVehicle, stepVehicle } from "./physics.js";
import { createObstacles, resolveImpacts } from "./impacts.js";
import { readInstruments } from "./instruments.js";
import { drivetrains } from "./drivetrain.js";

function fixture(initial = null, active = true, index = 0) {
  const car = {
    scale: { x: 1, y: 1, z: 1 },
    userData: {
      wheels: [-1, 1].flatMap((x) =>
        [-1.2, 1.2].map((z) => ({
          position: { x, y: 0.34, z },
          rotation: {},
          userData: {},
        })),
      ),
    },
  };
  const course = {
    ground: () => 0,
    yaw: () => 0,
    x: () => 0,
    grip: 1,
    surface: "Gravel",
  };
  const body = { damageEnabled: false };
  const reset = () => resetVehicle(body, course, car, index, 0);
  reset();
  beginWear(body, initial, active);
  const step = (keys, dt = 0.01) =>
    stepVehicle(body, course, car, index, keys, dt);
  return { body, course, step, reset };
}

test("career wear is independent of the quick-stage toggle and repairs do not mutate a stage snapshot", () => {
  const { body, step, reset } = fixture({
    tires: 0.52,
    suspension: 0.15,
    drivetrain: 0.22,
    engine: 0.4,
    damage: 0.58,
  });
  const opening = snapshotWear(body);
  assert.equal(body.damageEnabled, false);
  for (let i = 0; i < 500; i++) step({ KeyW: true });
  const current = snapshotWear(body);
  assert.ok(current.tires > opening.tires && current.engine > opening.engine);
  reset();
  assert.deepEqual(
    snapshotWear(body),
    current,
    "a recovery retains wear and cracked glass",
  );
  beginWear(body, opening, true);
  assert.deepEqual(
    snapshotWear(body),
    opening,
    "restart restores the opening setup",
  );
  const plan = planService(opening, ["tires", "damage"]);
  assert.equal(plan.wear.tires, 0);
  assert.equal(plan.wear.damage, 0);
  assert.equal(plan.wear.engine, 0.4);
  assert.equal(opening.tires, 0.52);
  assert.equal(opening.damage, 0.58);
  beginWear(body, plan.wear, true);
  assert.deepEqual(snapshotWear(body), plan.wear);
  beginWear(body, null, false);
  assert.equal(body.wear, null);
  assert.equal(body.damage, 0);
  assert.equal(snapshotWear(body), null);
  assert.equal(wearIndicator(body), "");
});

test("a service stop charges each job at most once and rejects over-budget plans atomically", () => {
  const worn = {
    tires: 0.8,
    suspension: 0.8,
    drivetrain: 0.8,
    engine: 0.8,
    damage: 0.8,
  };
  const skip = planService(worn, [], 17);
  assert.equal(skip.cost, 0);
  assert.equal(skip.remaining, 17);
  assert.deepEqual(skip.wear, worn);
  const some = planService(
    worn,
    ["tires", "tires", "drivetrain", "invalid"],
    18,
  );
  assert.equal(some.cost, 18);
  assert.equal(some.remaining, 0);
  assert.equal(some.wear.tires, 0);
  assert.equal(some.wear.drivetrain, 0);
  assert.throws(() => planService(worn, ["engine", "tires"], 20), RangeError);
  assert.equal(worn.tires, 0.8);
  assert.equal(planService({}, ["engine", "tires"]).cost, 0);
  const normalized = planService(
    { engine: 2, suspension: NaN, tires: -1 },
    [],
    0,
  );
  assert.equal(normalized.wear.engine, 1);
  assert.equal(normalized.wear.suspension, 0);
  assert.equal(normalized.wear.tires, 0);
});

function stint(hz, options = {}) {
  const body = {
    v: 28,
    slip: 0.04,
    throttle: 0.79,
    boost: 0.6,
    redline: 8000,
    rpm: 5900,
    ...options,
  };
  beginWear(body, null, true);
  for (let i = 0; i < hz * 120; i++) {
    body.impact = i === hz * 12 ? 0.55 : 0;
    body.impactEnd = "front";
    stepWear(body, 1 / hz, {
      surface: "Gravel",
      shifted: i % (hz * 5) === 0,
      landingSpeed: i === hz * 30 ? 6 : 0,
    });
  }
  return snapshotWear(body);
}

test("distance, engine load, shifts, landings and impacts are independent of frame rate", () => {
  const a = stint(30),
    b = stint(120);
  for (const key of Object.keys(a))
    assert.ok(Math.abs(a[key] - b[key]) < 1e-10, key);
  const slide = stint(60, { slip: 0.7, rearLock: 0.8 });
  assert.ok(slide.tires > a.tires + 0.2 && slide.drivetrain > a.drivetrain);
  const limiter = stint(60, { limiter: true, rpm: 8000 });
  assert.ok(limiter.engine > a.engine + 0.5 && limiter.engine <= 1);
  const { body } = fixture();
  const parked = snapshotWear(body);
  stepWear(body, 5, { surface: "Gravel" });
  assert.deepEqual(snapshotWear(body), parked);
});

test("contact direction and engine layout affect damage without double counting a collision", () => {
  const impact = (rearEngine = false) => {
    const { body } = fixture();
    const obstacles = createObstacles(),
      tree = [0, 0, -8];
    obstacles.add(tree, tree, 0.3, "tree");
    Object.assign(body, { v: 25, d: 5.8 });
    resolveImpacts(body, obstacles, 0.01);
    assert.equal(body.impactEnd, "front");
    assert.ok(
      body.damage > 0.2,
      "career crash damage applies even when quick damage is disabled",
    );
    stepWear(body, 0.01, { rearEngine });
    const after = snapshotWear(body);
    body.d += 0.08;
    resolveImpacts(body, obstacles, 0.01);
    assert.equal(body.impact, 0);
    stepWear(body, 0.01, { rearEngine });
    assert.ok(body.wear.engine - after.engine < 0.00001);
    return after;
  };
  const front = impact(),
    mid = impact(true);
  assert.ok(front.engine > mid.engine * 2);
  assert.ok(mid.suspension > 0.2);
  const { body } = fixture();
  Object.assign(body, { impact: 1, impactEnd: "side" });
  stepWear(body, 0.01);
  assert.ok(
    body.wear.tires > front.tires && body.wear.suspension > front.suspension,
  );
});

test("critical parts reduce grip, damping, shift response and power, while the car can still finish", () => {
  const degraded = fixture({
    tires: 1,
    suspension: 1,
    drivetrain: 1,
    engine: 1,
  });
  const healthy = fixture(null, false);
  const f = wearEffects(degraded.body);
  assert.ok(f.grip < 0.8 && f.damping < 0.6 && f.shift > 2 && f.power < 0.5);
  assert.ok(wearIndicator(degraded.body).includes("Limp"));
  for (let i = 0; i < 1000; i++) {
    healthy.step({ KeyW: true });
    degraded.step({ KeyW: true });
  }
  assert.ok(degraded.body.v > 4 && degraded.body.d > 35);
  assert.ok(healthy.body.v > degraded.body.v);
  assert.equal(degraded.body.angle, 0);
  assert.ok(degraded.body.corners.every((c) => c.grip < 0.8));
  for (const [wear, threshold] of [
    [{}, 0.13],
    [{ drivetrain: 1 }, 0.3],
  ]) {
    const { body, step } = fixture(wear);
    body.manual = true;
    body.v = 12;
    step({ shift: 1, KeyW: true });
    assert.equal(body.gear, 2);
    assert.ok(
      wear.drivetrain
        ? body.shiftTimer > threshold
        : body.shiftTimer < threshold,
    );
  }
});

test("windscreen damage does not cut engine torque or trigger oil warnings in the mechanical model", () => {
  const { body } = fixture({ damage: 1 });
  assert.equal(wearEffects(body).power, 1);
  assert.equal(
    readInstruments(drivetrains[0], 5000, 2, 0.8, body).oilWarning,
    false,
  );
  body.wear.engine = 0.95;
  assert.ok(wearEffects(body).power < 0.7);
  assert.equal(
    readInstruments(drivetrains[0], 5000, 2, 0.8, body).oilWarning,
    true,
  );
});

test("every vehicle can launch and travel under complete mechanical failure", () => {
  for (const [index] of drivetrains.entries()) {
    const { body, step } = fixture(
      { tires: 1, suspension: 1, drivetrain: 1, engine: 1, damage: 1 },
      true,
      index,
    );
    for (let n = 0; n < 1800; n++) step({ KeyW: true });
    assert.ok(body.d > 100 && body.v > 11 && body.v < 29, "vehicle " + index);
    assert.ok(body.corners.every((c) => Number.isFinite(c.wheel.position.y)));
    assert.equal(body.angle, 0);
  }
});

test("rough ground, mismatched tires and a heavy touchdown increase wear on the affected components", () => {
  const section = ({
    tires = "Gravel",
    air = false,
    off = false,
    landingSpeed = 0,
  } = {}) => {
    const body = {
      v: 20,
      tires,
      airborne: air,
      corners: Array.from({ length: 4 }, () => ({ surface: "Gravel" })),
    };
    beginWear(body, null, true);
    stepWear(body, 50, { surface: "Gravel", off, landingSpeed });
    return snapshotWear(body);
  };
  const clean = section();
  const wrong = section({ tires: "Tarmac" });
  assert.ok(wrong.tires > clean.tires);
  assert.equal(wrong.suspension, clean.suspension);
  const verge = section({ off: true });
  assert.ok(verge.tires > clean.tires && verge.suspension > clean.suspension);
  const flight = section({ air: true });
  assert.equal(flight.tires, 0);
  assert.equal(flight.suspension, 0);
  assert.deepEqual(section({ landingSpeed: 2 }), clean);
  const jump = section({ landingSpeed: 9 });
  assert.ok(
    jump.suspension > clean.suspension + 0.035 && jump.tires > clean.tires,
  );
  assert.equal(jump.engine, clean.engine);
});

test("crash-only events retain their original performance penalties and never accrue mechanical wear", () => {
  const { body, step } = fixture(null, false);
  body.damageEnabled = true;
  body.damage = 0.5;
  const before = wearEffects(body);
  assert.equal(before.power, 0.79);
  assert.equal(before.steering, 0.88);
  assert.equal(before.braking, 0.91);
  for (let n = 0; n < 200; n++) step({ KeyW: true });
  assert.equal(snapshotWear(body), null);
  assert.match(wearIndicator(body), /Damage 50%/);
  beginWear(body);
  assert.equal(body.damage, 0);
  assert.equal(snapshotWear(body).engine, 0);
});

test("landing wear measures closure against the road instead of absolute descent", () => {
  function land(floorChange, height) {
    const { body, course, step } = fixture();
    Object.assign(body, { airborne: true, grip: 0, height, heave: -7 });
    course.ground = () => floorChange;
    step({});
    assert.equal(body.airborne, false);
    return body.wear.suspension;
  }
  assert.ok(land(0, 0.18) > 0.01);
  assert.equal(land(-0.065, 0.146), 0);
});

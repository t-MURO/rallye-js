import assert from "node:assert/strict";
import { driveLine } from "./test-driver.mjs";
import { seasons, createCareerStore } from "./career.js";
import { previewRoute } from "./locations.js";
import { roadProfile } from "./road-profile.js";
import { sampleClimate, roadWetness } from "./climate.js";
import { resetVehicle, stepVehicle } from "./physics.js";
import { createObstacles } from "./impacts.js";
import { beginWear, snapshotWear, planService } from "./service.js";

// Simulate complete event calendars with production road profiles and physics.
// Use simple wheel geometry and no scenery. Stress runs place a single obstacle
// directly ahead on alternate stages, so impacts are reproducible.
const car = {
  scale: { x: 1, y: 1, z: 1 },
  userData: {
    wheels: [-1.25, 1.25].flatMap((z) =>
      [-0.77, 0.77].map((x) => ({
        position: { x, y: 0.33, z },
        rotation: {},
        userData: { radius: 0.33 },
      })),
    ),
  },
};
const roads = new Map();
function road(round) {
  const { stage, variant, reverse } = round;
  const key = [stage, variant, reverse].join("/");
  if (!roads.has(key)) {
    const info = previewRoute(stage, variant, reverse);
    const { ground, toRace, features } = roadProfile(info);
    const course = { ...info, ground, yaw: info.route.yaw };
    for (const name of ["inWater", "onIce", "halfWidth"])
      if (features[name]) course[name] = (d) => features[name](toRace(d));
    roads.set(key, course);
  }
  return { ...roads.get(key) };
}

function runStage(round, index, start, impact) {
  const course = road(round);
  const surfaceGrip = course.grip;
  const body = { tires: "Auto" };
  beginWear(body, start, true);
  resetVehicle(body, course, car, index, 0);
  const inputs = {},
    climate = {};
  let frames = 0,
    hit = false;
  while (body.d < course.len) {
    assert.ok(frames < course.len * 25, course.name + " stalled at " + body.d);
    if (frames % 5 === 0) {
      sampleClimate(
        round.conditions,
        course.biome,
        body.d / course.len,
        climate,
      );
      course.weather = climate.current;
      course.wetness = roadWetness(course.country, climate.rain, climate.snow);
      course.snowfall = climate.snow;
      course.grip = surfaceGrip * climate.grip;
      driveLine(course, body, inputs);
    }
    if (impact && !hit && !course.obstacles && body.d >= course.len * 0.31) {
      course.obstacles = createObstacles();
      const p = [body.X, 0, -(body.d + 2.3)];
      course.obstacles.add(p, p, 0.33, "tree");
    }
    assert.equal(stepVehicle(body, course, car, index, inputs, 0.01), false);
    if (body.impact) {
      hit = true;
      course.obstacles = undefined;
    }
    frames++;
  }
  assert.equal(hit, impact);
  const wear = snapshotWear(body);
  for (const value of Object.values(wear)) assert.ok(value >= 0 && value <= 1);
  return { wear, time: frames * 0.01 };
}

function repair(arrival) {
  let plan = planService(arrival);
  const selected = [];
  const weight = {
    tires: 1,
    suspension: 0.82,
    drivetrain: 0.86,
    engine: 1.35,
    damage: 0.55,
  };
  const order = plan.rows.sort(
    (a, b) => b.value * weight[b.key] - a.value * weight[a.key],
  );
  for (const job of order) {
    if (job.minutes > 0 && job.minutes <= plan.remaining) {
      selected.push(job.key);
      plan = planService(arrival, selected);
    }
  }
  return plan;
}

function simulate(cup, index, stress, service) {
  let time = 0,
    cost = 0,
    deferred = 0,
    critical = 0;
  let save = null;
  const storage = { getItem: () => save, setItem: (_, data) => (save = data) };
  let active = createCareerStore(storage).start(cup.id, index, "Club", 4711);
  const peak = planService(null).wear;
  for (const [i, round] of cup.rounds.entries()) {
    assert.deepEqual(active.next, round);
    const stage = runStage(round, index, active.wear, stress && i % 2 === 0);
    time += stage.time;
    const { wear } = stage;
    for (const key in peak) peak[key] = Math.max(peak[key], wear[key]);
    if (
      Math.max(wear.engine, wear.drivetrain, wear.suspension, wear.tires) >= 0.9
    )
      critical++;
    active.finish(stage.time, 0, wear);
    active = createCareerStore(storage).active;
    assert.deepEqual(active.wear, wear);
    if (active.complete) continue;
    if (service) {
      const plan = repair(wear);
      assert.ok(plan.cost <= 20);
      cost += plan.cost;
      deferred += plan.rows.filter((job) => job.minutes && !job.chosen).length;
      active.depart(plan.wear);
      assert.deepEqual(active.wear, plan.wear);
    } else active.depart();
    assert.equal(active.last.elapsed, Math.round(stage.time * 1000) / 1000);
  }
  assert.ok(active.complete);
  const percent = Object.fromEntries(
    Object.entries(peak).map(([k, v]) => [k, Math.round(v * 100)]),
  );
  return {
    cup: cup.name,
    index,
    stress,
    service,
    seconds: Math.round(time),
    minutes: cost,
    deferred,
    critical,
    ...percent,
  };
}

const results = [];
for (const cup of seasons) {
  const entries =
    process.env.GARAGE === "1" ? cup.vehicles : cup.vehicles.slice(0, 1);
  for (const index of entries) {
    for (const stress of [false, true]) {
      const serviced = simulate(cup, index, stress, true);
      const skipped = simulate(cup, index, stress, false);
      assert.ok(serviced.minutes > 0 && serviced.deferred > 0);
      assert.ok(serviced.tires < skipped.tires);
      assert.equal(serviced.critical, 0);
      results.push(serviced, skipped);
    }
  }
}
console.table(results);

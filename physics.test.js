import test from "node:test";
import assert from "node:assert/strict";
import { resetVehicle, stepVehicle } from "./physics.js";
import { makeTerrain } from "./terrain.js";

function setup(ground = () => 0, index = 0, dt = 0.01) {
  const course = { ground, x: () => 0, yaw: () => 0, grip: 0.82 };
  const wheels = [-1.25, 1.25].flatMap((z) =>
    [-0.8, 0.8].map((x) => ({
      position: { x, y: 0.34, z },
      rotation: {},
      userData: { radius: 0.34 },
    })),
  );
  const car = {
    userData: { wheels, powerToWeight: 0.25 },
    scale: { x: 1, y: 1, z: 1 },
  };
  const body = {};
  const reset = (d = 0) => resetVehicle(body, course, car, index, d);
  reset();
  function run(steps, keys = {}) {
    for (let i = 0; i < steps; i++)
      assert.equal(stepVehicle(body, course, car, index, keys, dt), false);
  }
  return { body, course, wheels, run, reset };
}

test("road curvature does not steer the car", () => {
  const { body, course, run } = setup();
  course.yaw = () => 0.22;
  run(200, { KeyW: true });
  assert.equal(body.angle, 0);
  assert.equal(body.X, 0);
});

test("one wheel climbs an obstacle and settles at its original rest height after resetting", () => {
  const { body, run, reset, wheels } = setup((d, x) =>
    d > 2 && d < 4 && x > 0 ? 0.09 : 0,
  );
  body.v = 10;
  run(9);
  assert.ok(wheels[1].position.y > wheels[0].position.y + 0.05);
  assert.ok(body.roll > 0);
  for (let i = 0; i < 3; i++) reset();
  assert.ok(wheels.every((w) => w.position.y === 0.34));
  assert.equal(body.v, 0);
  assert.equal(body.grip, 1);
});

test("acceleration pitches up, braking dives, and steering loads the outside tyres", () => {
  const { body, run } = setup();
  run(200, { KeyW: true });
  assert.ok(body.pitch > 0.01);
  run(18, { KeyS: true });
  assert.ok(body.pitch < -0.01);
  run(24, { KeyA: true });
  assert.ok(body.roll < -0.01);
});

test("fast crests unload all four tyres, disabling steering until landing", () => {
  const { body, run, wheels } = setup((d) =>
    Math.abs(d - 22) < 10
      ? 0.32 * (1 + Math.cos(((d - 22) * Math.PI) / 10))
      : 0,
  );
  body.v = 32;
  let flight = 0;
  for (let i = 0; i < 260; i++) {
    const before = body.angle;
    const airborne = body.airborne;
    run(1, airborne ? { KeyA: true } : {});
    if (airborne) {
      flight++;
      assert.equal(body.angle, before);
    }
    for (const w of wheels)
      assert.ok(w.position.y >= 0.194 && w.position.y <= 0.453);
    assert.ok(body.height >= -0.113);
  }
  assert.ok(flight > 3);
  assert.ok(!body.airborne && body.grip > 0.98 && Math.abs(body.height) < 0.01);
});

test("countersteer and easing off reduce a handbrake slide", () => {
  const { body, run } = setup();
  body.v = 21;
  run(26, { KeyA: true, Space: true });
  const slide = Math.abs(body.slip);
  assert.ok(slide > 0.16);
  // The rear wheels spin back up before the chassis settles.
  run(15, { KeyD: true });
  assert.ok(body.rearLock > 0 && body.rearLock < 0.5);
  assert.ok(Math.abs(body.slip) > slide / 2);
  run(15, { KeyD: true });
  assert.ok(Math.abs(body.slip) < slide / 2);
  assert.ok(body.rearLock < 0.1);
});

test("a verge hit scrubs speed without teleporting or steering the car", () => {
  const { body, run } = setup();
  body.v = 24;
  body.X = 5.5;
  body.angle = -0.6;
  run(30, { KeyW: true });
  assert.ok(body.X > 5.5 && body.X <= 5.85001);
  assert.ok(body.v > 0 && body.v < 8);
  assert.equal(body.angle, -0.6);
});

test("the four cars have distinct steering and boost responses", () => {
  const angles = new Set(),
    boosts = new Set();
  for (let index = 0; index < 4; index++) {
    const { body, run } = setup(undefined, index);
    body.v = 10;
    run(22, { KeyW: true, KeyA: true });
    angles.add(body.angle);
    boosts.add(body.boost);
  }
  assert.equal(angles.size, 4);
  assert.equal(boosts.size, 4);
});

test("the same Finnish gravel crest is planted at low speed and a jump at high speed", () => {
  const { ground } = makeTerrain(
    0,
    { x: () => 0, y: () => 0, yaw: () => 0, len: 120 },
    () => 0.5,
  );
  function traverse(speed) {
    const { body, run } = setup(ground);
    let flight = 0;
    for (let i = 0; i < 1200 && body.d < 85; i++) {
      body.v = speed;
      run(1);
      if (body.airborne) flight++;
      assert.ok(Number.isFinite(body.height));
    }
    assert.ok(body.d > 84);
    return flight;
  }
  assert.equal(traverse(9), 0);
  assert.ok(traverse(32) > 5);
});

test("suspension is stable across the physics step range", () => {
  const samples = [0.01, 0.005].map((dt) => {
    const { body, run } = setup((d) => 0.073 * Math.sin(d * 0.8), 0, dt);
    run(Math.round(1.7 / dt), { KeyW: true });
    return body;
  });
  assert.ok(Math.abs(samples[0].height - samples[1].height) < 0.01);
  assert.ok(Math.abs(samples[0].pitch - samples[1].pitch) < 0.01);
});

test("braking during a backwards slide after a 180 never adds speed", () => {
  for (let index = 0; index < 4; index++) {
    const { body, course, run } = setup(undefined, index);
    // Enter at a small angle across the road to leave enough room for the spin.
    course.x = (d) => -0.16 * d;
    course.yaw = () => Math.atan(0.16);
    body.v = 30;
    run(150, { KeyA: true, Space: true });
    run(140, { Space: true });
    assert.ok(body.angle > Math.PI && body.v < -4);
    assert.ok(body.gear > 0);
    for (let i = 0; i < 100 && body.v < -0.2; i++) {
      const speed = Math.abs(body.v);
      run(1, { KeyS: true });
      assert.ok(Math.abs(body.v) < speed);
    }
    assert.ok(Math.abs(body.v) < 0.2);
    const stoppedAt = body.d;
    run(100, { KeyW: true });
    assert.ok(body.gear > 0 && body.v > 4 && body.d < stoppedAt);
  }
});

test("each contact patch can cross a verge or ice boundary independently", () => {
  const { body, course, run } = setup();
  course.surface = "Tarmac";
  course.onIce = (d) => d > 0;
  body.X = 3.9;
  run(2);
  const [leftFront, rightFront, leftRear, rightRear] = body.corners;
  assert.deepEqual(
    body.corners.map((c) => c.surface),
    ["Ice", "Verge", "Tarmac", "Verge"],
  );
  assert.ok(leftFront.grip < leftRear.grip);
  assert.ok(rightFront.grip < leftRear.grip && rightRear.grip < leftRear.grip);
  assert.ok(leftFront.cornering < leftRear.cornering);
});

test("outside tyres load up, braking shifts grip to the front, and reset settles the car", () => {
  const { body, run, reset } = setup();
  body.v = 18;
  run(28, { KeyA: true });
  const [fl, fr, rl, rr] = body.corners;
  assert.ok(fr.load > fl.load && rr.load > rl.load);
  run(18, { KeyS: true });
  assert.ok(fl.load + fr.load > rl.load + rr.load);
  body.tires = "Wet";
  reset();
  assert.equal(body.compound, "Wet");
  assert.equal(body.longitudinalLoad, 0);
  assert.equal(body.lateralLoad, 0);
  assert.equal(body.yawMomentum, 0);
  assert.equal(body.rollMomentum, 0);
});

test("Auto matches each road and weather, while the wrong compound loses grip", () => {
  for (const [surface, weather, match, wrong] of [
    ["Gravel", "Clear", "Gravel", "Tarmac"],
    ["Tarmac", "Fog", "Tarmac", "Snow"],
    ["Tarmac", "Rain", "Wet", "Gravel"],
    ["Gravel", "Snow", "Snow", "Tarmac"],
    ["Snow", "Clear", "Snow", "Wet"],
  ]) {
    const turn = (tires) => {
      const { body, course, run } = setup();
      Object.assign(course, { surface, weather });
      body.tires = tires;
      body.v = 18;
      run(35, { KeyA: true });
      return body;
    };
    const auto = turn("Auto"),
      fitted = turn(match),
      mismatch = turn(wrong);
    assert.equal(auto.compound, match);
    assert.equal(auto.angle, fitted.angle);
    assert.ok(fitted.angle > mismatch.angle);
    assert.ok(fitted.corners[0].grip > mismatch.corners[0].grip);
  }
});

test("hard braking pulls toward the tyres with grip on a split surface", () => {
  function stopFrom(x) {
    const { body, run } = setup();
    body.v = 20;
    body.X = x;
    run(35, { KeyS: true });
    return body;
  }
  const left = stopFrom(-3.9),
    center = stopFrom(0),
    right = stopFrom(3.9);
  assert.equal(center.angle, 0);
  assert.ok(left.angle < -0.02 && right.angle > 0.02);
  assert.ok(center.v < left.v && center.v < right.v);
});

test("wet, loose and snowy roads require earlier braking from 100 km/h", () => {
  function distance(surface, weather, grip) {
    const { body, course, run } = setup();
    Object.assign(course, { surface, weather, grip });
    body.v = 100 / 3.6;
    body.gear = 4;
    for (let i = 0; i < 900 && body.v > 0.05; i++) run(1, { KeyS: true });
    assert.ok(Math.abs(body.v) <= 0.05);
    return body.d;
  }
  const dry = distance("Tarmac", "Clear", 1);
  const gravel = distance("Gravel", "Clear", 0.82);
  const wet = distance("Tarmac", "Rain", 0.78);
  const snow = distance("Snow", "Snow", 0.6 * 0.67);
  assert.ok(dry > 29 && dry < 34);
  assert.ok(gravel > dry + 4 && gravel < 45);
  assert.ok(wet > dry + 6 && wet < 45);
  assert.ok(snow > 60 && snow < 80);
});

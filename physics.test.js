import { cars } from "./garage.js";
import { createRoute } from "./routes.js";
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

test("the garage has distinct steering and acceleration responses", () => {
  const angles = new Set(),
    speeds = new Set();
  for (let index = 0; index < cars.length; index++) {
    const { body, run } = setup(undefined, index);
    body.v = 10;
    run(22, { KeyW: true, KeyA: true });
    angles.add(body.angle);
    speeds.add(body.v);
  }
  assert.equal(angles.size, cars.length);
  assert.equal(speeds.size, cars.length);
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
  for (let index = 0; index < cars.length; index++) {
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

function switchbacks(dt = 0.01, reverse = false) {
  const race = setup(undefined, 0, dt);
  const route = createRoute({ len: 540, biome: 1, reverse });
  Object.assign(race.course, {
    route,
    yaw: route.yaw,
    ground: route.y,
    surface: "Tarmac",
    grip: 1,
  });
  race.reset();
  return { ...race, route };
}

test("unsteered driving is straight in the world across a hairpin apex", () => {
  const { body, route, run, reset } = switchbacks();
  reset(route.hairpins[0]);
  const start = route.point(body.d, body.X);
  const heading = body.angle;
  body.v = 12;
  run(32);
  const end = route.point(body.d, body.X);
  assert.equal(body.angle, heading);
  assert.ok(body.X > 0.35);
  assert.ok(
    Math.abs(
      (end.x - start.x) * Math.cos(heading) -
        (end.z - start.z) * Math.sin(heading),
    ) < 1e-6,
  );
  for (const c of body.corners) {
    const p = route.point(c.d, c.X);
    const dx = Math.cos(heading) * c.x + Math.sin(heading) * c.z;
    const dz = Math.cos(heading) * c.z - Math.sin(heading) * c.x;
    assert.ok(Math.abs(p.x - end.x - dx) < 1e-6);
    assert.ok(Math.abs(p.z - end.z - dz) < 1e-6);
  }
});

test("a driver can follow both legs of a hairpin pair in either direction at 100 and 200 Hz", () => {
  for (const reverse of [false, true])
    for (const dt of [0.01, 0.005]) {
      const { body, route, run, reset } = switchbacks(dt, reverse);
      const [first, second] = route.hairpins;
      reset(first - 62);
      body.v = 10;
      let peak = 0;
      for (let i = 0; i < 32 / dt && body.d < second + 55; i++) {
        const target = route.point(body.d + 4),
          from = route.point(body.d, body.X);
        const delta =
          -Math.atan2(target.x - from.x, from.z - target.z) - body.angle;
        const axis = 4 * Math.atan2(Math.sin(delta), Math.cos(delta));
        const d = body.d;
        run(1, {
          axis,
          throttle: body.v < 10 ? 1 : 0,
          brake: body.v > 11 ? 0.4 : 0,
        });
        assert.ok(body.d > d && Math.abs(body.X) < 2);
        peak = Math.max(peak, Math.abs(body.angle));
      }
      assert.ok(peak > 3 && body.d >= second + 55);
      assert.ok(Math.abs(body.angle) < 0.1);
    }
});

test("the same hill speeds up a coasting car downhill and slows it uphill", () => {
  const { body, route, run, reset } = switchbacks();
  const top = route.crests[0];
  const coast = (angle) => {
    reset(top + 9);
    body.angle += angle;
    run(5);
    assert.equal(body.v, 0);
    body.v = 12;
    run(20);
    return body.v;
  };
  assert.ok(coast(0) > coast(Math.PI) + 0.1);
});

test("narrow sections affect the outside wheels before the driver reaches the verge", () => {
  const { body, course, run, reset } = switchbacks();
  course.halfWidth = () => 3.15;
  reset(55);
  body.X = 2.7;
  run(2);
  assert.deepEqual(
    body.corners.map((c) => c.surface),
    ["Tarmac", "Verge", "Tarmac", "Verge"],
  );
});

test("changing weather progressively affects the fitted compound", () => {
  const { body, course, run } = setup();
  course.surface = "Tarmac";
  course.grip = 1;
  body.tires = "Tarmac";
  function grip(wetness, snowfall = 0) {
    Object.assign(course, { wetness, snowfall });
    run(1);
    return body.corners[0].grip;
  }
  const dry = grip(0),
    damp = grip(0.5),
    wet = grip(1),
    slush = grip(0, 0.5),
    snow = grip(0, 1);
  assert.ok(dry > damp && damp > wet);
  assert.ok(dry > slush && slush > snow);
  assert.ok(Math.abs(damp - (dry + wet) / 2) < 1e-6);
  body.tires = "Auto";
  assert.equal(grip(0.3), 1);
});

test("differential lock transfers drive across a split surface and RWD leaves the front free", () => {
  function accelerate(lock) {
    const { body, course, run } = setup(undefined, 4);
    course.surface = "Tarmac";
    body.X = 3.9;
    body.tune = { lock };
    run(60, { KeyW: true });
    const [fl, fr, rl, rr] = body.corners;
    assert.equal(fl.force + fr.force, 0);
    if (lock === 0) {
      assert.ok(rr.slipRatio > rl.slipRatio);
      assert.equal(rl.force, rr.force);
    } else {
      assert.ok(Math.abs(rr.slipRatio - rl.slipRatio) < 0.01);
      assert.ok(rl.force > rr.force);
    }
    assert.ok(rl.force <= rl.limit && rr.force <= rr.limit);
    return body.v;
  }
  assert.ok(accelerate(85) > accelerate(0));
});

test("wheel paths, brake bias and cold inflation change per-wheel forces", () => {
  const { body, run } = setup();
  body.v = 22;
  body.tune = { bias: 70, pressure: 155 };
  run(20, { KeyA: true, brake: 0.25 });
  const [fl, fr, rl] = body.corners;
  assert.ok(fl.steerAngle > fr.steerAngle && fr.roadSpeed > fl.roadSpeed);
  assert.ok(fl.slipAngle !== fr.slipAngle && fl.retarding > 2 * rl.retarding);
  assert.ok(fl.pressure > 155 && fl.pressure < 165);
  assert.ok(fl.brakeTemp > rl.brakeTemp);
});

test("successive high-speed stops produce brake fade and cooling restores bite", () => {
  const { body, course, run } = setup();
  course.grip = 1;
  course.surface = "Tarmac";
  const stop = () => {
    body.v = 42;
    body.gear = 5;
    const start = body.d;
    for (let i = 0; i < 800 && body.v > 0.1; i++) run(1, { KeyS: true });
    assert.ok(body.v <= 0.1);
    return body.d - start;
  };
  const cold = stop();
  for (let i = 0; i < 9; i++) stop();
  const hot = stop();
  assert.ok(body.corners[0].fade > 0);
  assert.ok(hot > cold + 3);
  body.v = 0;
  run(20000);
  assert.equal(body.corners[0].fade, 0);
  assert.ok(stop() < hot);
});

test("loose-road wear persists during recovery but a fresh run clears grooves and heat", () => {
  const { body, course, run, wheels } = setup();
  const car = { userData: { wheels }, scale: { x: 1, y: 1, z: 1 } };
  course.surface = "Gravel";
  body.v = 18;
  run(60, { KeyS: true });
  assert.ok(body.ruts.size > 0 && body.corners.some((w) => w.rut > 0));
  const temp = body.corners[0].brakeTemp;
  resetVehicle(body, course, car, 0, 1, true);
  assert.equal(body.corners[0].brakeTemp, temp);
  assert.ok(body.corners[0].rut > 0);
  resetVehicle(body, course, car, 0, 0);
  assert.equal(body.ruts.size, 0);
  assert.equal(body.corners[0].brakeTemp, body.ambient);
});

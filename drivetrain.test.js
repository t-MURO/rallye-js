import test from "node:test";
import assert from "node:assert/strict";
import { cars } from "./garage.js";
import {
  drivetrains,
  gearLabel,
  resetDrivetrain,
  stepDrivetrain,
} from "./drivetrain.js";

function bench(index = 0, manual = false) {
  const body = { v: 0, manual };
  resetDrivetrain(body, index);
  const spec = drivetrains[index];
  function run(steps, inputs = {}) {
    let output;
    for (let i = 0; i < steps; i++)
      output = stepDrivetrain(body, index, inputs, 0.01);
    return output;
  }
  return { body, spec, run };
}

test("every garage car has a working drivetrain at its advertised weight", () => {
  assert.equal(drivetrains.length, cars.length);
  for (const [index, car] of cars.entries()) {
    const { run } = bench(index);
    const launch = run(60, { gas: 1 });
    assert.ok(Number.isFinite(launch.accel) && launch.accel > 0, car[0]);
    assert.ok(launch.frontShare >= 0 && launch.frontShare <= 1, car[0]);
  }
});

test("reset clears the drivetrain without losing the driver's shift mode", () => {
  for (const [index, spec] of drivetrains.entries()) {
    const { body, run } = bench(index, true);
    run(60, { gas: 1 });
    run(1, { shift: 1 });
    resetDrivetrain(body, index);
    assert.ok(body.manual);
    assert.equal(body.gear, 1);
    assert.equal(body.topGear, spec.gears.length);
    assert.equal(body.shiftTimer, 0);
    assert.equal(body.rpm, spec.idle);
    assert.equal(body.throttle, 0);
    assert.ok(body.rpm < body.shiftPoint && body.shiftPoint < body.redline);
  }
});

test("in manual the road speed and selected ratio set rpm, with a torque interruption on shift", () => {
  for (const [index, spec] of drivetrains.entries()) {
    const { body, run } = bench(index, true);
    body.v = 14;
    const first = run(80, { gas: 1 });
    assert.ok(first.accel > 0);
    const before = body.rpm;
    const cut = run(1, { shift: 1, gas: 1 });
    assert.equal(body.gear, 2);
    assert.equal(cut.accel, 0);
    assert.ok(body.shiftTimer > 0);
    run(1, { shift: 1, gas: 1 });
    assert.equal(body.gear, 2, "cannot select another ratio mid-shift");
    const second = run(80, { gas: 1 });
    assert.ok(second.accel > 0);
    assert.ok(
      Math.abs(body.rpm / before - spec.gears[1] / spec.gears[0]) < 0.001,
    );
  }
});

test("manual protects against a destructive downshift and holds first at the rev limiter", () => {
  const { body, run } = bench(0, true);
  body.v = 20;
  const cut = run(80, { gas: 1 });
  assert.equal(body.gear, 1);
  assert.ok(body.limiter && cut.accel === 0 && body.rpm <= body.redline);
  run(1, { shift: 1 });
  const resumed = run(60, { gas: 1 });
  assert.ok(!body.limiter && resumed.accel > 0);
  run(1, { shift: -1 });
  assert.equal(body.gear, 2);
  body.v = 12;
  run(1, { shift: -1 });
  assert.equal(body.gear, 1);
});

test("automatic boxes use every ratio and hold it at steady speed without hunting", () => {
  for (const [index] of drivetrains.entries()) {
    const { body, run } = bench(index);
    let last = 1;
    for (let step = 0; step < 1200; step++) {
      body.v = step * 0.05;
      run(1, { gas: 1 });
      if (body.gear === last) continue;
      assert.equal(body.gear, last + 1);
      last = body.gear;
      run(120, { gas: 1 });
      assert.equal(body.gear, last);
    }
    assert.equal(last, body.topGear);
    body.v = 8;
    run(250, { gas: 1 });
    assert.equal(body.gear, 1);
  }
});

test("lifting the throttle cuts drive and the lower gear offers more engine braking", () => {
  const { body, run } = bench(0, true);
  body.v = 13;
  const peak = run(180, { gas: 1 });
  assert.ok(peak.accel > 0);
  assert.equal(peak.engineBrake, 0);
  const low = run(60);
  assert.ok(low.accel === 0 && low.engineBrake > 0);
  run(1, { shift: 1 });
  const high = run(60);
  assert.ok(high.engineBrake < low.engineBrake && high.engineBrake > 0);
});

test("every car delivers torque directly and proportionally to throttle at fixed rpm", () => {
  for (const [index, spec] of drivetrains.entries()) {
    const { body, run } = bench(index, true);
    const ratio = spec.gears[0] * spec.finalDrive;
    const [rpm, torque] = spec.torque.find(([rpm]) => rpm > spec.idle + 1850);
    body.v = (rpm * 2 * Math.PI * spec.radius) / (ratio * 60);
    run(120);
    const expected = (torque * ratio * 0.86) / (spec.radius * spec.mass);
    for (const gas of [1, 0.5, 0, 0.1, 1]) {
      const { accel } = run(1, { gas });
      assert.ok(Math.abs(accel - gas * expected) < 1e-6, cars[index][0]);
    }
  }
});

test("braking precedes reverse in both shift modes and throttle stops reverse before first", () => {
  for (const manual of [true, false]) {
    const { body, run } = bench(0, manual);
    body.v = 7;
    const pedal = run(30, { brake: 0.72 });
    assert.equal(pedal.braking, 0.72);
    assert.equal(pedal.accel, 0);
    assert.equal(gearLabel(body.gear), "1");
    body.v = 0;
    assert.ok(run(30, { brake: 1 }).accel < 0);
    assert.equal(gearLabel(body.gear), "R");
    body.v = -5;
    const stop = run(5, { gas: 1 });
    assert.ok(stop.braking === 1 && !stop.accel);
    body.v = 0;
    assert.ok(run(1, { gas: 1 }).accel > 0);
    assert.equal(body.gear, 1);
  }
});

test("airborne engines flare without an automatic upshift and rolling backwards after a spin does not overrev first", () => {
  const { body, run } = bench();
  body.v = 17;
  body.airborne = true;
  run(60, { gas: 1 });
  assert.ok(body.rpm > body.shiftPoint);
  assert.equal(body.gear, 1);
  assert.equal(run(1).engineBrake, 0);
  body.airborne = false;
  body.v = -25;
  assert.ok(run(80, { gas: 1 }).accel > 0);
  assert.equal(body.gear, 1);
  assert.ok(body.rpm < body.shiftPoint && !body.limiter);
});

test("sliding broadside does not spin up the wheels or trigger a gear change", () => {
  const { body, spec, run } = bench();
  body.v = 27;
  body.slip = Math.PI / 2;
  run(40, { gas: 0.3 });
  assert.equal(body.gear, 1);
  assert.ok(body.rpm < spec.idle + 600);
  assert.equal(body.limiter, false);
});

test("the Stratos and 037 send all drive to the rear wheels", () => {
  for (const index of [4, 5]) {
    const { body, run } = bench(index);
    for (const speed of [0, 12]) {
      body.v = speed;
      const { frontShare, accel } = run(15, { gas: 1 });
      assert.equal(frontShare, 0);
      assert.ok(accel > 0);
    }
  }
});

test("the Escort can shift into seventh and drive there under manual control", () => {
  const { body, run } = bench(11, true);
  for (let gear = 2; gear <= 7; gear++) {
    body.v = gear * 6;
    run(1, { gas: 1, shift: 1 });
    const { accel } = run(50, { gas: 1 });
    assert.equal(body.gear, gear);
    assert.ok(accel > 0);
  }
  run(1, { gas: 1, shift: 1 });
  assert.equal(body.gear, 7);
});

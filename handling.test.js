import assert from "node:assert/strict";
import test from "node:test";
import { vehicleState, stepVehicle, rollWheels } from "./handling.js";
import { stages } from "./stage.js";

function drive(state, seconds, inputs, dt = 0.01) {
  for (let i = 0; i < Math.round(seconds / dt); i++)
    stepVehicle(state, { turn: 0, grip: 1, accel: 8, ...inputs }, dt);
  return state;
}
function corner(grip, duration, dt = 0.01) {
  const state = vehicleState();
  state.v = 18;
  drive(state, 0.2, { turn: 1, grip }, dt);
  drive(state, duration, { turn: 1, grip, hand: true }, dt);
  return drive(state, 0.4 - duration, { turn: 1, grip }, dt);
}

test("Without steering input, the car keeps its heading on every surface", () => {
  for (const [, , , , grip] of stages) {
    const state = vehicleState(0.35);
    drive(state, 2, { gas: true, grip });
    assert.ok(state.v > 0);
    assert.equal(state.angle, 0.35);
    assert.equal(state.steer, 0);
  }
});

for (const [stage, , , , grip] of stages) {
  test(stage + " — a longer pull trades speed for rotation", () => {
    const normal = corner(grip, 0),
      tap = corner(grip, 0.16),
      held = corner(grip, 0.4);
    assert.ok(held.angle > tap.angle && tap.angle > normal.angle);
    assert.ok(held.v < tap.v && tap.v < normal.v);
    assert.ok(Math.abs(held.slip) > Math.abs(normal.slip) * 1.5);
    const counter = { ...held };
    drive(held, 0.3, { grip });
    drive(counter, 0.3, { grip, turn: -1 });
    assert.ok(
      counter.angle < held.angle &&
        Math.abs(counter.slip) < Math.abs(held.slip),
    );
    drive(held, 1.3, { grip });
    assert.ok(held.rearLock === 0 && Math.abs(held.slip) < 0.01);
  });
}
test("Straight pull locks only the rear wheels without introducing yaw", () => {
  const state = vehicleState();
  state.v = 14;
  drive(state, 0.45, { hand: true });
  assert.equal(state.angle, 0);
  assert.equal(state.slip, 0);
  const wheels = [-1, 1].map((z) => ({
    position: { z },
    rotation: { x: 0 },
    userData: { radius: 0.33 },
  }));
  rollWheels(wheels, state, 0.01);
  assert.ok(wheels[0].rotation.x < 0);
  assert.equal(wheels[1].rotation.x, 0);
  drive(state, 0.1, {});
  assert.ok(state.rearLock > 0 && state.rearLock < 1);
  rollWheels(wheels, state, 0.01);
  assert.ok(wheels[1].rotation.x < 0);
});
test("Snow releases more slowly and has less braking force than tarmac", () => {
  const snow = corner(0.6, 0.4),
    dry = corner(1, 0.4);
  assert.ok(snow.v > dry.v);
  drive(snow, 0.2, { grip: 0.6 });
  drive(dry, 0.2, {});
  assert.ok(
    snow.rearLock > dry.rearLock && Math.abs(snow.slip) > Math.abs(dry.slip),
  );
});
test("Handbrake holds at rest and does not spin a slow car or reverse direction", () => {
  for (const v of [-2, 0, 2]) {
    const state = vehicleState();
    state.v = v;
    drive(state, 2, { hand: true, turn: 1 });
    assert.equal(Math.abs(state.v), 0);
    assert.ok(Math.abs(state.angle) < 0.08);
    drive(state, 0.5, { hand: true, gas: true, accel: 14.5 });
    assert.equal(Math.abs(state.v), 0);
    drive(state, 0.5, { hand: true, brake: true });
    assert.equal(Math.abs(state.v), 0);
  }
});
test("Substeps give consistent cornering", () => {
  const a = corner(0.82, 0.3),
    b = corner(0.82, 0.3, 0.005);
  for (const key of ["angle", "slip", "v"])
    assert.ok(Math.abs(a[key] - b[key]) < 0.025);
});

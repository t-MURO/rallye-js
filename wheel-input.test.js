import test from "node:test";
import assert from "node:assert/strict";
import {
  wheelSettings,
  sampleWheel,
  createWheelFeedback,
} from "./wheel-input.js";
import { readTune } from "./tuning.js";
import { stock } from "./running-gear.js";

test("wheel axes support independent pedals, shared pedals and shift edges", () => {
  const cfg = { ...wheelSettings(), up: 0, hand: 1 };
  const pad = {
    axes: [-1, 1, -1],
    buttons: [{ pressed: true }, { pressed: true }],
  };
  const first = sampleWheel(pad, [], cfg, 0.05);
  assert.equal(first.axis, 1);
  assert.equal(first.throttle, 0);
  assert.equal(first.brake, 1);
  assert.ok(first.hand && first.pressed(12) && !first.pressed(0));
  const shared = {
    ...cfg,
    gasMode: "positive",
    brakeMode: "negative",
    brake: 1,
  };
  const next = sampleWheel(pad, first.buttons, shared, 0.05);
  assert.ok(!next.pressed(12) && next.throttle === 1 && next.brake === 0);
  pad.axes = [0.01, -1];
  const last = sampleWheel(pad, [], shared, 0.05);
  assert.ok(last.axis === 0 && last.throttle === 0 && last.brake === 1);
  assert.equal(sampleWheel(pad, [], cfg, 0).brake, 0);
});

test("vibration is bounded, rate-limited and stops when the wheel goes away", () => {
  const feedback = createWheelFeedback(),
    calls = [];
  const pad = {
    vibrationActuator: {
      playEffect: (type, opts) => {
        calls.push([type, opts]);
      },
      reset: () => {
        calls.push("stop");
      },
    },
  };
  const car = {
    corners: [{ contact: 1, slipRatio: 4 }],
    impact: 1,
    heave: 3,
    slip: -0.2,
  };
  feedback.update(pad, car, 100);
  feedback.update(pad, car, 108);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].strongMagnitude, 1);
  assert.equal(calls[0][1].weakMagnitude, 1);
  feedback.update(null, car, 110);
  assert.equal(calls.at(-1), "stop");
});

test("fixed challenges bypass custom settings and malformed values use stock", () => {
  globalThis.localStorage = {
    getItem: () => JSON.stringify({ gearing: 110, pressure: 800, bias: "50" }),
  };
  try {
    assert.equal(readTune(0).gearing, 110);
    assert.equal(readTune(0).pressure, stock.pressure);
    assert.equal(readTune(0).bias, stock.bias);
    assert.deepEqual(readTune(0, "daily-2026-12-17"), stock);
    assert.deepEqual(readTune(0, "weekly-2026-12-14"), stock);
  } finally {
    delete globalThis.localStorage;
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { createChampionship } from "./championship.js";
import { samplePad } from "./controls.js";
test("four stages carry damage or charge repair once, with recovery already in elapsed time", () => {
  const rally = createChampionship(4);
  rally.finish(0, 103, 3, 0.25);
  assert.equal(rally.total, 103);
  assert.equal(rally.damage, 0.25);
  assert.throws(() => rally.finish(0, 103, 3, 0.25));
  rally.finish(1, 112, 0, 0.5);
  assert.equal(rally.repairCost, 10);
  rally.repair();
  rally.repair();
  assert.equal(rally.damage, 0);
  rally.finish(2, 89, 0, 0);
  rally.finish(3, 120, 6, 0.42);
  assert.equal(rally.total, 434);
  assert.equal(rally.complete, true);
  assert.equal(rally.results[1].service, 10);
});
test("controller calibration removes drift and preserves partial throttle, steering and button edges", () => {
  const pad = {
    axes: [0.09],
    buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })),
  };
  pad.buttons[0].pressed = true;
  pad.buttons[6].value = 0.03;
  pad.buttons[7].value = 0.55;
  const a = samplePad(pad, [], 0.1, 0.1);
  assert.equal(a.axis, 0);
  assert.equal(a.brake, 0);
  assert.ok(Math.abs(a.throttle - 0.5) < 1e-6);
  assert.ok(a.hand && a.pressed(0));
  pad.axes[0] = -0.55;
  const b = samplePad(pad, a.buttons, 0.1, 0.1);
  assert.ok(Math.abs(b.axis - 0.5) < 1e-6);
  assert.equal(b.pressed(0), false);
});

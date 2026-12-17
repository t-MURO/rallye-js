import test from "node:test";
import assert from "node:assert/strict";
import { ghostTargets, rivalTargets, signedGap } from "./split-targets.js";
import { previewRoute, stages } from "./locations.js";

test("ghost sectors use the first crossing after interpolation, even after a spin", () => {
  const samples = [
    [0, 0],
    [24, 0.9],
    [26, 1.1],
    [20, 1.3],
    [27, 1.5],
    [49, 2.1],
    [51, 5.2],
    [74, 6.1],
    [76, 6.3],
    [100, 7.23],
  ].map(([d, time]) => ({ d, time }));
  const controls = ghostTargets(samples, 100);
  assert.deepEqual(
    controls.map((t) => Math.round(t * 1000)),
    [1000, 5200, 6200, 7230],
  );
  assert.equal(ghostTargets(samples.slice(0, 5), 100), null);
});

test("rival pace comes from the route profile, including slow lanes and ice", () => {
  const simple = { route: { yaw: () => 0 }, grip: 1, len: 1000, biome: 0 };
  const conditions = {
    ...simple,
    inVillage: (d) => d > 515 && d < 735,
    onIce: (d) => d > 250 && d < 500,
  };
  const values = rivalTargets(conditions, 100, "Clear");
  assert.ok(values[2] - values[1] > values[3] - values[2]);
  assert.notDeepEqual(values, rivalTargets(simple, 100, "Clear"));
  assert.equal(values[3], 100);
});

test("all 60 stage profiles can be timed at an exact target in changing weather", () => {
  for (let stage = 0; stage < stages.length; stage++)
    for (const variant of [0, 1, 2])
      for (const reverse of [false, true]) {
        const route = previewRoute(stage, variant, reverse);
        const targets = rivalTargets(
          route,
          451.735,
          "Dynamic",
          stages[stage][4],
        );
        assert.equal(targets.length, 4);
        assert.equal(targets[3], 451.735);
        targets.forEach((value, i) => assert.ok(value > (targets[i - 1] ?? 0)));
      }
});

test("gaps use one sign with a neutral tie at the precision shown", () => {
  assert.equal(signedGap(-2.127), "−2.13");
  assert.equal(signedGap(0.002), "±0.00");
  assert.equal(signedGap(0.002, 3), "+0.002");
  assert.equal(signedGap(-0.0049), "±0.00");
});

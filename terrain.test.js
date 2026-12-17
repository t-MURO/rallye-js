import test from "node:test";
import assert from "node:assert/strict";
import { stages, stageChoices, stageInfo } from "./locations.js";
import { makeTerrain } from "./terrain.js";

test("wheel heights agree with the rendered triangles including chunk boundaries", () => {
  for (const [index] of stages.entries())
    for (const [variant] of stageChoices(index).entries()) {
      const { biome: stage, character } = stageInfo(index, variant);
      const { draw, ground } = makeTerrain(
        stage,
        {
          len: 320,
          character,
          x: (d) => 20 * Math.sin(d / 19),
          yaw: (d) => -Math.atan((20 / 19) * Math.cos(d / 19)),
          y: (d) => 5 * Math.sin(d / 27),
        },
        () => 0.5,
      );
      function check(a, b, c) {
        const [x, y, z] = a.map((v, i) => (v + b[i] + c[i]) / 3);
        assert.ok(Math.abs(ground(-z, x) - y) < 1e-5);
      }
      const batch = {
        quad(a, b, c, d) {
          check(a, b, c);
          check(a, c, d);
        },
      };
      draw(batch, 0, 0, 0);
      draw(batch, 80, 0, 0);
    }
});

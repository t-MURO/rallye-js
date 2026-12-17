import test from "node:test";
import assert from "node:assert/strict";
import { roadProfile } from "./road-profile.js";
import { stages, stageChoices, previewRoute } from "./locations.js";
import { routeSignature } from "./trace.js";

test("the 60 course records have distinct signatures and opposite directions share the same ground", () => {
  const keys = new Set();
  for (const [index] of stages.entries()) {
    for (const [variant] of stageChoices(index).entries()) {
      const a = previewRoute(index, variant, false),
        b = previewRoute(index, variant, true);
      const forward = roadProfile(a),
        back = roadProfile(b);
      for (const [route, profile] of [
        [a, forward],
        [b, back],
      ]) {
        const key = routeSignature({ ...route, ...profile });
        assert.ok(!keys.has(key), "duplicate " + route.id);
        keys.add(key);
      }
      // Elevation is relative to each starting line. Align the two datums
      // before comparing the two directions of the same physical road.
      for (let d = 0; d < a.len; d += 61.5) {
        for (const lane of [-4.5, -1.2, 0, 1.2, 4.5]) {
          const one = forward.ground(d, lane),
            other = back.ground(a.len - d, -lane);
          assert.ok(
            Math.abs(one - other - a.route.y(a.len)) < 0.01,
            a.id + " ground at " + d + ": " + one + " vs " + other,
          );
        }
      }
    }
  }
  assert.equal(keys.size, 60);
});

import assert from "node:assert/strict";
import test from "node:test";
import { previewRoute, stageChoices, worldStages } from "./locations.js";
import { boardSetup } from "./competition.js";
import { roadProfile } from "./road-profile.js";

test("mapped stages have separate records and leave the original stage list intact", () => {
  assert.equal(worldStages.length, 10);
  assert.equal(
    worldStages.reduce((sum, c) => sum + c.len, 0),
    63164,
  );
  for (const { index } of worldStages) {
    assert.equal(stageChoices(index).length, 3);
    for (const direction of ["f", "r"]) {
      const parsed = boardSetup(`open-${index}-3-${direction}-0-Clear-Day`);
      assert.equal(parsed.variant, 3);
      assert.equal(parsed.reverse, direction === "r");
    }
  }
  for (const invalid of [
    "open-10-3-f-0-Clear-Day",
    "open-0-4-f-0-Clear-Day",
    "open-0-03-f-0-Clear-Day",
    "open-1-3-z-0-Clear-Day",
  ])
    assert.equal(boardSetup(invalid), null);
});

test("mapped geometry follows the survey and remains reversible through hairpins", () => {
  for (const { index, len, survey } of worldStages) {
    const f = previewRoute(index, 3, false),
      r = previewRoute(index, 3, true);
    const a = f.route,
      b = r.route;
    // Rotate the local finish back into the survey's east/north frame.
    const [lat, lon] = survey.start,
      [endLat, endLon] = survey.end;
    const theta = survey.heading[0] / 10000;
    const p = a.point(len);
    const east = p.x * Math.cos(theta) + p.z * Math.sin(theta);
    const north = p.x * Math.sin(theta) - p.z * Math.cos(theta);
    const dx = (endLon - lon) * 111320 * Math.cos((lat * Math.PI) / 180);
    const dy = (endLat - lat) * 111120;
    assert.ok(Math.hypot(dx - east, dy - north) < 75, f.name);
    let lo = 0,
      hi = 0;
    for (let d = 0; d < len; d += 7) {
      lo = Math.min(lo, a.y(d));
      hi = Math.max(hi, a.y(d));
      assert.ok(Math.abs(a.y(d) - a.y(len) - b.y(len - d)) < 0.0001);
      assert.ok(Math.abs(a.grade(d)) <= 0.176);
      assert.ok(Math.abs(a.curvature(d)) < 0.071);
      for (const offset of [-4, 4]) {
        const point = a.point(d, offset);
        const q = a.project(point.x, point.z, d + 2);
        assert.ok(
          Math.abs(q.offset - offset) < 1e-5 && Math.abs(q.d - d) < 1e-5,
          f.name,
        );
      }
    }
    assert.ok(hi - lo > 45, f.name);
  }
});

test("the old Isegami tunnel and Finnish bridge stay in the same place on reverse runs", () => {
  for (const [index, fn, at] of [
    [6, "inTunnel", 2019],
    [0, "onBridge", 5174],
  ]) {
    for (const reverse of [false, true]) {
      const info = previewRoute(index, 3, reverse);
      const { features, toRace } = roadProfile(info);
      assert.ok(features[fn](toRace(reverse ? info.len - at : at)));
      assert.ok(
        !features[fn](toRace(reverse ? info.len - at - 200 : at + 200)),
      );
    }
  }
});

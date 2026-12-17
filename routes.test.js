import assert from "node:assert/strict";
import test from "node:test";
import { createRoute } from "./routes.js";
import { previewRoute, stages, stageChoices } from "./locations.js";

const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
function close(actual, expected, tolerance = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} vs ${expected}`,
  );
}

test("all routes start at the origin and use horizontal arc length through every bend", () => {
  for (const [n] of stages.entries())
    for (const [variant] of stageChoices(n).entries()) {
      const { route: r, len } = previewRoute(n, variant);
      close(r.yaw(0), 0);
      close(r.y(0), 0);
      close(r.point(0).x, 0);
      close(r.point(0).z, 0);
      close(r.point(-50).z, 50);
      close(r.point(len + 32).z, r.point(len).z - 32);
      close(r.y(len + 5), r.y(len - 5));
      for (let d = 0.05; d < len; d += 3.71) {
        const a = r.point(d - 0.05),
          b = r.point(d + 0.05);
        close(distance(a, b), 0.1, 1e-6);
        close(b.x - a.x, -0.1 * Math.sin(r.yaw(d)), 0.00001);
        close(b.z - a.z, -0.1 * Math.cos(r.yaw(d)), 0.00001);
        assert.ok(Math.abs(r.curvature(d)) < 1 / 15);
      }
    }
});

test("projection round trips both sides of the road, including stale hints and aprons", () => {
  for (const reverse of [false, true]) {
    const { route: r, len } = previewRoute(1, 0, reverse);
    for (const d of [-112, 0, 26, ...r.hairpins, len - 1, len + 42]) {
      for (const offset of [
        -r.limit(d, -1),
        -7,
        -2.25,
        0,
        3.8,
        7,
        r.limit(d, 1),
      ]) {
        const p = r.point(d, offset);
        for (const hint of [undefined, d + 3, d - 3, len / 2]) {
          const actual = r.project(p.x, p.z, hint);
          close(actual.d, d);
          close(actual.offset, offset);
        }
      }
    }
  }
});

test("paired switchbacks turn through 180 degrees with space for both lanes", () => {
  const r = createRoute({ biome: 1, len: 3820 });
  assert.equal(r.hairpins[0], 144);
  assert.equal(r.hairpins.length, 14);
  for (let i = 0; i < r.hairpins.length; i += 2) {
    const first = r.hairpins[i],
      second = r.hairpins[i + 1];
    close(Math.abs(r.yaw(first + 40) - r.yaw(first - 40)), Math.PI);
    close(r.yaw(second + 40), r.yaw(first - 40));
    // Check spacing between the entry, returning straight and exit.
    const middle = (first + second) / 2;
    const target = r.point(middle);
    for (const d of [first - 58, second + 58]) {
      const leg = r.point(d);
      assert.ok(distance(target, leg) > 30);
      const inner = target.x < leg.x ? -1 : 1;
      assert.ok(r.limit(d, inner) < 23);
    }
    for (const side of [-1, 1]) {
      const extent = r.limit(middle, side);
      assert.ok(extent > 14 && extent < 21);
      const edge = r.point(middle, side * extent);
      for (let d = first - 95; d < second + 95; d += 2)
        assert.ok(distance(edge, r.point(d)) >= extent - 0.001);
    }
  }
});

test("reverse is the same road rigidly rotated around the finish in both axes", () => {
  for (const [n] of stages.entries())
    for (const [variant] of stageChoices(n).entries()) {
      const { route: f, len } = previewRoute(n, variant, false);
      const r = previewRoute(n, variant, true).route;
      const end = f.point(len);
      close(distance(r.point(0), { x: 0, z: 0 }), 0);
      close(r.yaw(0), 0);
      close(r.y(0), 0);
      for (let d = 0; d < len; d += 3.79) {
        for (const side of [-1, 1]) {
          const a = f.point(d, side * 4.3),
            b = r.point(len - d, -side * 4.3);
          close(a.x + b.x, end.x);
          close(a.z + b.z, end.z);
          close(f.limit(d, side), r.limit(len - d, -side), 1e-4);
        }
        close(r.y(len - d), f.y(d) - f.y(len));
        close(r.yaw(len - d), f.yaw(d));
      }
    }
});

test("blind crests have two flanks and the technical routes descend without grade discontinuities", () => {
  for (const [n] of stages.entries())
    for (const [variant] of stageChoices(n).entries()) {
      const { route: r, len } = previewRoute(n, variant);
      if (variant === 1) assert.ok(r.y(len) < -30);
      assert.ok(r.crests.length > 3);
      for (const d of r.crests) {
        assert.ok(r.grade(d - 10) > 0 && r.grade(d + 10) < 0);
        assert.ok(r.y(d) > r.y(d - 8) && r.y(d) > r.y(d + 8));
      }
      for (let d = 0; d < len; d++) {
        assert.ok(Math.abs(r.grade(d)) <= 0.17);
        assert.ok(Math.abs(r.grade(d + 1) - r.grade(d)) < 0.02);
      }
    }
});

test("every country has three unique routes including a 10 to 20 kilometre endurance stage", () => {
  const shapes = new Set();
  for (const [n] of stages.entries()) {
    const choices = stageChoices(n);
    assert.equal(choices.length, 3);
    assert.ok(choices[2][1] >= 10 && choices[2][1] <= 20);
    for (const [variant] of choices.entries()) {
      const { route } = previewRoute(n, variant);
      shapes.add(
        [100, 300, 800, 1500].map((d) => route.yaw(d).toFixed(3)).join(","),
      );
    }
  }
  assert.equal(shapes.size, stages.length * 3);
});

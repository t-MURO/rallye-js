import test from "node:test";
import assert from "node:assert/strict";
import { flagStrips } from "./crowd-flags.js";
import { Scene } from "three";
import { stageFeatures, mountainRoad } from "./landmarks.js";
import { stages, stageChoices, stageInfo } from "./locations.js";
import { makeTerrain } from "./terrain.js";
import { createObstacles } from "./impacts.js";
import { createCrowd, drawScenery } from "./scenery.js";

function fixture(index, variant = 0) {
  const {
    biome: n,
    len,
    character,
    road,
    grass,
    leaf,
  } = stageInfo(index, variant);
  const features = stageFeatures(n, len, character);
  const y = (d) => 2 * Math.sin(d / 29);
  const terrain = makeTerrain(
    n,
    { x: () => 0, y, yaw: () => 0, len, features, character },
    () => 0.5,
  );
  const obstacles = createObstacles(),
    props = [];
  const solid = (...vertices) => {
    for (const [x, h, z] of vertices) assert.ok(Number.isFinite(x + h + z));
  };
  const b = {
    tri: (a, b, c) => solid(a, b, c),
    quad: (a, b, c, d) => solid(a, b, c, d),
  };
  function render(d) {
    drawScenery({
      b,
      surface: b,
      from: Math.floor(d / 80) * 80,
      n,
      len,
      rand: () => 0.42,
      ground: terrain.ground,
      features,
      obstacles,
      terrain,
      leaf,
      grass,
      road,
      character,
      props,
    });
  }
  return { features, terrain, obstacles, props, render };
}

test("all stage layouts leave room for the original hazards and narrow progressively", () => {
  for (const [i] of stages.entries()) {
    for (const [variant] of stageChoices(i).entries()) {
      const { biome, len, character } = stageInfo(i, variant);
      const f = stageFeatures(biome, len, character);
      assert.deepEqual(f.sites, stageFeatures(biome, len, character).sites);
      assert.deepEqual(
        new Set(f.sites.map((s) => s.type)),
        new Set(["bridge", "village", "crossing"]),
      );
      for (let d = 0; d < len; d++) {
        const half = f.halfWidth(d);
        assert.ok(half >= 3 && half < 4.4);
        assert.ok(Math.abs(half - f.halfWidth(d + 1)) < 0.13);
      }
      let last = 0;
      for (const site of f.sites) {
        const { start, end, center, type } = site;
        assert.ok(start >= last + 14 && end <= len - 48);
        assert.equal(f.siteAt(center), site);
        assert.equal(f.halfWidth(start - 14), f.openWidth(start - 14));
        if (type !== "crossing") assert.ok(f.halfWidth(center) < 3.5);
        for (let d = start - 12; d < end + 12; d++) {
          assert.ok(!f.inTunnel(d) && !f.inWater(d) && !f.onIce(d));
        }
        last = end;
      }
    }
  }
});

test("walls align with the narrowing, rails stay clear and bridge decks span level water", () => {
  for (let i = 0; i < stages.length; i++) {
    const { features, terrain, obstacles, render } = fixture(i);
    for (const type of ["crossing", "bridge", "village"]) {
      const { center } = features.sites.find((site) => site.type === type);
      render(center);
      const nearby = obstacles
        .near(center)
        ?.filter((s) => Math.abs(s.d - center) <= 4);
      assert.ok(nearby?.length);
      assert.ok(
        nearby.every(
          (s) =>
            Math.min(Math.abs(s.x), Math.abs(s.x + s.dx)) - s.radius >=
            features.halfWidth(center),
        ),
      );
      if (type === "crossing") {
        assert.equal(nearby.length, 2);
        assert.ok(nearby.every((s) => s.kind === "barrier"));
        continue;
      }
      for (const side of [-1, 1]) {
        assert.ok(
          nearby.some(
            (s) =>
              s.kind === "wall" &&
              Math.sign(s.x) === side &&
              Math.abs(s.x) - features.halfWidth(center) < 0.4,
          ),
        );
      }
      if (type === "bridge") {
        const deck = terrain.ground(center, 0);
        const water = terrain.ground(center, 8);
        assert.ok(deck - water > 2);
        assert.equal(terrain.ground(center, -8), water);
        assert.equal(terrain.ground(center + 3, 10), water);
      }
    }
  }
});

test("a streamed terrain chunk keeps its original texture variation when rebuilt", () => {
  const { terrain } = fixture(0);
  function tones(from) {
    const result = [];
    terrain.draw(
      {
        quad(a, b, c, d, col, light) {
          result.push(col, light);
        },
      },
      from,
      0xdead00,
      0x133700,
    );
    return result;
  }
  const first = tones(0);
  tones(640);
  assert.deepEqual(tones(0), first);
});

test("animated flags and waving arms follow streamed crowd sites and disappear when culled", () => {
  for (const [i] of stages.entries()) {
    const { props, render } = fixture(i);
    const scene = new Scene();
    const crowd = createCrowd(scene, props, (d, lane) => ({ x: lane, z: -d }));
    const [mesh] = scene.children;
    crowd.update(0, 0);
    assert.equal(mesh.visible, false);
    render(32);
    assert.deepEqual(
      new Set(props.map((p) => p.type)),
      new Set(["wave", "flag", "flash"]),
    );
    crowd.update(1, 32);
    assert.equal(mesh.visible, true);
    const { position } = mesh.geometry.attributes;
    const before = position.array.slice();
    assert.ok(mesh.geometry.drawRange.count > 0);
    assert.ok(mesh.geometry.drawRange.count <= position.count);
    assert.ok(
      props.filter((p) => p.type === "flag").every((p) => p.stage === i),
    );
    crowd.update(1.1, 32);
    assert.notDeepEqual(position.array, before);
    crowd.update(1.2, 400);
    assert.equal(mesh.visible, false);
    props.length = 0;
    crowd.update(1.3, 32);
    assert.equal(mesh.geometry.drawRange.count, 0);
  }
});

test("every country's animated flag covers the full cloth and has its own pattern", () => {
  const designs = new Set();
  for (const [i] of stages.entries()) {
    const strips = flagStrips(i);
    const colors = new Set();
    let area = 0;
    for (const [x0, x1, y0, y1, color] of strips) {
      assert.ok(x0 >= 0 && x0 < x1 && x1 <= 1 && y0 >= 0 && y0 < y1 && y1 <= 1);
      assert.ok(Number.isInteger(color) && color >= 0 && color <= 0xffffff);
      area += (x1 - x0) * (y1 - y0);
      colors.add(color);
    }
    assert.ok(colors.size >= 2);
    assert.ok(Math.abs(area - 1) < 1e-8);
    designs.add(JSON.stringify(strips));
  }
  assert.equal(designs.size, stages.length);
});

test("only the Welsh and Kenyan routes ford streams, and only the German range has tank blocks", () => {
  for (const [i, [country]] of stages.entries()) {
    const { biome, character, len } = stageInfo(i);
    const { inWater } = stageFeatures(biome, len, character);
    assert.equal(inWater(160), country === "Wales" || country === "Kenya");
  }
  const germany = stages.findIndex(([country]) => country === "Germany");
  for (const [variant, d, expected] of [
    [0, 60, false],
    [1, 60, true],
    [2, 60, false],
    [2, 1180, true],
  ]) {
    const { features, obstacles, render } = fixture(germany, variant);
    render(d);
    const nearby = obstacles.near(d)?.filter((s) => s.kind === "block") ?? [];
    assert.equal(nearby.length > 0, expected);
    for (const s of nearby)
      assert.ok(Math.abs(s.x) - s.radius > features.halfWidth(s.d));
  }
});

test("both ends of each tunnel have a visible portal and an unobstructed opening", () => {
  const point = (d, x, y) => [x, y, -d];
  for (const [i, [country]] of stages.entries()) {
    const { biome, character, len } = stageInfo(i);
    const { inTunnel } = stageFeatures(biome, len, character);
    const walls = [];
    let portals = 0;
    for (let d = 0; d < len; d += 2) {
      if (!inTunnel(d + 1)) continue;
      let marked = false;
      const b = {
        tri() {},
        quad(a, b, c, d, col, shade, light) {
          if (light === "reflector" && Math.abs(a[0]) > 5.2) marked = true;
        },
      };
      mountainRoad(
        b,
        d,
        point,
        { add: (a, b, r) => walls.push([a, b, r]) },
        inTunnel,
      );
      const end = !inTunnel(d - 1) || !inTunnel(d + 3);
      assert.equal(marked, end, country + " " + d);
      if (marked) portals++;
    }
    assert.equal(portals > 0, ["Japan", "Italy", "Monaco"].includes(country));
    assert.equal(portals % 2, 0);
    for (const [a, b, r] of walls)
      assert.ok(Math.min(Math.abs(a[0]), Math.abs(b[0])) - r > 5);
  }
});

test("the Fafe crowd lines both sides of the physical jump without blocking the road", () => {
  const index = stages.findIndex(([country]) => country === "Portugal");
  const { features, terrain, obstacles, render } = fixture(index);
  render(44);
  const near = obstacles
    .near(44)
    .filter((o) => o.kind === "barrier" && Math.abs(o.d - 44) < 2);
  assert.deepEqual(new Set(near.map((o) => Math.sign(o.x))), new Set([-1, 1]));
  for (const item of near)
    assert.ok(Math.abs(item.x) - item.radius > features.halfWidth(44) + 1);
  const curvature =
    (2 * terrain.ground(44, 0) -
      terrain.ground(39, 0) -
      terrain.ground(49, 0)) /
    25;
  assert.ok(curvature > 0.0245 && curvature < 0.04);
});

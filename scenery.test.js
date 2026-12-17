import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { stageFeatures } from "./landmarks.js";
import { stages, stageChoices, stageInfo } from "./locations.js";
import { makeTerrain } from "./terrain.js";
import { createObstacles } from "./impacts.js";
import { createCrowd, drawScenery } from "./scenery.js";

function fixture(index) {
  const { biome: n, len, character, road, grass, leaf } = stageInfo(index, 0);
  const features = stageFeatures(n, len, character);
  const y = (d) => 2 * Math.sin(d / 29);
  const terrain = makeTerrain(
    n,
    { x: () => 0, y, yaw: () => 0, len, features },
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
      let last = 0;
      for (const site of f.sites) {
        const { start, end, center, type } = site;
        assert.ok(start >= last + 14 && end <= len - 48);
        assert.equal(f.siteAt(center), site);
        assert.equal(f.halfWidth(start - 14), 4.35);
        if (type !== "crossing") assert.ok(f.halfWidth(center) < 3.5);
        for (let d = start - 12; d < end + 12; d++) {
          assert.ok(!f.inTunnel(d) && !f.inWater(d) && !f.onIce(d));
          assert.ok(Math.abs(f.halfWidth(d) - f.halfWidth(d + 1)) < 0.13);
        }
        last = end;
      }
    }
  }
});

test("walls align with the narrowing, rails stay clear and bridge decks span level water", () => {
  for (let i = 0; i < 4; i++) {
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
  const { props, render } = fixture(0);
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
  crowd.update(1.1, 32);
  assert.notDeepEqual(position.array, before);
  crowd.update(1.2, 400);
  assert.equal(mesh.visible, false);
  props.length = 0;
  crowd.update(1.3, 32);
  assert.equal(mesh.geometry.drawRange.count, 0);
});

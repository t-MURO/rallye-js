import { createRoute } from "./routes.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createObstacles, resolveImpacts } from "./impacts.js";
import { stageFeatures, spectators } from "./landmarks.js";
import { resetVehicle, stepVehicle } from "./physics.js";

test("a tree stops a direct impact, damages once and allows reversing", () => {
  const obs = createObstacles(),
    tree = [0, 0, -8];
  obs.add(tree, tree, 0.3, "tree");
  const body = {
    X: 0,
    d: 5.8,
    angle: 0,
    v: 25,
    slip: 0,
    damage: 0,
    damageEnabled: true,
    hitCooldown: 0,
  };
  const undamaged = { ...body, damageEnabled: false };
  resolveImpacts(undamaged, obs, 0.01);
  resolveImpacts(body, obs, 0.01);
  assert.equal(undamaged.damage, 0);
  assert.equal(undamaged.v, body.v);
  assert.equal(undamaged.impact, body.impact);
  assert.ok(body.v < 2 && body.damage > 0.2 && body.impact > 0);
  const damage = body.damage;
  body.d += 0.08;
  resolveImpacts(body, obs, 0.01);
  assert.equal(body.damage, damage);
  assert.equal(body.impact, 0);
  body.v = -5;
  resolveImpacts(body, obs, 0.01);
  assert.equal(body.v, -5);
});
test("a glancing barrier at a spatial bin boundary scrubs speed without taking steering control", () => {
  const obs = createObstacles();
  obs.add([3, 0, -6], [3, 0, -11], 0.06, "barrier");
  const body = {
    X: 2,
    d: 7.6,
    angle: -0.32,
    v: 25,
    slip: 0,
    damage: 0,
    damageEnabled: true,
    hitCooldown: 0,
  };
  resolveImpacts(body, obs, 0.01);
  assert.ok(body.X < 2 && body.v > 18 && body.v < 25 && body.damage > 0);
  assert.equal(body.angle, -0.32);
});
function drive(keys, damage = 0, stage = 0, d = 0) {
  const car = {
    scale: { x: 1, y: 1, z: 1 },
    userData: {
      powerToWeight: 0.25,
      wheels: [-1, 1].flatMap((x) =>
        [-1.2, 1.2].map((z) => ({
          position: { x, y: 0.34, z },
          userData: {},
          rotation: {},
        })),
      ),
    },
  };
  const course = {
    x: () => 0,
    yaw: () => 0,
    ground: () => 0,
    grip: 1,
    ...stageFeatures(stage, 400),
  };
  const body = {};
  resetVehicle(body, course, car, 0, d);
  body.damage = damage;
  body.v = 10;
  for (let i = 0; i < 32; i++) stepVehicle(body, course, car, 0, keys, 0.01);
  return body;
}
test("analog inputs scale, damage affects acceleration and turn-in, ice and fords reduce grip", () => {
  const keys = { axis: 0.7, throttle: 1 },
    normal = drive(keys);
  // Hold speed and pedal input equal for turn-in. Under full power a
  // healthy car spends more of its front tire grip on acceleration.
  const turn = { axis: keys.axis };
  assert.ok(drive(turn).angle > drive(turn, 0.8).angle);
  assert.ok(normal.v > drive(keys, 0.8).v);
  assert.ok(drive({ ...keys, throttle: 0.3 }).v < normal.v);
  assert.ok(drive({ ...keys, axis: 0.2 }).angle < normal.angle);
  assert.ok(drive({ brake: 0.6 }).v > drive({ brake: 1 }).v);
  assert.ok(drive(keys, 0, 2, 95).angle < normal.angle);
  assert.ok(drive(keys, 0, 3, 160).v < normal.v);
});
test("crowds and sponsor signs stay behind barriers and within their site", () => {
  const batch = {
    quad(a, b, c, d, col) {
      for (const [x, y, z] of [a, b, c, d])
        assert.ok(x > 5 && x < 10 && y < 2.1 && z <= -28 && z >= -40);
      assert.ok(Number.isInteger(col));
    },
  };
  for (let d = 28; d < 40; d += 2)
    spectators(batch, d, 1, (d, u, h) => [u, h, -d], 0, createObstacles());
});

test("road-space barriers stop a head-on impact around a 180 degree hairpin", () => {
  for (const reverse of [false, true]) {
    const route = createRoute({ len: 540, biome: 1, reverse });
    for (const d of [route.hairpins[0], route.hairpins[0] + 54]) {
      const obs = createObstacles();
      const p = [0, 0, -(d + 2.2)];
      obs.add(p, p, 0.3, "tree");
      const body = {
        X: 0,
        d,
        angle: route.yaw(d),
        v: 25,
        slip: 0,
        damage: 0,
        damageEnabled: true,
        hitCooldown: 0,
      };
      resolveImpacts(body, obs, 0.01, route);
      assert.ok(body.v < 2 && body.damage > 0.2 && body.d < d);
      assert.equal(body.angle, route.yaw(d));
      body.v = -4;
      resolveImpacts(body, obs, 0.01, route);
      assert.equal(body.v, -4);
    }
  }
});

test("a glancing scrape follows the world-space rail through the apex", () => {
  const route = createRoute({ len: 540, biome: 1 });
  const d = route.hairpins[0],
    obs = createObstacles();
  obs.add([3, 0, -(d - 1)], [3, 0, -(d + 1)], 0.06, "barrier");
  const heading = route.yaw(d) - 0.3;
  const body = {
    X: 2,
    d,
    angle: heading,
    v: 25,
    slip: 0,
    damage: 0,
    damageEnabled: true,
    hitCooldown: 0,
  };
  resolveImpacts(body, obs, 0.01, route);
  assert.ok(body.X < 2 && body.v > 18 && body.v < 25 && body.damage > 0);
  assert.equal(body.angle, heading);
});

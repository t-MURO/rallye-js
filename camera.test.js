import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "three";
import { createRaceCamera } from "./camera.js";

function fixture() {
  const camera = new PerspectiveCamera();
  const rig = createRaceCamera(camera);
  const course = { ground: () => 0, y: () => 0 };
  return (angle, slip = 0, v = 20) => {
    rig.update(
      0,
      { X: 0, d: 0, v, angle, slip, pitch: 0, height: 0 },
      { userData: {} },
      course,
      0.05,
    );
    return camera.position.clone();
  };
}

test("chase camera takes the short path across a wrapped heading", () => {
  const update = fixture();
  const before = update(Math.PI - 0.01);
  const after = update(-Math.PI + 0.01);
  assert.ok(after.z < -6.8);
  assert.ok(after.distanceTo(before) < 0.1);
});

test("lateral camera offset stays continuous through a sideways spin", () => {
  const update = fixture();
  const a = update(1.57, -1.57, 18);
  const b = update(1.571, 1.57, -18);
  assert.ok(a.distanceTo(b) < 0.01);
});

test("camera follows world position while progress increases on a returning straight", () => {
  const rigCamera = new PerspectiveCamera();
  const rig = createRaceCamera(rigCamera);
  const course = {
    y: () => 0,
    ground: () => 0,
    route: {
      point: (d, lane) => ({ x: 48 - lane, z: d - 200 }),
      yaw: () => Math.PI,
      project: (x, z) => ({ offset: 48 - x, d: z + 200 }),
    },
  };
  rig.update(
    0,
    { X: 2, d: 250, v: 20, angle: Math.PI, slip: 0, pitch: 0, height: 0 },
    { userData: {} },
    course,
    0.05,
  );
  assert.ok(Math.abs(rigCamera.position.x - 46) < 0.01);
  assert.ok(Math.abs(rigCamera.position.z - 43.15) < 0.01);
});

test("seat offsets move with the vehicle without drifting or changing the authored eye", async () => {
  const { Group, Vector3 } = await import("three");
  const camera = new PerspectiveCamera();
  const rig = createRaceCamera(camera);
  const car = new Group();
  const eye = new Vector3(-0.4, 1.2, 0.3);
  car.userData.driver = { eye };
  car.rotation.y = Math.PI / 2;
  car.updateMatrixWorld(true);
  for (let i = 0; i < 30; i++)
    rig.update(1, { seatHeight: 4, seatReach: 8 }, car, {}, 0.01, 74);
  assert.ok(camera.position.distanceTo(new Vector3(0.22, 1.24, 0.4)) < 1e-6);
  assert.deepEqual(eye.toArray(), [-0.4, 1.2, 0.3]);
  assert.equal(camera.fov, 74);
});

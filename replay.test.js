import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createReplay } from "./replay.js";

function setup(t) {
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => store.get(key),
      setItem: (key, v) => store.set(key, v),
      removeItem: (key) => store.delete(key),
    },
  };
  t.after(() => delete globalThis.window);
  const scene = new T.Scene(),
    car = new T.Group();
  scene.add(car);
  car.add(new T.Mesh(new T.BoxGeometry(2, 1, 4), new T.MeshBasicMaterial()));
  car.userData.wheels = Array.from({ length: 4 }, () => new T.Group());
  const course = {
    scene,
    len: 500,
    x: () => 0,
    y: () => 0,
    ground: () => 0,
    yaw: () => 0,
    dome: new T.Group(),
    mountains: new T.Group(),
    sun: new T.DirectionalLight(),
  };
  function start(key = "stage-car") {
    return createReplay(course, car, key);
  }
  function record(replay) {
    for (let i = 0; i <= 2000; i++) {
      const time = i / 100;
      replay.record(time, {
        X: 0,
        d: 25 * time,
        height: 0.2,
        pitch: 0,
        angle: 0,
        roll: 0.04,
        v: 25,
        steer: 0.3,
        slip: 0.01,
      });
    }
  }
  return { store, scene, car, course, record, start };
}

test("only personal bests persist, interpolate at race time and fade when overlapping", (t) => {
  const { store, scene, car, record, start } = setup(t);
  const run = start();
  record(run);
  run.finish(false);
  assert.equal(store.size, 0);
  run.finish(true);
  assert.equal(store.size, 1);
  run.dispose();
  const other = start("other-car");
  other.ghost(4, true);
  assert.equal(scene.children.length, 1);
  const next = start();
  next.ghost(1.25, true);
  const ghost = scene.children[1];
  assert.equal(ghost.visible, true);
  assert.ok(Math.abs(ghost.position.z + 31.25) < 0.08);
  assert.equal(ghost.children[0].geometry, car.children[0].geometry);
  next.ghost(2, false);
  assert.equal(ghost.visible, false);
  next.ghost(0, true);
  assert.equal(ghost.visible, false);
  next.ghost(21, true);
  assert.equal(ghost.visible, false);
  next.dispose();
  assert.deepEqual(scene.children, [car]);
});

test("incompatible road profiles invalidate ghost traces", (t) => {
  const { course, store, record, start, scene } = setup(t);
  const run = start();
  record(run);
  run.finish(true);
  run.dispose();
  course.ground = () => 0.32;
  const next = start();
  next.ghost(1, true);
  assert.equal(store.size, 0);
  assert.equal(scene.children.length, 1);
});

test("replay includes finish confetti and restores car and camera on skip, completion and disposal", (t) => {
  const { record, start, scene, car } = setup(t);
  const camera = new T.PerspectiveCamera(60);
  car.visible = false;
  car.position.set(1, 2, -500);
  camera.position.set(10, 12, 15);
  car.userData.wheels[0].position.y = 0.3;
  const run = start();
  record(run);
  run.finish(true);
  for (const action of ["skip", "end", "dispose"]) {
    assert.equal(run.play(0, camera), true);
    assert.equal(car.visible, true);
    assert.equal(run.play(9.8, camera), true);
    assert.ok(car.position.z < -490);
    assert.ok(camera.position.toArray().every(Number.isFinite));
    assert.ok(scene.children.some((p) => p.isInstancedMesh && p.visible));
    if (action === "end") assert.equal(run.play(10, camera), false);
    if (action === "skip") run.restore();
    if (action === "dispose") run.dispose();
    assert.equal(car.visible, false);
    assert.deepEqual(car.position.toArray(), [1, 2, -500]);
    assert.deepEqual(camera.position.toArray(), [10, 12, 15]);
    assert.equal(car.userData.wheels[0].position.y, 0.3);
    assert.equal(camera.fov, 60);
    assert.equal(
      scene.children.some((p) => p.isInstancedMesh && p.visible),
      false,
    );
  }
  assert.deepEqual(scene.children, [car]);
});

test("blocked storage cannot prevent a replay", (t) => {
  const { record, start } = setup(t);
  Object.defineProperty(globalThis.window, "localStorage", {
    get() {
      throw new Error("denied");
    },
  });
  const run = start();
  record(run);
  run.finish(true);
  assert.equal(run.play(5, new T.PerspectiveCamera()), true);
  run.dispose();
});

test("saved ghosts retain heading after many full spins and cross the yaw seam smoothly", (t) => {
  const { start, scene } = setup(t);
  const run = start();
  for (let i = 0; i < 3; i++) {
    run.record(i * 0.05, {
      X: 0,
      d: 30 + i,
      height: 0,
      angle: Math.PI * 21 + (i - 1) * 0.1,
      pitch: 0,
      roll: 0,
      v: 20,
      steer: 0,
      slip: 0,
    });
  }
  run.finish(true);
  run.dispose();
  const next = start();
  next.ghost(0.05, true);
  const ghost = scene.children[1];
  assert.ok(Math.cos(ghost.rotation.y) < -0.99999);
  next.ghost(0.1, true);
  assert.ok(Math.abs(Math.sin(ghost.rotation.y) + Math.sin(0.1)) < 0.001);
  next.dispose();
});

test("endurance ghosts retain height and lane past 16 km and project onto the active route", (t) => {
  const { course, scene, start } = setup(t);
  course.len = 16400;
  course.route = {
    point: (d, lane) => ({ x: d - 16300, z: lane + 6 }),
    yaw: () => -Math.PI / 2,
  };
  const run = start();
  for (let i = 0; i < 3; i++)
    run.record(i * 0.05, {
      X: 1.75,
      d: 16391 + i,
      height: -407.6,
      angle: -Math.PI / 2,
      pitch: 0,
      roll: 0,
      v: 20,
      steer: 0,
      slip: 0,
    });
  run.finish(true);
  run.dispose();
  const next = start();
  next.ghost(0.05, true);
  const ghost = scene.children[1];
  assert.ok(Math.abs(ghost.position.x - 92) < 0.01);
  assert.ok(Math.abs(ghost.position.z - 7.75) < 0.01);
  assert.ok(Math.abs(ghost.position.y + 407.588) < 0.001);
  next.dispose();
});

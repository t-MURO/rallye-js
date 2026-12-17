import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createMirrors } from "./mirrors.js";
import { createPanel, readInstruments } from "./instruments.js";
import { quattroDriver } from "./quattro.js";
import { drivetrains } from "./drivetrain.js";

test("the three mirrors share a horizontally flipped view of the road behind the car", (t) => {
  let time = 100;
  t.mock.method(performance, "now", () => time);
  const car = new T.Group();
  const scene = new T.Scene();
  scene.add(car);
  car.position.set(30, 4, -72);
  car.rotation.y = 1.3;
  car.updateMatrixWorld(true);
  const mirrors = createMirrors(car, car, 0);
  const panes = ["Left mirror", "Rear view", "Right mirror"].map((name) =>
    car.getObjectByName(name),
  );
  const map = panes[0].material.map;
  const centers = panes.map((pane) => {
    assert.equal(pane.material.map, map);
    const uv = pane.geometry.attributes.uv;
    assert.ok(uv.getX(0) > uv.getX(1));
    return (uv.getX(0) + uv.getX(1)) / 2;
  });
  assert.ok(centers[0] > centers[1] && centers[1] > centers[2]);
  const original = {};
  let target = original,
    renders = 0;
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => target,
    setRenderTarget: (value) => (target = value),
    render(world, camera) {
      renders++;
      assert.equal(camera.isPerspectiveCamera, true);
      assert.equal(target.texture, map);
      assert.equal(world, scene);
      assert.equal(car.visible, false);
      assert.equal(this.shadowMap.autoUpdate, false);
      const rear = new T.Vector3(0, 0, 1).applyQuaternion(car.quaternion);
      assert.ok(camera.getWorldDirection(new T.Vector3()).dot(rear) > 0.98);
    },
  };
  mirrors.render(renderer, scene);
  assert.equal(renders, 0);
  mirrors.show(true);
  mirrors.render(renderer, scene);
  mirrors.render(renderer, scene);
  assert.equal(renders, 1, "limit mirror cost to one pass per refresh");
  assert.equal(target, original);
  assert.ok(car.visible && renderer.shadowMap.autoUpdate);
  time += 60;
  mirrors.render(renderer, scene);
  assert.equal(renders, 2);
  time += 60;
  renderer.render = () => {
    throw new Error("interrupted");
  };
  car.visible = false;
  assert.throws(() => mirrors.render(renderer, scene), /interrupted/);
  assert.equal(target, original);
  assert.ok(!car.visible && renderer.shadowMap.autoUpdate);
});

test("shift lights and warning priorities follow the selected gearbox and damage", () => {
  for (const spec of drivetrains) {
    const read = (gear, body = {}, rpm = spec.shiftPoint) =>
      readInstruments(spec, rpm, gear, 0.86, body);
    assert.equal(read(1, {}, spec.idle).shift, 0);
    assert.equal(read(1).shift, 5);
    assert.equal(read(1, { shiftTimer: 0.07 }).shift, 0);
    assert.equal(read(-1).shift, 0);
    assert.equal(read(spec.gears.length).shift, 0);
    assert.equal(read(1).warning, "");
    assert.equal(read(1, { pressure: 0.81 }).warning, "BRAKE");
    assert.equal(read(1, { limiter: true }).warning, "RPM");
    const damaged = read(1, { damage: 0.86, pressure: 0.81 });
    assert.equal(damaged.warning, "OIL PRESS");
    assert.ok(damaged.oil < read(1).oil && damaged.water > read(1).water);
  }
});

test("returning to daylight restores cabin reflections and physical warning lamps switch independently", () => {
  const shell = new T.Group();
  const paint = new T.MeshStandardMaterial({
    name: "Tachometer printing",
    envMap: new T.Texture(),
    envMapIntensity: 0.32,
  });
  shell.add(new T.Mesh(new T.PlaneGeometry(), paint));
  const panel = createPanel(shell, 1);
  const lights = shell.getObjectByName("Instrument tell-tales");
  const bright = (i) =>
    lights.instanceColor.getX(i) > 0.45 || lights.instanceColor.getY(i) > 0.45;
  const read = (body) => readInstruments(drivetrains[1], 3000, 2, 0.1, body);
  panel(read({ night: 0 }), true);
  const unlit = paint.emissiveIntensity;
  assert.equal(bright(0), false);
  assert.equal(bright(5), false);
  panel(read({ night: 1, lights: true }), true);
  assert.ok(paint.envMapIntensity < 0.1 && paint.emissiveIntensity > unlit);
  assert.ok(!bright(0) && bright(5));
  panel(read({ night: 0.5, pressure: 1 }), true);
  assert.ok(bright(0) && !bright(5));
  panel(read({ night: 0 }), false);
  assert.equal(paint.envMapIntensity, 0.32);
  assert.equal(lights.visible, false);
});

test("the original S1 VDO hands rotate in place and the boost dial reads its engraved scale", async () => {
  const source = await readFile(
    new URL("./models/quattro.glb", import.meta.url),
  );
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(
      source.byteOffset,
      source.byteOffset + source.byteLength,
    ),
    "",
  );
  const car = new T.Group();
  car.add(scene);
  const driver = quattroDriver(car, scene);
  const degrees = T.MathUtils.radToDeg;
  for (const boost of [0, 0.5, 1, 0]) {
    driver.update(true, 0, 100 / 3.6, 5000, 3, boost, { throttle: 1 });
    const rev = scene.getObjectByName("RevNeedle");
    const speed = scene.getObjectByName("SpeedNeedle");
    assert.ok(Math.abs(degrees(rev.rotation.z) + 134) < 0.01);
    assert.equal(rev.rotation.z, speed.rotation.z);
    let x = 0,
      y = 0;
    scene.traverse((part) => {
      if (part.material?.name !== "Needle paint") return;
      const p = part.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i) + 0.257,
          dy = p.getY(i) - 0.809;
        if (Math.hypot(dx, dy) > 0.031) continue;
        x += dx;
        y += dy;
      }
    });
    const angle = degrees(Math.atan2(y, x));
    assert.ok(Math.abs(angle - (224 - (268 * (1 + 2 * boost)) / 3)) < 0.1);
  }
});

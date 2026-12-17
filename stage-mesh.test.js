import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { batch } from "./stage-mesh.js";
import { createAtmosphere } from "./atmosphere.js";

test("the scenery batch grows without shifting positions, colours or lighting tags", () => {
  const scene = new T.Scene();
  const b = batch(scene);
  for (let i = 0; i < 2000; i++) {
    b.tri([i, 0, 0], [i, 1, 1], [i, 2, 0], 0xffffff, 0.25);
    b.quad(
      [i, 0, -1],
      [i, 1, -1],
      [i, 1, -2],
      [i, 0, -2],
      0xff0000,
      0.5,
      i % 2 ? "reflector" : "lamp",
    );
  }
  const { geometry } = b.finish(new T.MeshBasicMaterial());
  const { position, color, rallyLight } = geometry.attributes;
  assert.equal(geometry.index.count, 18000);
  assert.equal(position.count, 14000);
  for (const i of [0, 1, 584, 585, 1170, 1999]) {
    const j = i * 7;
    assert.equal(position.getX(j), i);
    assert.equal(position.getZ(j + 6), -2);
    assert.equal(color.getY(j), 0.25);
    assert.equal(color.getY(j + 6), 0);
    assert.equal(color.getX(j + 6), 0.5);
    assert.equal(rallyLight.getX(j), 0);
    assert.equal(rallyLight.getX(j + 6), i % 2 ? 1 : -1);
  }
});

test("road masks follow the changing edge and clipping samples the actual bank", () => {
  const scene = new T.Scene();
  const b = batch(
    scene,
    (d, lane = 0) => ({ x: lane, z: -d }),
    () => 10,
    {
      halfWidth: (d) => 4 - d,
      ground: (d, lane) => d + lane,
    },
  );
  b.quad([3.5, 0, 0], [19, 4, 0], [19, 5, -1], [3.5, 1, -1], 0xdddddd);
  const { geometry } = b.finish(new T.MeshLambertMaterial());
  const { position, roadMask, normal } = geometry.attributes;
  assert.deepEqual([...roadMask.array], [1, 0, 0, 0]);
  assert.equal(position.getX(2), 10);
  assert.equal(position.getY(2), 11);
  assert.ok([...normal.array].every(Number.isFinite));
});

test("reflectors use the car's current beam and turn off with the headlights", () => {
  const course = {
    dome: { material: { uniforms: { low: { value: new T.Color() } } } },
    signMaterial: new T.MeshBasicMaterial(),
  };
  const lamp = new T.SpotLight();
  lamp.position.set(1, 2, 3);
  lamp.target.position.set(4, 6, 3);
  const mat = new T.MeshBasicMaterial();
  const atmosphere = createAtmosphere(course, [], [mat], lamp);
  const car = new T.Object3D();
  const tick = () =>
    atmosphere.update(1, { rain: 0, cloud: 0, fog: 0.007 }, car, false);
  tick();
  for (const material of [mat, course.signMaterial]) {
    const shader = {
      uniforms: {},
      vertexShader: T.ShaderLib.basic.vertexShader,
      fragmentShader: T.ShaderLib.basic.fragmentShader,
    };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.rallyLamp.value, lamp.position);
    assert.ok(
      shader.uniforms.rallyAxis.value.distanceTo(new T.Vector3(0.6, 0.8, 0)) <
        1e-6,
    );
    assert.ok(shader.uniforms.rallyLampOn.value > 0);
  }
  lamp.intensity = 0;
  tick();
  assert.equal(atmosphere.uniforms.rallyLampOn.value, 0);
  atmosphere.dispose();
});

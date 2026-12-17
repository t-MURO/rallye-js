import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Group, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createHands } from "./hands.js";
import { handAnchors } from "./cockpit-controls.js";

function triangles(root) {
  let total = 0;
  root.traverse((node) => {
    if (node.isMesh)
      total +=
        (node.geometry.index?.count ??
          node.geometry.attributes.position.count) / 3;
  });
  return total;
}

function gripPoint(config, control) {
  return new Vector3()
    .fromArray(config.grip)
    .sub(control.position)
    .applyQuaternion(control.quaternion)
    .add(control.position);
}

// Check the authored meshes themselves. A changed export, selection box or
// material must not leave the original lever in place behind the animated one.
for (const [index, [name, selectorFaces, brakeFaces]] of [
  ["impreza-rally", 956, 88],
  ["quattro", 1380, 88],
  ["evo-rally", 324, 88],
  ["wrx-rally", 1640, 176],
].entries()) {
  test(
    name + " grips both locks, shifts, pulls the brake and hides the driver",
    async () => {
      const source = await readFile(
        new URL("./models/" + name + ".glb", import.meta.url),
      );
      const loader = new GLTFLoader().register(() => ({
        name: "TestWithoutImages",
        loadTexture: async () => new Texture(),
      }));
      const { scene } = await loader.parseAsync(
        source.buffer.slice(
          source.byteOffset,
          source.byteOffset + source.byteLength,
        ),
        "",
      );
      const car = new Group();
      car.add(scene);
      const total = triangles(scene);
      const config = handAnchors[index];
      const rig = createHands(car, scene, index);
      const wheel = scene.getObjectByName("Steering");
      const selector = scene.getObjectByName("Moving selector");
      const brake = scene.getObjectByName("Moving handbrake");
      const hands = car.getObjectByName("Driver gloves");
      const left = hands.getObjectByName("Left glove");
      const right = hands.getObjectByName("Right glove");
      assert.equal(triangles(scene), total);
      assert.equal(triangles(selector), selectorFaces);
      assert.equal(triangles(brake), brakeFaces);
      assert.equal(hands.visible, false);

      const axis = new Vector3(0, config.rake, 1).normalize();
      const body = { gear: 1, pressure: 0 };
      const advance = (frames) => {
        for (let f = 0; f < frames; f++) rig.update(true, body, 1 / 60);
      };
      for (const angle of [1.95, -1.95, 0]) {
        wheel.quaternion.setFromAxisAngle(axis, angle);
        advance(1);
        assert.ok(hands.visible);
        for (const grip of [left, right]) {
          const radial = grip.position.clone().sub(wheel.position);
          assert.ok(Math.abs(radial.length() - config.radius) < 1e-6);
          assert.ok(Math.abs(radial.dot(axis)) < 1e-6);
        }
      }
      const rest = right.position.clone();
      const paddle = config.shifter.pattern === "paddle";
      body.gear = 2;
      advance(4);
      if (!paddle) assert.ok(right.morphTargetInfluences[0] > 0.75);
      advance(paddle ? 3 : 8);
      if (paddle) {
        assert.ok(right.morphTargetInfluences[1] > 0.95);
        assert.ok(right.position.distanceTo(rest) < 0.01);
        assert.ok(selector.rotation.y < -0.05);
      } else {
        assert.ok(
          right.position.distanceTo(gripPoint(config.shifter, selector)) < 1e-6,
        );
      }
      advance(18);
      assert.ok(right.position.distanceTo(rest) < 1e-6);
      if (config.shifter.pattern === "gate")
        assert.ok(selector.rotation.x > 0.08);
      else
        assert.ok(selector.quaternion.angleTo(new Group().quaternion) < 1e-6);
      body.pressure = 1;
      advance(12);
      assert.ok(Math.abs(brake.rotation.x - config.brake.pull) < 1e-6);
      assert.ok(
        right.position.distanceTo(gripPoint(config.brake, brake)) < 1e-6,
      );
      body.pressure = 0;
      advance(15);
      assert.ok(right.position.distanceTo(rest) < 1e-6);
      rig.update(true, body, 0, false);
      assert.ok(!hands.visible);
      rig.update(false, body, 0, true);
      assert.ok(!hands.visible);
    },
  );
}

test("authored lever pivots move without splitting or duplicating the meshes", () => {
  const car = new Group(),
    scene = new Group();
  car.add(scene);
  for (const name of ["Steering", "Selector", "Handbrake"]) {
    const control = new Group();
    control.name = name;
    control.position.set(-0.04, 0.42, -0.19);
    scene.add(control);
  }
  const brake = scene.getObjectByName("Handbrake");
  const config = {
    ...handAnchors[0],
    shifter: { part: "Selector", pattern: "gate", grip: [-0.02, 0.71, -0.18] },
    brake: { part: "Handbrake", pull: 0.22, grip: [-0.04, 0.66, -0.16] },
  };
  const hands = createHands(car, scene, 4, config);
  for (let i = 0; i < 15; i++)
    hands.update(true, { gear: 1, pressure: 1 }, 1 / 60);
  assert.equal(scene.children.length, 3);
  assert.equal(scene.getObjectByName("Moving handbrake"), brake);
  assert.equal(brake.rotation.x, 0.22);
  assert.ok(
    car
      .getObjectByName("Right glove")
      .position.distanceTo(gripPoint(config.brake, brake)) < 1e-6,
  );
});

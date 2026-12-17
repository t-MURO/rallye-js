import { Texture } from "three";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { measureBody } from "./footprint.js";
import { historic } from "./historic.js";
import { createObstacles, resolveImpacts } from "./impacts.js";
import { drivetrains } from "./drivetrain.js";

test("the playable chassis, wheel contacts and drivetrain fit the Blender exports", async () => {
  const models = [
    "impreza-rally",
    "quattro",
    "evo-rally",
    "wrx-rally",
    ...historic.map((c) => "historic/" + c.slug),
  ];
  const loader = new GLTFLoader().register(() => ({
    name: "GeometryOnly",
    loadTexture: async () => new Texture(),
  }));
  const lengths = [];
  for (const [i, name] of models.entries()) {
    const data = await readFile(
      new URL("./models/" + name + ".glb", import.meta.url),
    );
    const { scene } = await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
      "",
    );
    const shape = measureBody(scene);
    const length = shape.front + shape.rear;
    lengths.push(length);
    assert.ok(length > 3.5 && length < 4.8, name + " length " + length);
    assert.ok(
      shape.radius > 0.77 && shape.radius < 1.01,
      name + " width " + shape.radius,
    );
    for (const id of ["FL", "FR", "RL", "RR"]) {
      const wheel = scene.getObjectByName("Tire" + id);
      assert.ok(Math.abs(wheel.position.x) < shape.radius);
      assert.ok(
        Math.abs(wheel.position.y - drivetrains[i].radius) < 0.025,
        name + " wheel radius",
      );
    }
    const obs = createObstacles(),
      tree = [0, 0, -12];
    obs.add(tree, tree, 0.12, "tree");
    const b = {
      X: 0,
      d: 12 - shape.front - 0.18,
      v: 12,
      angle: 0,
      slip: 0,
      hitCooldown: 0,
      footprint: shape,
    };
    resolveImpacts(b, obs, 0.01);
    assert.equal(b.impact, 0);
    b.d += 0.12;
    resolveImpacts(b, obs, 0.01);
    assert.ok(b.impact > 0);
  }
  assert.ok(
    lengths[4] < lengths[2] - 0.3,
    "short Stratos should clear a tighter gap than the Evo",
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Box3, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { historic } from "./historic.js";

// The game rotates each tire about its own local X axis and steers the
// front pair independently. Even a small piece of bodywork in one of those
// four collections would rotate with the tire.
test("historic bodywork, light clusters and editable assemblies stay separate from the wheels", async () => {
  for (const { slug, powertrain } of historic) {
    const data = await readFile(
      new URL("./models/historic/" + slug + ".glb", import.meta.url),
    );
    const { scene } = await new GLTFLoader().parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      "",
    );
    scene.updateMatrixWorld(true);
    const wheels = [];
    const materials = new Set();
    scene.traverse((part) => {
      assert.ok(
        !part.isCamera && !part.isLight,
        slug + " studio objects must stay in the native scene",
      );
      if (part.isMesh) materials.add(part.material.name);
    });
    for (const name of [
      "Glazing",
      "Lamp reflector",
      "BrakeLens",
      "Competition enamel",
      "Racing rubber",
    ])
      assert.ok(materials.has(name), slug + " " + name);
    assert.ok(
      scene.getObjectByName("Glass_decals"),
      slug + " exterior visor and static wipers",
    );
    const pod = scene.getObjectByName("LightPod");
    if (slug === "stratos") {
      assert.equal(pod, undefined, "Stratos carries a permanent lamp bank");
    } else {
      assert.ok(pod, slug + " removable lamps");
      const bounds = new Box3().setFromObject(pod, true);
      assert.ok(
        bounds.min.x < -0.3 &&
          bounds.max.x > 0.3 &&
          bounds.max.z < -1.35 &&
          bounds.max.y < 1,
        slug + " lamp pod sits ahead of the driver, below eye level",
      );
      let hasBulbs = false;
      pod.traverse((part) => {
        if (part.material?.name === "Lamp reflector") hasBulbs = true;
      });
      assert.ok(hasBulbs, slug + " auxiliary lamps respond to headlights");
    }
    for (const corner of ["FL", "FR", "RL", "RR"]) {
      const wheel = scene.getObjectByName("Tire" + corner);
      const p = wheel.position;
      const bounds = new Box3().setFromObject(wheel, true);
      const center = bounds.getCenter(new Vector3());
      const size = bounds.getSize(new Vector3());
      const r = powertrain.radius;
      assert.ok(
        Math.abs(center.x - p.x) < 0.009 &&
          Math.hypot(center.y - p.y, center.z - p.z) < 0.006,
        slug + " " + corner + " pivot",
      );
      assert.ok(
        Math.abs(bounds.min.y) < 0.005,
        slug + " tire should touch ground",
      );
      assert.ok(
        Math.abs(size.y - 2 * r) < 0.008 && Math.abs(size.z - 2 * r) < 0.008,
        slug + " round tire",
      );
      assert.ok(size.x > 0.18 && size.x < 0.34, slug + " tread width");
      assert.equal(
        Math.sign(p.x),
        corner[1] === "L" ? -1 : 1,
        slug + " track sign",
      );
      assert.equal(
        Math.sign(p.z),
        corner[0] === "F" ? -1 : 1,
        slug + " axle sign",
      );
      wheels.push(p);
    }
    const [fl, fr, rl, rr] = wheels;
    assert.ok(
      Math.abs(fl.x + fr.x) + Math.abs(rl.x + rr.x) < 0.001,
      slug + " track symmetry",
    );
    assert.ok(
      Math.abs(fl.z - fr.z) + Math.abs(rl.z - rr.z) < 0.001,
      slug + " square axles",
    );
    assert.ok(
      rl.z - fl.z > 2.1 && rl.z - fl.z < 2.7,
      slug + " rally wheelbase",
    );
    // All rear lamps must respond to the same material reference. A second
    // BrakeLens material would only receive the brake signal on one side.
    const lamps = new Box3(),
      brakeMaterials = new Set();
    scene.traverse((part) => {
      if (part.material?.name === "BrakeLens") {
        lamps.expandByObject(part, true);
        brakeMaterials.add(part.material);
      }
    });
    assert.equal(brakeMaterials.size, 1, slug + " shared brake lights");
    assert.ok(
      lamps.min.x < -0.5 && lamps.max.x > 0.5 && lamps.min.z > fl.z + 1.9,
      slug + " both tail lamps",
    );
  }
});

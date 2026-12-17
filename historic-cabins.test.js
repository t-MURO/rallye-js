import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { historic } from "./historic.js";
import { dialScale } from "./historic-gauges.js";
import { drivetrains } from "./drivetrain.js";

async function loadFitting(slug) {
  const base = new URL("./models/historic/" + slug, import.meta.url);
  const bytes = await readFile(new URL(base.href + ".glb"));
  const layout = JSON.parse(
    await readFile(new URL(base.href + ".json"), "utf8"),
  );
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  );
  const { scene } = await new GLTFLoader().parseAsync(buffer, "");
  return { scene, layout };
}

test("historic models match their grip positions, gear selectors and instrument scales", async () => {
  for (const [k, { slug }] of historic.entries()) {
    const index = k + 4;
    const spec = drivetrains[index];
    const { scene, layout } = await loadFitting(slug);
    const { handConfig, lamps, dials, screen, eye } = layout;
    const wheel = scene.getObjectByName("Steering");
    assert.ok(wheel && Math.abs(eye[0] - wheel.position.x) < 0.001, slug);
    assert.ok(eye[1] > wheel.position.y + handConfig.radius, slug);
    for (const control of [handConfig.shifter, handConfig.brake]) {
      const part = scene.getObjectByName(control.part);
      assert.ok(part, slug + " " + control.part);
      const pivot = new Vector3(...control.pivot);
      assert.ok(part.position.distanceTo(pivot) < 1e-5, slug + " pivot");
      const grip = new Vector3(...control.grip);
      assert.ok(grip.distanceTo(pivot) > 0.1, slug + " lever travel");
      assert.ok(
        grip.distanceTo(wheel.position) < 0.6,
        slug + " grip too far from the wheel",
      );
    }
    const rpm = dials.find(([key]) => key === "rpm");
    assert.notEqual(!!rpm, !!screen, slug + " requires a tachometer or an LCD");
    for (const [key] of dials) {
      const [min, max] = dialScale(key, spec, index);
      assert.ok(min < max, slug + " " + key);
      if (key === "rpm")
        assert.ok(max > spec.redline, slug + " tacho must cover the limiter");
      if (key === "boost") assert.notEqual(spec.induction, "natural");
    }
    const signals = new Set(lamps.map(([key]) => key));
    for (const signal of ["shift5", "lights", "brake", "oilWarning", "hot"])
      assert.ok(signals.has(signal), slug + " " + signal);
    // Flat gauge faces must leave room for their raised metal bezels.
    const faces = [...dials, ...lamps];
    for (const [i, [key, x, y, z, r]] of faces.entries())
      for (const [other, u, v, w, q] of faces.slice(i + 1))
        if (Math.abs(w - z) < 0.03)
          assert.ok(
            Math.hypot(u - x, v - y) >= r + q + 0.003,
            slug + " overlap between " + key + " and " + other,
          );
  }
});

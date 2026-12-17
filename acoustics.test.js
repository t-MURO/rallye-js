import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gearSound } from "./acoustics.js";
import { drivetrains } from "./drivetrain.js";
import { historic } from "./historic.js";

test("the output shaft tracks the gear and tuning, while scrub loads the differential", () => {
  const spec = drivetrains[1];
  const base = gearSound(spec, 2, 20, 100);
  const shifted = gearSound(spec, 3, 20, 100);
  assert.ok(base.gearbox > shifted.gearbox);
  assert.equal(base.finalDrive, shifted.finalDrive);
  assert.ok(gearSound(spec, 2, 20, 110).gearbox > base.gearbox);
  const wheel = {
    treadSpeed: 30,
    roadSpeed: 20,
    contact: 1,
    slipRatio: 0.5,
    loose: 0.2,
  };
  const wheels = Array(4).fill(wheel);
  const sliding = gearSound(spec, 2, 20, 100, wheels);
  assert.equal(sliding.gearbox, base.gearbox);
  assert.ok(sliding.finalDrive > base.finalDrive);
  assert.equal(sliding.stress, 1);
  assert.equal(sliding.slip, 0.5);
  wheel.contact = 0;
  assert.deepEqual(gearSound(spec, 2, 20, 100, wheels), base);
  delete wheel.roadSpeed;
  assert.ok(Number.isFinite(gearSound(spec, 1, 0, 100, wheels).finalDrive));
});

test("all cars have five distinct mono recordings locked to the same loop period", () => {
  const signatures = new Set();
  for (const id of [
    "impreza",
    "quattro",
    "evo",
    "wrx",
    ...historic.map((h) => h.slug),
  ]) {
    const data = readFileSync(
      new URL("./sounds/" + id + ".wav", import.meta.url),
    );
    assert.equal(data.readUInt16LE(22), 1);
    assert.equal(data.readUInt32LE(24), 24000);
    assert.equal(data.readUInt16LE(34), 16);
    const n = 60 * 512;
    assert.equal(data.length, 44 + 5 * n * 2);
    for (let i = 0; i < 5; i++) {
      const loop = new Int16Array(
        data.buffer,
        data.byteOffset + 44 + i * 2 * n,
        n,
      );
      const rms = Math.sqrt(loop.reduce((s, x) => s + x * x, 0) / n) / 32768;
      assert.ok(rms > 0.19 && rms < 0.31, id);
      assert.ok(Math.abs(loop[0] - loop[n - 1]) / 32768 < 0.12, id);
      signatures.add(createHash("sha256").update(loop).digest("hex"));
      if (id === "quattro") {
        const harmonic = (order) => {
          let x = 0,
            y = 0;
          for (let j = 0; j < loop.length; j++) {
            const phase = (2 * Math.PI * order * j) / 512;
            x += loop[j] * Math.cos(phase);
            y += loop[j] * Math.sin(phase);
          }
          return Math.hypot(x, y);
        };
        assert.ok(harmonic(5) > 2 * harmonic(4));
      }
    }
  }
  assert.equal(signatures.size, drivetrains.length * 5);
});

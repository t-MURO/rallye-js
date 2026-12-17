import test from "node:test";
import assert from "node:assert/strict";
import { historic } from "./historic.js";
import { exhaustLayer, historicSounds } from "./combustion.js";

test("each new engine has an independent, level-balanced loop with a firing pulse per cylinder", () => {
  const signatures = new Set();
  for (const entry of historic) {
    const profile = historicSounds[entry.slug];
    const cylinders = entry.engine.endsWith("V6") ? 6 : 4;
    assert.equal(profile.collector.length, cylinders);
    const raw = exhaustLayer(profile, 2);
    let sum = 0,
      square = 0,
      real = 0,
      imag = 0;
    for (let i = 0; i < raw.length; i++) {
      const angle = (Math.PI * 2 * i * cylinders) / 512;
      sum += raw[i];
      square += raw[i] * raw[i];
      real += Math.cos(angle) * raw[i];
      imag += Math.sin(angle) * raw[i];
    }
    signatures.add(real.toFixed(2));
    assert.ok(Math.abs(sum / raw.length) < 0.001);
    const rms = Math.sqrt(square / raw.length);
    assert.ok(rms > 0.25 && rms < 0.75, entry.slug + " " + rms);
    assert.ok(Math.hypot(real, imag) / raw.length > 0.06, entry.slug);
  }
  assert.equal(signatures.size, historic.length);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { callTiming } from "./call-timing.js";
import cues from "./sounds/calls.json" with { type: "json" };

test("every pace-note clip points to distinct audible PCM in the offline bank", () => {
  const data = readFileSync(new URL("./sounds/codriver.wav", import.meta.url));
  assert.equal(data.readUInt32LE(24), 24000);
  assert.equal(data.readUInt16LE(22), 1);
  assert.equal(data.readUInt16LE(34), 16);
  const frames = new Int16Array(
    data.buffer,
    data.byteOffset + 44,
    (data.length - 44) / 2,
  );
  let stop = 0;
  for (const [key, [frame, n]] of Object.entries(cues).sort(
    (a, b) => a[1][0] - b[1][0],
  )) {
    assert.ok(frame >= stop && frame + n <= frames.length, key);
    const clip = frames.subarray(frame, frame + n);
    const rms = Math.sqrt(clip.reduce((s, x) => s + x * x, 0) / n) / 32768;
    assert.ok(rms > 0.115 && rms < 0.28, key);
    assert.ok(n >= 0.22 * 24000 && n < 0.75 * 24000, key);
    stop = frame + n;
  }
});

test("linked calls respect word boundaries and partial or unknown instructions fall back as a whole", () => {
  const call = callTiming("100, left 4 into right 3, don’t cut");
  assert.ok(call.performance);
  assert.deepEqual(
    call.clips.map((c) => c.word),
    ["100", "left 4", "into right 3", "don't cut"],
  );
  const alternate = callTiming("100, left 4 into right 3, don’t cut", false);
  assert.equal(alternate.clips.length, 8);
  assert.ok(!alternate.performance);
  assert.ok(!callTiming("left 3 into right 6").performance);
  assert.ok(call.duration < 3.3);
  assert.equal(callTiming("left 3, unsupported"), null);
  assert.equal(callTiming(""), null);
  assert.equal(callTiming("constructor"), null);
  let end = 0;
  for (const clip of call.clips) {
    assert.ok(clip.at >= end);
    end = clip.at + clip.duration / clip.speed;
  }
  assert.ok(call.duration > end);
});

test("every complete rally take fits the bank and both directions are called in one take", () => {
  const data = readFileSync(
    new URL("./sounds/rally-calls.wav", import.meta.url),
  );
  const table = JSON.parse(
    readFileSync(new URL("./sounds/rally-calls.json", import.meta.url)),
  );
  assert.equal(data.readUInt32LE(24), 24000);
  assert.equal(data.readUInt16LE(22), 1);
  const frames = new Int16Array(
    data.buffer,
    data.byteOffset + 44,
    (data.length - 44) / 2,
  );
  let stop = 0;
  for (const [phrase, [at, n]] of Object.entries(table).sort(
    (a, b) => a[1][0] - b[1][0],
  )) {
    const call = callTiming(phrase);
    assert.ok(call.performance && call.clips.length === 1, phrase);
    assert.ok(at >= stop && at + n <= frames.length, phrase);
    const clip = frames.subarray(at, at + n);
    const rms = Math.sqrt(clip.reduce((s, x) => s + x * x, 0) / n) / 32768;
    assert.ok(rms > 0.15 && rms < 0.29, phrase);
    stop = at + n;
  }
  for (const side of ["left", "right"]) {
    for (let i = 1; i <= 5; i++) {
      const phrase = callTiming(side + " " + i + ", into hairpin " + side);
      assert.ok(phrase.performance);
      assert.equal(phrase.clips.length, 2);
    }
  }
});

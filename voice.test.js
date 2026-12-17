import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { callTiming } from "./call-timing.js";
import table from "./sounds/rally-calls.json" with { type: "json" };

test("the same performer covers uncommon combinations without changing grades", () => {
  const words = (text) => callTiming(text).clips.map((clip) => clip.word);
  assert.deepEqual(words("left 3, into right 6 long"), [
    "left 3",
    "into",
    "6",
    "right",
  ]);
  assert.deepEqual(words("left 6 tightens 2, rock, don't cut"), [
    "6",
    "left",
    "tightens",
    "2",
    "don't cut",
  ]);
  assert.deepEqual(words("right 4, 30 left 5"), ["right 4", "into left 5"]);
  assert.deepEqual(words("finish"), ["to finish"]);
  for (const hazard of [
    "bridge",
    "water",
    "ice",
    "crossing",
    "tunnel",
    "village",
  ])
    assert.deepEqual(words("caution, " + hazard + ", into jump"), [
      "caution",
      "into jump",
    ]);
  for (const modifier of ["flat", "keep left", "keep right", "long"])
    assert.deepEqual(words("hairpin right, " + modifier), ["hairpin right"]);
});

test("linked calls keep whole takes and reject unknown instructions", () => {
  const call = callTiming("100, left 4 into right 3, don’t cut");
  assert.deepEqual(
    call.clips.map((c) => c.word),
    ["100", "left 4", "into right 3", "don't cut"],
  );
  assert.ok(call.duration < 3.3);
  assert.equal(callTiming("left 3, unsupported"), null);
  assert.equal(callTiming(""), null);
  assert.equal(callTiming("constructor"), null);
  let end = 0;
  for (const clip of call.clips) {
    assert.ok(clip.at >= end);
    end = clip.at + clip.duration;
  }
  assert.ok(call.duration > end);
});

test("every complete rally take fits the bank and both directions are called in one take", () => {
  const data = readFileSync(
    new URL("./sounds/rally-calls.wav", import.meta.url),
  );
  assert.equal(data.readUInt16LE(34), 16);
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
    assert.ok(call.clips.length === 1, phrase);
    assert.ok(at >= stop && at + n <= frames.length, phrase);
    const clip = frames.subarray(at, at + n);
    const rms = Math.sqrt(clip.reduce((s, x) => s + x * x, 0) / n) / 32768;
    assert.ok(rms > 0.15 && rms < 0.29, phrase);
    stop = at + n;
  }
  for (const side of ["left", "right"]) {
    for (let i = 1; i <= 5; i++) {
      const phrase = callTiming(side + " " + i + ", into hairpin " + side);
      assert.equal(phrase.clips.length, 2);
    }
  }
});

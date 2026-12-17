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
  assert.equal(call.clips.length, 8);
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

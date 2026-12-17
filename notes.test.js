import test from "node:test";
import assert from "node:assert/strict";
import { createNotes } from "./notes.js";

const bend = {
  len: 250,
  x: () => 0,
  yaw: (d) => Math.max(0, Math.min(20, d - 100)) / 30,
};

test("a faster approach warns earlier, then braking keeps the same warning", () => {
  const notes = createNotes(bend);
  assert.equal(notes.update(50, 10), "");
  assert.equal(notes.update(50, 30), "↰ LEFT 3 · 60 m");
  assert.equal(notes.update(65, 4), "↰ LEFT 3 · 50 m");
  assert.equal(notes.update(103, 4), "↰ LEFT 3");
  assert.equal(notes.update(116, 10), "");
  assert.equal(notes.update(240, 10), "FINISH");
});

test("distance uses road length and notes work without speech support", () => {
  const notes = createNotes({ ...bend, yaw: () => 0, x: (d) => d * 0.75 });
  assert.equal(notes.update(190, 25, true), "");
  assert.equal(notes.update(210, 25, true), "FINISH · 50 m");
  assert.equal(notes.update(210, -4, true), "");
});

test("an S bend yields separate, opposite calls even if its net turn is zero", () => {
  const notes = createNotes({
    ...bend,
    yaw: (d) => bend.yaw(d) - bend.yaw(d - 24),
  });
  assert.match(notes.update(90, 20), /LEFT 3/);
  assert.match(notes.update(115, 20), /RIGHT ↱ 3/);
});

test("speech is opt-in, called once per bend, and cancelled on reset or mute", (t) => {
  const lines = [];
  let stops = 0;
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  globalThis.speechSynthesis = {
    speak: (line) => lines.push(line.text),
    cancel: () => stops++,
  };
  t.after(() => {
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  });
  const notes = createNotes(bend);
  notes.update(70, 25, false);
  assert.deepEqual(lines, []);
  for (let d = 72; d < 105; d++) notes.update(d, 25, true);
  assert.deepEqual(lines, ["left 3"]);
  notes.update(105, 25, false);
  assert.equal(stops, 1);
  notes.cancel();
  notes.update(78, 20, true);
  notes.cancel();
  assert.equal(stops, 2);
  assert.deepEqual(lines, ["left 3", "left 3"]);
});

test("the last bend can share the finish call", () => {
  const notes = createNotes({ ...bend, len: 125 });
  assert.equal(notes.update(91, 20), "↰ LEFT 3 · FINISH");
  assert.equal(notes.update(116, 20), "FINISH");
});

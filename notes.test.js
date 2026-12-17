import { callTiming } from "./call-timing.js";
import cues from "./sounds/calls.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import { createNotes } from "./notes.js";
import { stages, previewRoute } from "./locations.js";
import { stageFeatures } from "./landmarks.js";
import { survey } from "./pace-survey.js";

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

function recorder(course, recorded = false) {
  const lines = [];
  let stops = 0;
  const notes = createNotes(course, {
    say(text) {
      if (recorded) this.duration = callTiming(text).duration + 0.012;
      lines.push(text);
      return true;
    },
    cancel() {
      stops++;
    },
  });
  return {
    notes,
    lines,
    get stops() {
      return stops;
    },
  };
}

test("lead time is adjustable from 1.5 to 5.5 seconds and a late setting still allows braking", () => {
  assert.equal(createNotes(bend).update(45, 15, false, 1.5), "");
  assert.match(createNotes(bend).update(45, 15, false, 5.5), /LEFT 3/);
  assert.equal(createNotes(bend).update(50, 10, false, 20), "");
  assert.match(createNotes(bend).update(82, 20, false, 0.1), /LEFT 3/);
  const pass = {
    ...bend,
    len: 400,
    grip: 0.82,
    yaw: (d) => Math.PI * Math.max(0, Math.min(1, (d - 180) / 50)),
  };
  const { notes, lines } = recorder(pass);
  assert.equal(notes.update(60, 14, true, 1.5), "");
  assert.match(notes.update(60, 45, true, 1.5), /HAIRPIN LEFT/);
  assert.equal(notes.current.kind, "hairpin");
  assert.equal(notes.current.danger, true);
  assert.match(lines[0], /caution, hairpin left/);
});

test("the privateer co-driver can call earlier at the highest lead setting", () => {
  assert.equal(createNotes(bend).update(50, 10, false, 5.5), "");
  assert.match(createNotes(bend).update(50, 10, false, 5.5, 0.6), /LEFT 3/);
});

test("linked bends are spoken once while their individual countdowns advance", () => {
  const race = recorder({
    ...bend,
    yaw: (d) => bend.yaw(d) - bend.yaw(d - 24),
  });
  const { notes, lines } = race;
  notes.update(82, 22, true);
  assert.equal(notes.current.side, "left");
  assert.equal(notes.current.metres, 28);
  assert.deepEqual(notes.queue, ["RIGHT ↱ 3", "FINISH"]);
  assert.deepEqual(
    notes.upcoming.map((n) => n.metres),
    [52, 168],
  );
  for (let d = 83; d < 134; d++) notes.update(d, 22, true);
  assert.equal(notes.current.side, "right");
  assert.deepEqual(notes.queue, ["FINISH"]);
  assert.deepEqual(lines, ["left 3, into right 3"]);
  notes.update(134, 22, false);
  assert.equal(race.stops, 1);
  notes.cancel();
  assert.equal(notes.current, null);
  assert.deepEqual(notes.queue, []);
  assert.equal(race.stops, 1);
  notes.update(82, 22, true);
  assert.equal(lines.length, 2);
  notes.update(81, -3, true);
  assert.equal(race.stops, 2);
  assert.deepEqual(notes.upcoming, []);
});

test("a short straight links corners with its length and a tightening exit gets its own grade", () => {
  const linked = recorder({
    ...bend,
    yaw: (d) => bend.yaw(d) - bend.yaw(d - 60),
  });
  linked.notes.update(70, 23, true);
  assert.deepEqual(linked.lines, ["left 3, 50 right 3"]);
  const tight = recorder({
    ...bend,
    yaw: (d) =>
      Math.max(0, Math.min(36, d - 90)) / 65 +
      Math.max(0, Math.min(32, d - 126)) / 22,
  });
  assert.match(tight.notes.update(72, 20, true), /LEFT 5 › 2/);
  assert.equal(tight.notes.current.danger, true);
  assert.deepEqual(tight.lines, ["left 5 tightens 2"]);
});

test("a jump replaces a nearby crest and each road hazard has a distinct warning", () => {
  const course = {
    len: 840,
    route: { crests: [70, 180], yaw: () => 0 },
    ground: (d) => 0.65 * Math.exp(-(((d - 70) / 5) ** 2)),
    features: [
      { type: "bridge", start: 250, end: 280 },
      { type: "crossing", start: 320, end: 336 },
      { type: "village", start: 380, end: 460 },
    ],
    onBridge: (d) => d >= 250 && d <= 280,
    inTunnel: (d) => d > 499 && d < 535,
    onIce: (d) => d >= 600 && d < 620,
    inWater: (d) => d >= 700 && d < 710,
  };
  const { notes, lines } = recorder(course);
  const seen = new Set();
  for (let d = 0; d <= 840; d++) {
    notes.update(d, 12, true);
    if (notes.current) seen.add(notes.current.kind);
    assert.ok(notes.queue.length <= 2);
  }
  assert.deepEqual(
    [...seen],
    [
      "jump",
      "crest",
      "bridge",
      "crossing",
      "village",
      "tunnel",
      "ice",
      "water",
      "finish",
    ],
  );
  assert.equal(lines.filter((line) => line.includes("bridge")).length, 1);
  assert.equal(lines.filter((line) => line.includes("crest")).length, 1);
  assert.ok(lines.some((line) => line.includes("caution, water")));
});

test("only an inside rock prompts don't cut and survey never loads a remote chunk", () => {
  for (const side of [-1, 1]) {
    let lookups = 0;
    const race = recorder({
      ...bend,
      obstacles: {
        near(d) {
          lookups++;
          assert.ok(Math.abs(d - 110) < 0.01);
          return [{ kind: "rock", d, x: side * 6.4, radius: 0.9 }];
        },
      },
    });
    race.notes.update(0, 10, true);
    assert.equal(lookups, 0);
    for (let d = 65; d < 105; d++) race.notes.update(d, 20, true);
    assert.equal(lookups, 1);
    assert.equal(
      race.lines[0],
      side < 0 ? "left 3, rock, don't cut" : "left 3",
    );
    assert.equal(race.notes.current.danger, side < 0);
  }
});

test("missing or failed voice clips use browser speech, with a silent visual fallback", (t) => {
  const lines = [];
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  globalThis.speechSynthesis = {
    speak(line) {
      lines.push(line.text);
    },
    cancel() {},
  };
  t.after(() => {
    delete globalThis.SpeechSynthesisUtterance;
    delete globalThis.speechSynthesis;
  });
  for (const say of [
    () => false,
    () => {
      throw Error("missing clip");
    },
  ]) {
    const notes = createNotes(bend, { say });
    notes.update(78, 20, true);
    notes.cancel();
  }
  assert.deepEqual(lines, ["left 3", "left 3"]);
  globalThis.speechSynthesis.speak = () => {
    throw Error("not supported");
  };
  assert.match(createNotes(bend).update(78, 20, true), /LEFT 3/);
});

test("clip durations delay the next call without blocking it indefinitely", () => {
  for (const duration of [4.9, 999]) {
    const lines = [];
    const voice = {
      say(text) {
        lines.push(text);
        this.duration = duration;
        return true;
      },
    };
    const notes = createNotes(
      { ...bend, len: 400, yaw: (d) => bend.yaw(d) - bend.yaw(d - 90) },
      voice,
    );
    notes.update(2, 20, true, 5.5);
    assert.deepEqual(lines, ["left 3"]);
    notes.update(94, 20, true, 5.5);
    assert.deepEqual(lines, ["left 3"]);
    notes.update(104, 20, true, 5.5);
    assert.deepEqual(lines, ["left 3", "right 3"]);
  }
});

test("pace notes in both directions use the recorded English vocabulary and cover the full stage", () => {
  const words = new Set(Object.keys(cues));
  const heard = new Set();
  for (let n = 0; n < stages.length; n++)
    for (const variant of [0, 1, 2])
      for (const reverse of [false, true]) {
        const info = previewRoute(n, variant, reverse);
        const { len, character } = info;
        const features = stageFeatures(n, len, character);
        const s = (d) => (reverse ? len - d : d);
        const course = {
          ...info,
          features: features.sites.map((f) => ({
            ...f,
            start: s(reverse ? f.end : f.start),
            end: s(reverse ? f.start : f.end),
          })),
          inWater: (d) => features.inWater(s(d)),
          onIce: (d) => features.onIce(s(d)),
          inTunnel: (d) => features.inTunnel(s(d)),
          ground: (d) => 0.65 * Math.exp(-(((d - 70) / 5) ** 2)),
          obstacles: {
            near: (d) =>
              [-1, 1].map((side) => ({
                kind: "rock",
                x: 6 * side,
                radius: 0.9,
                d,
              })),
          },
        };
        const { notes, lines } = recorder(course, true);
        for (let d = 0; d <= len; d += 2) notes.update(d, 20, true);
        const tokens = lines.join(" ").replaceAll(",", "").split(" ");
        for (const word of tokens) {
          assert.ok(words.has(word), "Missing voice clip for " + word);
          heard.add(word);
        }
        const turns = survey(course).calls.filter((c) => c.side).length;
        assert.equal(
          tokens.filter((w) => w === "left" || w === "right").length,
          turns,
          info.id,
        );
        assert.equal(tokens.filter((w) => w === "finish").length, 1, info.id);
        assert.ok(lines.every((line) => line.split(" ").length <= 10));
      }
  for (const hazard of [
    "jump",
    "crest",
    "water",
    "ice",
    "bridge",
    "crossing",
    "tunnel",
    "village",
    "hairpin",
    "rock",
    "cut",
    "tightens",
    "into",
  ])
    assert.ok(heard.has(hazard), hazard);
});

test("a voice pack becoming ready cancels the last browser utterance", (t) => {
  let browserStops = 0,
    clipStops = 0,
    prepared = false;
  const lines = [];
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  globalThis.speechSynthesis = {
    speak(line) {
      lines.push(line.text);
    },
    cancel() {
      browserStops++;
    },
  };
  t.after(() => {
    delete globalThis.SpeechSynthesisUtterance;
    delete globalThis.speechSynthesis;
  });
  const notes = createNotes(
    { ...bend, len: 400, yaw: (d) => bend.yaw(d) - bend.yaw(d - 90) },
    {
      say(text) {
        if (!prepared) return false;
        lines.push("clip " + text);
        return true;
      },
      cancel() {
        clipStops++;
      },
    },
  );
  notes.update(70, 20, true);
  prepared = true;
  notes.update(150, 20, true);
  assert.deepEqual(lines, ["left 3", "clip right 3"]);
  assert.equal(browserStops, 1);
  notes.cancel();
  assert.equal(browserStops, 1);
  assert.equal(clipStops, 1);
});

test("the co-driver warns before narrow village gates even at a short lead setting", () => {
  const { notes, lines } = recorder({
    len: 580,
    grip: 0.72,
    route: { yaw: () => 0 },
    features: [{ type: "village", start: 380, end: 460 }],
  });
  notes.update(273, 40, true, 1.5);
  assert.equal(notes.current?.kind, "village");
  assert.equal(notes.current.danger, true);
  assert.ok(lines[0].includes("caution, village"));
});

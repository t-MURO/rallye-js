import test from "node:test";
import assert from "node:assert/strict";
import { createNotes } from "./notes.js";
import { translate } from "./language.js";
import messages from "./translations.json" with { type: "json" };

test("both translations keep every formatting placeholder", () => {
  const tokens = (s) => (s.match(/\{\d+\}/g) ?? []).sort();
  for (const [source, translations] of Object.entries(messages)) {
    assert.equal(translations.length, 2, source);
    for (const target of translations) {
      assert.ok(target.trim(), source);
      assert.deepEqual(tokens(target), tokens(source), source);
    }
  }
});

test("menu labels and dynamic captions preserve stage and car identifiers", () => {
  assert.equal(translate("MAIN MENU", "de"), "HAUPTMENÜ");
  assert.equal(translate("MAIN MENU", "es"), "MENÚ PRINCIPAL");
  assert.equal(translate("Rain · Night", "en"), "Rain · Night");
  assert.equal(
    translate("Ouninpohja · 3.24 km · Rain", "de"),
    "Ouninpohja · 3,24 km · Regen",
  );
  assert.equal(
    translate("Subaru Impreza WRC · 1,230 kg", "es"),
    "Subaru Impreza WRC · 1 230 kg",
  );
  assert.equal(translate("00:12.345", "es"), "00:12.345");
  assert.equal(translate("Limp · Tires 90%", "de"), "Notlauf · Reifen 90 %");
  assert.equal(translate("Engine 45% worn", "es"), "Motor – 45 % de desgaste");
});

test("written pace notes switch language while the co-driver still calls in English", () => {
  const spoken = [];
  const notes = createNotes(
    {
      len: 250,
      x: () => 0,
      yaw: (d) => Math.max(0, Math.min(20, d - 100)) / 30,
    },
    {
      say(line) {
        spoken.push(line);
        return true;
      },
    },
  );
  const note = notes.update(82, 20, true);
  assert.equal(translate(note, "de"), "↰ LINKS 3 · 30 m");
  assert.equal(translate(note, "es"), "↰ IZQ. 3 · 30 m");
  assert.deepEqual(spoken, ["left 3"]);
});

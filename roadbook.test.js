import { test } from "node:test";
import assert from "node:assert/strict";
import { amendCalls, readEntries } from "./roadbook.js";
import { createNotes } from "./notes.js";
import { previewRoute } from "./locations.js";
import { survey } from "./pace-survey.js";

test("the recce book adds a spoken and visible modifier in one direction only", (t) => {
  const course = previewRoute(0, 0, false);
  const call = survey(course).calls.find((c) => c.kind === "corner");
  const at = Math.round(call.at);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) =>
        key.endsWith("0-0-f")
          ? JSON.stringify([
              { at, label: "Don't cut" },
              { at: 1, label: "<script>" },
              { at: -1, label: "Flat" },
            ])
          : null,
    },
  });
  t.after(() => delete globalThis.localStorage);
  assert.deepEqual(readEntries(previewRoute(0, 0, true)), []);
  const entries = readEntries(course);
  assert.equal(entries.length, 1);
  const amended = { ...call };
  amendCalls([amended], entries);
  assert.match(amended.label, /DON'T CUT/);
  assert.match(amended.voice, /don't cut/);
  assert.ok(amended.danger);
  const notes = createNotes(course);
  const label = notes.update(call.at - 3, 15);
  assert.ok(label.includes("DON'T CUT"));
});

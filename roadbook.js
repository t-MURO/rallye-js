import { survey } from "./pace-survey.js";

const key = (course) => "rallye-roadbook-1-" + course.id;
const memory = new Map();
const modifiers = [
  "",
  "Caution",
  "Don't cut",
  "Keep left",
  "Keep right",
  "Long",
  "Tightens",
  "Flat",
];
export function readEntries(course) {
  if (!course.id) return [];
  if (memory.has(course.id)) return memory.get(course.id);
  try {
    const items = JSON.parse(localStorage.getItem(key(course)));
    if (Array.isArray(items))
      return items
        .filter(
          ({ at, label }) =>
            Number.isInteger(at) &&
            at >= 0 &&
            at < course.len &&
            modifiers.includes(label) &&
            label,
        )
        .slice(0, 500);
  } catch {}
  return [];
}

export function amendCalls(calls, entries) {
  for (const entry of entries) {
    const call = calls.find(
      (c) => Math.round(c.at) === entry.at && c.kind !== "finish",
    );
    if (!call) continue;
    call.label += " · " + entry.label.toUpperCase();
    call.voice += ", " + entry.label.toLowerCase();
    if (["Caution", "Don't cut", "Tightens"].includes(entry.label))
      call.danger = true;
  }
}

export function editRoadbook(course, distance, show, back) {
  const calls = survey(course).calls.filter((c) => c.kind !== "finish");
  const entries = new Map(readEntries(course).map((e) => [e.at, e.label]));
  let cursor = calls.findIndex((c) => c.at >= distance);
  if (cursor === -1) cursor = Math.max(0, calls.length - 1);
  function open() {
    const save = () => {
      const record = Array.from(entries, ([at, label]) => ({ at, label }));
      memory.set(course.id, record);
      try {
        localStorage.setItem(key(course), JSON.stringify(record));
      } catch {}
      back();
    };
    const panel = show(
      "PACE NOTES",
      `<p>${course.name} · ${course.reverse ? "Reverse" : "Forward"}</p>
      <p class="quiet">Add a call to the co-driver’s notes. Changes are saved for this direction only.</p>
      <div class="bookRows"></div>
      <div class="bookPager"><button id="prevNotes">Previous</button><span></span><button id="nextNotes">Next</button></div>`,
      [
        ["Save notes", save],
        ["Cancel", back],
      ],
      back,
      "noteEditor",
    );
    const rows = panel.querySelector(".bookRows");
    function page() {
      rows.innerHTML =
        calls
          .slice(cursor, cursor + 6)
          .map((c) => {
            const at = Math.round(c.at);
            return `<label><small>${(at / 1000).toFixed(2)} km</small><b>${c.label}</b>
        <select aria-label="Note at ${at} m" data-at="${at}">${modifiers.map((m) => `<option value="${m}" ${entries.get(at) === m ? "selected" : ""}>${m || "As called"}</option>`).join("")}</select></label>`;
          })
          .join("") || "<p>No calls before the finish.</p>";
      for (const select of rows.querySelectorAll("select"))
        select.onchange = () => {
          const at = Number(select.dataset.at);
          if (select.value) entries.set(at, select.value);
          else entries.delete(at);
        };
      panel.querySelector("#prevNotes").disabled = cursor === 0;
      panel.querySelector("#nextNotes").disabled = cursor + 6 >= calls.length;
      panel.querySelector(".bookPager span").textContent = calls.length
        ? `${cursor + 1}–${Math.min(calls.length, cursor + 6)} of ${calls.length}`
        : "";
    }
    panel.querySelector("#prevNotes").onclick = () => {
      cursor = Math.max(0, cursor - 6);
      page();
    };
    panel.querySelector("#nextNotes").onclick = () => {
      cursor += 6;
      page();
    };
    page();
  }
  open();
}

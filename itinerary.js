import { roadCredit } from "./world-rally.js";
import { cars } from "./garage.js";
import { stageInfo, stages } from "./locations.js";
import "./itinerary.css";
const weather = ["Clear", "Rain", "Fog", "Snow", "Dynamic"];
const light = ["Day", "Dusk", "Night"];
const tour = [
  { name: "Custom championship" },
  { name: "1985 · Group B", car: 1, roads: [1, 5, 4, 2, 0, 7] },
  { name: "1997 · World Rally Car", car: 0, roads: [1, 5, 4, 0, 3, 7] },
];

export function itinerary(preset, setup) {
  const historical = tour[preset];
  if (!historical.roads)
    return [0, 1, 2].map((i) => ({
      ...setup,
      stage: (setup.stage + i) % stages.length,
      event: "open",
    }));
  return historical.roads.map((stage, i) => ({
    ...setup,
    stage,
    variant: 3,
    reverse: false,
    vehicle: historical.car,
    tires: "Auto",
    event: "open",
    conditions: ["Snow", "Clear", "Clear", "Dynamic", "Clear", "Rain"][i],
    daylight: i === 5 ? "Dusk" : "Day",
  }));
}

const choices = (items, selected) =>
  items
    .map(
      (s, i) =>
        `<option value="${i}" ${i === selected ? "selected" : ""}>${s}</option>`,
    )
    .join("");
const field = (label, id, items, index) =>
  `<label>${label}<select data-option="${id}">${choices(items, index)}</select></label>`;

export function createItinerary({ show, select, hub, startSeries }) {
  let rounds,
    preset = 0,
    edit = 0;
  const roads = stages.flatMap((_, i) =>
    [0, 1, 2, 3].map((v) => stageInfo(i, v)),
  );
  function open() {
    rounds ??= itinerary(0, select());
    const r = rounds[edit];
    const dist = rounds.reduce(
      (sum, s) => sum + stageInfo(s.stage, s.variant).km,
      0,
    );
    const name = tour[preset].name;
    const panel = show(
      "RALLY BUILDER",
      `<div class="itineraryFields">
    ${field(
      "Calendar",
      "preset",
      tour.map((t) => t.name),
      preset,
    )}
    ${field(
      "Car for all stages",
      "car",
      cars.map((c) => c[0]),
      r.vehicle,
    )}</div>
    <p class="quiet">${preset ? "A shortened tribute to the period calendar, using adapted roads. Editing a stage makes this a custom event." : "Pick two to twelve stages in order. The fastest total wins. Wear carries over."}</p>
    <h3>${rounds.length} stages · ${dist.toFixed(2)} km</h3>
    <div class="itineraryStops">${rounds.map((s, i) => `<button data-stop="${i}" aria-pressed="${i === edit}"><small>SS ${i + 1}</small>${stageInfo(s.stage, s.variant).name}${s.reverse ? " ↶" : ""}</button>`).join("")}</div>
    <div class="itineraryFields">
    ${field(
      "Route · SS " + (edit + 1),
      "route",
      roads.map(
        (s) => s.country + " · " + s.name + (s.variant === 3 ? " (World)" : ""),
      ),
      r.stage * 4 + r.variant,
    )}
    ${field("Direction", "reverse", ["Forward", "Reverse"], Number(r.reverse))}
    ${field("Weather", "conditions", weather, weather.indexOf(r.conditions))}
    ${field("Time of day", "daylight", light, light.indexOf(r.daylight))}</div>
    <div class="bookPager"><button id="appendStage" ${rounds.length === 12 ? "disabled" : ""}>+ Add stage</button>
    <button id="removeStage" ${rounds.length <= 2 ? "disabled" : ""}>Remove SS ${edit + 1}</button></div>
    ${[...new Set(rounds.filter((s) => s.variant === 3).map((s) => roadCredit(s.stage)))].map((c) => `<p class="mapCredit">${c}</p>`).join("")}`,
      [
        [
          "Start rally",
          () =>
            startSeries(
              rounds.map((s) => ({ ...s })),
              name,
              open,
            ),
        ],
        ["Back", hub],
      ],
      hub,
      "itineraryPanel",
    );
    function refresh(selector) {
      open();
      queueMicrotask(() => document.querySelector(selector)?.focus());
    }
    for (const b of panel.querySelectorAll("[data-stop]"))
      b.onclick = () => {
        edit = Number(b.dataset.stop);
        refresh('[data-stop="' + edit + '"]');
      };
    for (const f of panel.querySelectorAll("[data-option]"))
      f.onchange = () => {
        const k = f.dataset.option,
          v = Number(f.value);
        preset = 0;
        if (k === "preset") {
          preset = v;
          edit = 0;
          rounds = itinerary(v, select());
        }
        if (k === "car") for (const s of rounds) s.vehicle = v;
        if (k === "route") {
          r.stage = roads[v].index;
          r.variant = roads[v].variant;
        }
        if (k === "reverse") r.reverse = !!v;
        if (k === "conditions") r.conditions = weather[v];
        if (k === "daylight") r.daylight = light[v];
        refresh('[data-option="' + k + '"]');
      };
    panel.querySelector("#appendStage").onclick = () => {
      preset = 0;
      rounds.push({ ...r, stage: (r.stage + 1) % stages.length });
      edit = rounds.length - 1;
      refresh('[data-option="route"]');
    };
    panel.querySelector("#removeStage").onclick = () => {
      preset = 0;
      rounds.splice(edit, 1);
      edit = Math.min(edit, rounds.length - 1);
      open();
    };
  }
  return open;
}

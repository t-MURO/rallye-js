import { simulateRivals, stageOrder, championship } from "./rivals.js";
import { setupSheet, bindTune } from "./tuning.js";
import { stages, stageInfo, previewRoute, stageChoices } from "./locations.js";
import { routeProfile } from "./preview.js";
import { cars } from "./garage.js";
import { format } from "./timing.js";
import { editRoadbook } from "./roadbook.js";
import "./world-rally.css";

const modes = [
  "Time trial",
  "Reconnaissance",
  "Shakedown",
  "Three-stage rally",
];
export const roadCredit = (index) =>
  index === 9
    ? `©GeoBasis-DE / LVermGeoRP (2026), dl-de/by-2-0, <a href="https://www.lvermgeo.rlp.de" target="_blank" rel="noopener">www.lvermgeo.rlp.de</a> [Daten bearbeitet] · Elevation <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen</a>`
    : `Roads © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors · ODbL</a> · Elevation <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen</a>`;
const hints = [
  "Set a personal best over the full route.",
  "Scout at up to 80 km/h. Pause to edit the next calls. No record is saved.",
  "Run the first 800 m to compare setups. This time stays separate from your stage record.",
  "Drive three consecutive locations. Rain arrives on the second stage, with a changing surface on the final leg. Wear carries over.",
];
const options = (items, selected) =>
  items
    .map(
      (item, i) =>
        `<option value="${i}" ${selected === i ? "selected" : ""}>${item}</option>`,
    )
    .join("");

export function createRoadEvents({
  show,
  select,
  launch,
  hub,
  home,
  watch,
  board,
}) {
  let choice = 0,
    mode = 0,
    reverse = false;
  function tune(vehicle, back) {
    const panel = show(
      "CAR SETUP",
      setupSheet(vehicle, cars[vehicle][0]),
      [
        [
          "Apply",
          () => {
            apply();
            back();
          },
        ],
        ["Cancel", back],
      ],
      back,
    );
    panel.querySelector(".tune").open = true;
    const apply = bindTune(vehicle);
  }
  function open() {
    const setup = select();
    const world = stages.map((_, i) => stageInfo(i, 3));
    const routes = [
      ...world,
      ...stages.flatMap((_, i) =>
        stageChoices(i).map((_, v) => stageInfo(i, v)),
      ),
    ];
    const race = routes[choice];
    const preview = previewRoute(race.index, race.variant, reverse);
    const trial = {
      ...setup,
      event: "open",
      stage: race.index,
      variant: race.variant,
      reverse,
    };
    const run = () => {
      if (mode === 0) return launch(trial);
      const list = [0, 1, 2].slice(0, mode === 3 ? 3 : 1).map((i) => {
        const next = i
          ? routes[
              (choice + i) % (race.variant === 3 ? world.length : routes.length)
            ]
          : race;
        return {
          ...setup,
          event: "open",
          stage: next.index,
          variant: next.variant,
          reverse,
          conditions: i === 1 ? "Rain" : i === 2 ? "Dynamic" : setup.conditions,
          daylight: i === 2 ? "Dusk" : setup.daylight,
        };
      });
      startSeries(list, modes[mode], open);
    };
    const panel = show(
      "STAGE EXPLORER",
      `<div class="explorer">
      <div><small>${race.variant === 3 ? "World routes" : "Original stages"} · ${race.surface} · ${race.km.toFixed(2)} km</small>
      ${routeProfile(preview)}
      <span>${cars[setup.vehicle][0]} · ${setup.conditions} · ${setup.daylight}</span></div>
      <div class="exploreFields"><label>Route<select id="worldRoute"><optgroup label="World routes">${options(
        world.map((r) => r.country + " · " + r.name),
        choice,
      )}</optgroup>
      <optgroup label="Original stages">${routes
        .slice(world.length)
        .map(
          (r, i) =>
            `<option value="${i + world.length}" ${choice === i + world.length ? "selected" : ""}>${r.country} · ${r.name}</option>`,
        )
        .join("")}</optgroup></select></label>
      <label>Direction<select id="worldDirection">${options(["Forward", "Reverse"], Number(reverse))}</select></label>
      <label>Session<select id="worldMode">${options(modes, mode)}</select></label>
      <p class="quiet">${hints[mode]}</p></div></div>
      ${race.variant === 3 ? `<p class="mapCredit">Real roads adapted for the game. Scenery is illustrative.<br>${roadCredit(race.index)}</p>` : ""}`,
      [
        ["Start session", run],
        ...(mode === 0 ? [["Leaderboard", () => board(trial, open)]] : []),
        ["Car setup", () => tune(setup.vehicle, open)],
        ["Edit pace notes", () => editRoadbook(preview, 0, show, open)],
        ["Back", hub],
      ],
      hub,
      "worldPanel",
    );
    for (const [id, set] of [
      ["worldRoute", (v) => (choice = v)],
      ["worldDirection", (v) => (reverse = !!v)],
      ["worldMode", (v) => (mode = v)],
    ]) {
      const field = panel.querySelector("#" + id);
      field.onchange = () => {
        set(Number(field.value));
        open();
        queueMicrotask(() => document.getElementById(id)?.focus());
      };
    }
  }

  function startSeries(list, title, back, idx = 0, results = [], wear = null) {
    const setup = list[idx];
    const info = stageInfo(setup.stage, setup.variant, setup.reverse);
    const recce = title === modes[1],
      short = title === modes[2];
    let completed;
    const field = {
      id: cars[setup.vehicle][6] === "GROUP B" ? "groupb" : "wrc",
      vehicles: [setup.vehicle],
      rounds: list,
    };
    const outing = {
      title,
      recce,
      short,
      wear,
      series: list.length > 1,
      practice: recce || short,
      finishAt: short ? Math.min(800, info.len) : info.len,
      caption:
        list.length > 1
          ? `SS ${idx + 1}/${list.length} · ${info.name}`
          : recce
            ? "Recce · 80 km/h"
            : short
              ? "Shakedown · 800 m"
              : info.name,
      finish(time, condition) {
        completed = { time, condition };
      },
      results() {
        const order = stageOrder(field, setup.vehicle, {
          elapsed: completed.time,
          rivals: simulateRivals(field, idx, "Club", 1985),
        });
        const times = [
          ...results,
          { name: info.name, time: completed.time, order },
        ];
        const classification = championship(field, setup.vehicle, times).sort(
          (a, b) => a.elapsed - b.elapsed,
        );
        const standings =
          list.length > 1
            ? `<details class="tourStandings"><summary>Overall · P${classification.findIndex((r) => r.player) + 1} / 8</summary><ol class="bookTimes">${classification.map((r, i) => `<li><b>${i + 1} · ${r.name}</b><span>${format(r.elapsed)}</span></li>`).join("")}</ol></details>`
            : "";
        const done = idx + 1 === list.length;
        const next = () =>
          startSeries(list, title, back, idx + 1, times, completed.condition);
        const leave = async () => {
          await home();
          back();
        };
        const rows = times
          .map(
            (r, i) =>
              `<li><b>SS ${i + 1} · ${r.name}</b><span>${format(r.time)}</span></li>`,
          )
          .join("");
        const destination = done
          ? null
          : stageInfo(list[idx + 1].stage, list[idx + 1].variant);
        show(
          done ? "SESSION COMPLETE" : "STAGE FINISH",
          `<p>${title} · ${cars[setup.vehicle][0]}</p>
          <ol class="bookTimes">${rows}</ol><div class="summary"><span>Total</span><strong>${format(times.reduce((s, r) => s + r.time, 0))}</strong></div>
          ${standings}
          ${destination ? `<p>Next · ${destination.name} · ${list[idx + 1].conditions} · ${list[idx + 1].daylight}</p>` : ""}`,
          [
            [
              done ? "Run again" : "Continue",
              done ? () => startSeries(list, title, back) : next,
            ],
            ...(short
              ? [["Tune car", () => tune(setup.vehicle, outing.results)]]
              : []),
            ["Watch replay", watch],
            ["Back", leave],
          ],
          leave,
        );
      },
    };
    launch({ ...setup, outing });
  }
  return {
    open,
    startSeries,
    edit: (course, d, back) => editRoadbook(course, d, show, back),
  };
}

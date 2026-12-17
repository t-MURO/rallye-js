import { careerFiles } from "./career-files.js";
import { sectorGrid } from "./event-ui.js";
import { cars } from "./garage.js";
import { stageInfo } from "./locations.js";
import { flag, previewImage } from "./gallery.js";
import {
  achievements,
  createCareerStore,
  difficulties,
  seasons,
} from "./career.js";
import { format } from "./timing.js";
import { mountService } from "./service-ui.js";
import { recommendedTires, tireOptions } from "./physics.js";
import "./career-setup.css";
import {
  raceStrip,
  rowNumber,
  seasonName,
  statusLine,
  status,
} from "./event-panel.js";

const saveNote = (store) =>
  store.saved
    ? ""
    : '<p class="notice">Progress is in memory only. Browser storage is unavailable or another tab changed this season.</p>';
const carName = (index) => cars[index][0];
const position = (season) => season.standings.find((r) => r.player);
const earned = (entries) =>
  achievements
    .filter((a) => entries.includes(a.id))
    .map((a) => a.name)
    .join(" · ");

function table(entries, season) {
  const best = entries[0].elapsed;
  return `<div class="timingSheet" role="table" aria-label="${season ? "Championship points" : "Stage times"}">
  <div class="timingRow" role="row"><small>Pos</small><small>Driver</small><small>${season ? "Total time" : "Time / gap"}</small><small>Pts</small></div>
  ${entries
    .map((r, i) => {
      const delta = !season && i !== 0;
      return `<div role="row" class="timingRow ${r.player ? "isPlayer" : ""}"><span>${rowNumber(r.rank)}</span><div><b>${r.name}</b>
      <span>${carName(r.vehicle)}${r.incident ? " · " + r.incident : ""}</span></div>
      <span>${delta ? "+" + (r.elapsed - best).toFixed(3) : format(r.elapsed)}</span><b>${r.points}</b></div>`;
    })
    .join("")}</div>`;
}

function calendar(cup, index) {
  return `<ol class="calendar">${cup.rounds
    .map(({ stage, variant, reverse, conditions, daylight }, i) => {
      const info = stageInfo(stage, variant, reverse);
      return `<li class="${i === index ? "nextRound" : ""}"><span>${rowNumber(i + 1)}</span>${flag(stage)}
    <div><b>${info.country}</b><span>${info.name}${reverse ? " · Reverse" : ""}</span></div>
    <div><b>${info.km.toFixed(2)} km</b><span>${conditions} · ${daylight}</span></div></li>`;
    })
    .join("")}</ol>`;
}

const options = (items, selected) =>
  items
    .map(
      ([key, label]) =>
        `<option value="${key}" ${key === selected ? "selected" : ""}>${label}</option>`,
    )
    .join("");
const currentStage = (s) => `SS ${s.index + 1}/${s.rounds.length}`;

function stageSetup(active) {
  const { stage, variant, conditions } = active.next;
  const { surface } = stageInfo(stage, variant);
  const recommended = recommendedTires(surface, conditions);
  const choices = (values, selected) =>
    options(
      values.map((value) => [value, value]),
      selected,
    );
  return `<div class="careerSetup">
    <label>Gearbox<select id="careerGearbox">${choices(["Auto", "Manual"], active.manual ? "Manual" : "Auto")}</select></label>
    <label>Tires<select id="careerTires" aria-describedby="careerTireHint">${choices(tireOptions, active.tires)}</select></label>
    <div id="careerTireHint"><strong>${recommended} recommended${conditions === "Dynamic" ? " at the start" : ""}</strong>
    <span>Only the Tires repair resets wear.</span></div>
  </div>`;
}

export function createCareerUI({ show, launch, home, hub, select, watch }) {
  const store = createCareerStore();

  function bindSetup(panel, active) {
    const gearbox = panel.querySelector("#careerGearbox");
    const tires = panel.querySelector("#careerTires");
    gearbox.onchange = tires.onchange = () => {
      active.configure({
        manual: gearbox.value === "Manual",
        tires: tires.value,
      });
      if (!store.saved)
        status(
          panel,
          "Setup saved in memory only. Browser storage is unavailable or another tab changed this season.",
        );
    };
  }

  function profile() {
    const stats = store.profile;
    const medals = stats.achievements;
    const files = careerFiles({ store, show, profile, hub });
    const panel = show(
      "DRIVER RECORD",
      `<div class="eventMetrics">
      <div><small>Distance</small><strong>${stats.distanceKm.toFixed(1)} km</strong></div>
      <div><small>Wins / stages</small><strong>${stats.wins} / ${stats.stages}</strong></div>
      <div><small>Podiums</small><strong>${stats.podiums}</strong></div>
      <div><small>Titles</small><strong>${stats.titles}</strong></div>
    </div>
    ${
      stats.best.length
        ? `<h3>Best seasons</h3>${stats.best
            .map(
              (
                r,
              ) => `<div class="bestSeason"><b>P${r.rank} · ${seasons.find((c) => c.id === r.seasonId).name}</b>
      <span>${r.difficulty} · ${carName(r.vehicle)}</span><strong>${r.points} pts</strong></div>`,
            )
            .join("")}`
        : ""
    }
    <h3>Achievements · ${medals.length}/${achievements.length}</h3>
    <div class="medals">${achievements.map((a) => `<div class="${medals.includes(a.id) ? "unlocked" : ""}"><b>${medals.includes(a.id) ? "✓ " : ""}${a.name}</b><span>${a.description}</span></div>`).join("")}</div>
    ${saveNote(store)}
    <p class="quiet">Move your career between browsers or the offline game. Backups include your season and driver record. Ghosts and leaderboard access stay on this device.</p>
    <input type="file" accept=".json,application/json" hidden data-career-file>${statusLine}`,
      files.actions,
      hub,
    );
    files.bind(panel);
  }

  function setup() {
    const { vehicle: selected, manual } = select();
    const initial =
      seasons.find((s) => s.vehicles.includes(selected)) ?? seasons[0];
    const panel = show(
      "NEW SEASON",
      `<div class="seasonForm">
      <div class="seasonChoice">
        <label>Era<select id="eraChoice">${options(
          seasons.map((s) => [s.id, seasonName(s)]),
          initial.id,
        )}</select></label>
        <label>Car<select id="entryCar"></select></label>
        <label>Rivals<select id="levelChoice">${options(
          difficulties.map((x) => [x, x]),
          "Club",
        )}</select></label>
        <img alt="" class="entryPhoto"><p class="quiet" id="entryStats"></p>
        <p class="quiet">Seven rivals. The winner scores 10 points. You have 20 minutes for repairs between stages. Wear and damage are always on.</p>
      </div>
      <div><h3 id="calendarTitle"></h3><div id="calendar"></div></div>
      </div>
      <p class="quiet">Fictional calendars and drivers inspired by four rally eras. Your progress saves after each stage and service.</p>${statusLine}`,
      [
        ["Enter season", enter],
        ["Back", hub],
      ],
      hub,
      "newSeason",
    );
    const era = panel.querySelector("#eraChoice"),
      vehicle = panel.querySelector("#entryCar"),
      level = panel.querySelector("#levelChoice");
    const cup = () => seasons.find((s) => s.id === era.value);
    function updateCar() {
      const i = Number(vehicle.value);
      const [, year, hp, weight] = cars[i];
      panel.querySelector(".entryPhoto").src = previewImage("vehicle", i);
      panel.querySelector("#entryStats").textContent =
        year + " · " + hp + " hp · " + weight.toLocaleString("en-US") + " kg";
    }
    function updateCup() {
      const s = cup();
      vehicle.innerHTML = options(
        s.vehicles.map((i) => [i, carName(i)]),
        selected,
      );
      panel.querySelector("#calendarTitle").textContent =
        s.rounds.length + " stages · " + s.km.toFixed(2) + " km";
      panel.querySelector("#calendar").innerHTML = calendar(s, 0);
      updateCar();
    }
    function enter() {
      const selection = [cup().id, Number(vehicle.value), level.value];
      function confirm() {
        brief(store.start(...selection, undefined, manual));
      }
      if (store.active && !store.active.complete) {
        show(
          "REPLACE SEASON?",
          `<p>Starting ${cup().name} will replace your unfinished ${store.active.season.name} season. Driver records and achievements stay saved.</p>`,
          [
            ["Replace season", confirm],
            ["Keep current season", hub],
          ],
          hub,
        );
      } else confirm();
    }
    era.onchange = updateCup;
    vehicle.onchange = updateCar;
    updateCup();
  }

  function brief(active = store.active) {
    if (active.complete) return results(active, false);
    if (active.state === "service") return service(active, false);
    const info = active.next;
    const panel = show(
      seasonName(active.season).toUpperCase(),
      raceStrip({ ...info, vehicle: active.vehicle }, currentStage(active)) +
        `<div class="eventMetrics">
       <div><small>Fastest rival</small><strong>${format(active.target)}</strong></div>
       <div><small>Rivals</small><strong>${active.difficulty}</strong></div>
       <div><small>Season rank</small><strong>${active.index ? "P" + position(active).rank : "—"}</strong></div>
       </div>
       ${stageSetup(active)}
       ${saveNote(store)}<details><summary>Season calendar</summary>${calendar(active.season, active.index)}</details>
       ${active.index ? `<details><summary>Current standings</summary>${table(active.standings, true)}</details>` : ""}${statusLine}`,
      [
        ["Start stage", () => start(active, panel)],
        ["Back", hub],
      ],
      hub,
      "briefPanel",
    );
    bindSetup(panel, active);
  }

  function start(active, panel) {
    if (!active.next || active.state !== "stage") {
      status(panel, "This stage is no longer available.");
      return;
    }
    launch(
      {
        ...active.next,
        vehicle: active.vehicle,
        manual: active.manual,
        tires: active.tires,
      },
      null,
      active,
    );
  }

  function service(active, live) {
    const next = active.next;

    const back = () => results(active, live);
    const panel = show(
      "SERVICE PARK",
      raceStrip({ ...next, vehicle: active.vehicle }, currentStage(active)) +
        `<div class="serviceArea"></div>${stageSetup(active)}<p class="quiet">Fastest rival ${format(active.target)} · Repairs use workshop minutes. Your stage times stay unchanged.</p>${saveNote(store)}${statusLine}`,
      [
        [
          `Start SS ${active.index + 1}`,
          () => {
            active.depart();
            start(active, panel);
          },
        ],
        ["Standings", back],
        ["Save & exit", home],
      ],
      back,
      "parkPanel",
    );
    bindSetup(panel, active);
    mountService(
      panel.querySelector(".serviceArea"),
      active.wear,
      (plan) => {
        active.queueRepairs(
          plan.rows.filter((row) => row.chosen).map((row) => row.key),
        );
        if (!store.saved)
          status(
            panel,
            "Repairs are in memory only. Browser storage is unavailable or another tab changed this season.",
          );
      },
      20,
      active.queuedRepairs,
    );
  }

  function results(active, live = true) {
    const last = active.last;
    const rank = position(active);
    const final = active.complete;
    const heading = final
      ? rank.rank === 1
        ? "SEASON CHAMPION"
        : "SEASON FINISH"
      : "STAGE FINISH";
    const title = stageInfo(last.stage, last.variant, last.reverse);
    const buttons = [];
    if (!final) buttons.push(["Service park", () => service(active, live)]);
    if (live) buttons.push(["Watch replay", watch]);
    buttons.push([
      final ? "Events" : "Save & exit",
      final
        ? async () => {
            await home();
            hub();
          }
        : home,
    ]);
    const panel = show(
      heading,
      `<p class="seasonLine">${active.season.name} · SS ${active.index}/${active.rounds.length} · ${title.country} · ${title.name}</p>
      <div class="eventMetrics">
      <div><small>Stage · P${last.rank}</small><strong>${format(last.elapsed)}</strong></div>
      <div><small>Points</small><strong>+${last.points}</strong></div>
      <div><small>Season · P${rank.rank}</small><strong>${rank.points} pts</strong></div>
      </div>
      ${last.splits ? `<details class="stageSplits"><summary>Sector times vs ${last.order.find((r) => !r.player).name}</summary>${sectorGrid(last.splits.sectors, last.splits.targets)}</details>` : ""}
      ${last.earned.length ? `<p class="success">✓ ${earned(last.earned)}</p>` : ""}
      ${saveNote(store)}
      <nav class="standTabs" aria-label="Results">
        <button data-stage>Stage order</button>
        <button data-standings>Season standings</button>
      </nav><div class="standingsArea"></div>
      <p class="quiet">${last.penalties ? "+ " + last.penalties + " s in reset penalties included. " : ""}Points for first to eighth · 10, 8, 6, 5, 4, 3, 2, 1. Ties go to most wins, then lowest time.</p>`,
      buttons,
      home,
      "careerResults",
    );
    const stage = panel.querySelector("[data-stage]"),
      season = panel.querySelector("[data-standings]");
    function switchTable(overall) {
      stage.setAttribute("aria-pressed", String(!overall));
      season.setAttribute("aria-pressed", String(overall));
      panel.querySelector(".standingsArea").innerHTML = table(
        overall ? active.standings : last.order,
        overall,
      );
    }
    stage.onclick = () => switchTable(false);
    season.onclick = () => switchTable(true);
    switchTable(final);
  }
  return { store, setup, brief, results, profile };
}

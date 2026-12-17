import { createPrivateerUI } from "./privateer-ui.js";
import { createItinerary } from "./itinerary.js";
import { createLobbyUI } from "./lobby-ui.js";
import { createRoadEvents } from "./world-rally.js";
import { challenge, describeRace } from "./competition.js";
import { cars } from "./garage.js";
import { previewImage } from "./gallery.js";
import { createCareerUI } from "./career-ui.js";
import { hasDriverKey } from "./board-client.js";
import { createBoards } from "./board-ui.js";
import { createPanels, statusLine } from "./event-panel.js";

function card(id, top, title, detail, kind, index) {
  return `<button class="eventTile ${kind}" id="${id}">
    <img alt="" src="${previewImage(kind, index)}">
    <small>${top}</small><b>${title}</b><span>${detail}</span></button>`;
}

function challengeCard(race) {
  const { country, route, car, distance } = describeRace(race);
  const daily = race.kind === "daily";
  return card(
    race.kind + "Event",
    (daily ? "Daily" : "Weekly") + " · " + distance,
    country,
    route + "<br>" + car,
    "country",
    race.stage,
  );
}

export function createEvents({ dialog, select, launch, quick, home, watch }) {
  const { show, back } = createPanels(dialog);
  const sessionUI = { show, select, launch, hub, home, watch };
  const career = createCareerUI(sessionUI);
  const privateer = createPrivateerUI(sessionUI);
  const races = createBoards({ show, launch });
  const explorer = createRoadEvents({
    ...sessionUI,
    board: races.board,
  });
  const lobby = createLobbyUI(sessionUI);
  const builder = createItinerary({
    show,
    select,
    hub,
    startSeries: explorer.startSeries,
  });
  function close() {
    document.getElementById("modal").close();
  }
  function hub() {
    const setup = select();
    const day = challenge("daily"),
      week = challenge("weekly");
    const active = career.store.active;
    const ongoing = active && !active.complete;
    const careerAction = ongoing
      ? active.state === "service"
        ? "Resume service"
        : "Resume SS " + (active.index + 1)
      : "New season";
    const title = ongoing ? active.season.name : "Historic career";
    const event = card(
      "careerEvent",
      careerAction,
      title,
      ongoing
        ? cars[active.vehicle][0] + " · " + active.difficulty
        : "Four eras · 1975–2004",
      "vehicle",
      ongoing ? active.vehicle : 5,
    );
    const open = describeRace(setup);
    const panel = show(
      "EVENTS",
      `<div class="eventGrid">
      ${event}
      ${card("quickEvent", "10 stages", "Championship", open.car + " · " + open.weather, "vehicle", setup.vehicle)}
      ${challengeCard(day)}${challengeCard(week)}
    </div>
    <div class="eventLinks">
       ${active ? `<button id="manageCareer">${active.complete ? "Season results" : "New season"}</button>` : ""}
       <button id="driverProfile">Driver record</button>
       <button id="stageScores">Leaderboard <span>${open.country} · ${open.route}</span></button>
       ${hasDriverKey() ? '<button id="myTimes">My posted times</button>' : ""}
       <button id="explorerEvent">Stage explorer <span>World routes · Recce · Shakedown</span></button>
       <button id="privateerEvent">Privateer career</button>
       <button id="lobbyEvent">Live lobby</button>
       <button id="builderEvent">Rally builder</button>
       <button id="importRace">Load ghost file</button>
       <input hidden type="file" accept=".json,application/json" data-import>
    </div>${statusLine}`,
      [["Back", close]],
      close,
      "eventHome",
    );
    const bind = (id, fn) => {
      panel.querySelector("#" + id).onclick = fn;
    };
    bind("careerEvent", ongoing ? () => career.brief() : career.setup);
    bind("driverProfile", career.profile);
    if (active)
      bind(
        "manageCareer",
        active.complete ? () => career.brief() : career.setup,
      );
    bind("explorerEvent", explorer.open);
    bind("privateerEvent", privateer.open);
    bind("lobbyEvent", lobby.open);
    bind("builderEvent", builder);
    bind("quickEvent", quick);
    bind("dailyEvent", () => races.challengePage(day, hub));
    bind("weeklyEvent", () => races.challengePage(week, hub));
    bind("stageScores", () => races.board(setup, hub));
    if (panel.querySelector("#myTimes"))
      bind("myTimes", () => races.history(hub));
    bind("importRace", races.importPicker(panel, hub));
  }
  return {
    hub,
    back,
    editNotes: explorer.edit,
    sessionResults(session) {
      if (session.lobby) return lobby.results(session);
      if (session.privateer) return privateer.results(session);
      return career.results(session);
    },
    board: races.board,
  };
}

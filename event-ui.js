import { signedGap } from "./split-targets.js";
import { format } from "./timing.js";
import { stageChoices, previewRoute } from "./locations.js";
import { routeProfile } from "./preview.js";
import { recommendedTires, tireOptions } from "./physics.js";

const select = (name, id, choices, selected) =>
  `<label>${name}<select id="${id}">${choices.map((value) => `<option ${value === selected ? "selected" : ""}>${value}</option>`).join("")}</select></label>`;

function routeSummary(course) {
  return (
    (course.variant === 2 ? "Endurance · " : "") +
    course.km.toFixed(2) +
    " km · " +
    course.surface
  );
}

export function setupPanel(course, weather, time, manual, tires) {
  const routes = stageChoices(course.index).map(([name]) => name);
  return `<div class="summary"><span>${course.country}</span><span id="routeDistance">${routeSummary(course)}</span></div>
    ${routeProfile(course)}
    <div class="setupFields">
      ${select("Stage", "route", routes, routes[course.variant])}
      ${select("Direction", "direction", ["Forward", "Reverse"], course.reverse ? "Reverse" : "Forward")}
      ${select("Weather", "weather", ["Clear", "Rain", "Snow", "Fog", "Dynamic"], weather)}
      ${select("Time of day", "daylight", ["Day", "Dusk", "Night"], time)}
      ${select("Gearbox", "gearbox", ["Auto", "Manual"], manual ? "Manual" : "Auto")}
      ${select("Tires", "tires", tireOptions, tires)}
    </div>
    <p class="hint" id="setupHint" role="status"></p>`;
}

export function bindSetup(course) {
  const route = document.getElementById("route");
  const direction = document.getElementById("direction");
  const { index, surface } = course;
  route.onchange = direction.onchange = () => {
    const preview = previewRoute(
      index,
      route.selectedIndex,
      direction.value === "Reverse",
    );
    document.getElementById("routeDistance").textContent =
      routeSummary(preview);
    document.querySelector("#modal .profile").outerHTML = routeProfile(preview);
  };
  const weather = document.getElementById("weather");
  const gearbox = document.getElementById("gearbox");
  const tires = document.getElementById("tires");
  const hint = document.getElementById("setupHint");
  function refresh() {
    const best = recommendedTires(surface, weather.value);
    const tip =
      gearbox.value === "Manual"
        ? "Shift with Q/E, D-pad ↓/↑ or −/+."
        : "L for lights, V for wipers.";
    const fit = tires.value === "Auto" ? "fitted automatically" : "recommended";
    hint.textContent = `${best} tires ${fit}.\n${tip}`;
  }
  for (const field of [weather, gearbox, tires]) field.onchange = refresh;
  refresh();
}

export function standings(rally, stages) {
  return `<ol class="rounds">${stages
    .map(([country, name, , km], i) => {
      const row = rally.results[i];
      return `<li class="${i === rally.results.length ? "upcoming" : ""}">
      <span class="rank">${String(i + 1).padStart(2, "0")}</span><div>${country}<small>${name}</small></div>
      <div>${row ? format(row.elapsed + row.service) : km.toFixed(2) + " km"}
      ${row ? `<small>Penalty +${row.penalties}s · Service +${row.service}s</small>` : ""}</div></li>`;
    })
    .join("")}</ol>
    <div class="summary"><span>${rally.complete ? "Final time" : "Total time"}</span><strong>${format(rally.total)}</strong></div>`;
}

export function sectorGrid(sectors, targets) {
  return `<div class="sectorGrid">${sectors
    .map((time, i) => {
      const goal = targets && targets[i] - (targets[i - 1] ?? 0);
      const delta = time - goal;
      const change = targets
        ? `<span class="sectorGap" data-delta="${Math.abs(delta) < 0.005 ? "level" : delta < 0 ? "ahead" : "behind"}">${signedGap(delta)} s</span>`
        : "";
      return `<div><small>S${i + 1}</small>${format(time)}${change}</div>`;
    })
    .join("")}</div>`;
}
export function resultsPanel(clock, damage, targets) {
  return `<div class="summary"><span>Time <strong>${format(clock.elapsed)}</strong></span>
   <span>Best <strong>${format(clock.best)}</strong></span></div>
   ${sectorGrid(clock.sectors, targets)}
   <p class="hint">Reset penalties +${clock.penalties}s included · Damage ${damage === null ? "off" : Math.ceil(damage * 100) + "%"}</p>`;
}

export const preferences = `
<div class="languageRow">
<label>Language<select id="language" aria-label="Language">
<option value="en" lang="en">English</option>
<option value="de" lang="de">Deutsch</option>
<option value="es" lang="es">Español</option>
</select></label><small>Co-driver voice stays in English.</small>
</div>
<div class="preferenceGroups">
<fieldset><legend>Car and controls</legend>
<label>Vehicle damage <input type="checkbox" id="damageEnabled"></label>
<label>Personal best ghost <input type="checkbox" id="ghost"></label>
<label>Steering dead zone <output id="steerPercent"></output><input aria-label="Steering dead zone" type="range" min="0" max="40" id="steerZone"></label>
<label>Trigger dead zone <output id="brakePercent"></output><input aria-label="Trigger dead zone" type="range" min="0" max="40" id="pedalZone"></label>
</fieldset>
<fieldset><legend>Sound and co-driver</legend>
<label>Engine sound <input type="checkbox" id="sound"></label>
<label>Spoken pace notes <input type="checkbox" id="spoken"></label>
<label>Call ahead <output id="leadSeconds"></output><input aria-label="Pace note lead time" type="range" min="1.5" max="5.5" step="0.5" id="noteLead"></label>
<label>Next two notes <input type="checkbox" id="nextNotes"></label>
</fieldset>
<fieldset><legend>Cockpit</legend>
<label>Cockpit FOV <output id="degrees"></output><input aria-label="Cockpit field of view" type="range" min="55" max="95" id="fov"></label>
<label>Driver hands <input type="checkbox" id="showHands"></label>
<label>Seat height <output id="heightCm"></output><input aria-label="Seat height" type="range" min="-5" max="5" id="seatHeight"></label>
<label>Seat forward <output id="reachCm"></output><input aria-label="Seat forward" type="range" min="-8" max="8" id="seatReach"></label>
</fieldset>
</div>
<p class="hint">Use WASD or arrows. Hold brake to reverse. In manual, Q shifts down and E shifts up. Space pulls the handbrake. R resets with a 3 s penalty. C changes camera, L toggles lights and V toggles wipers. Lower pace note numbers mean tighter corners.</p>
<details><summary>Controller layout</summary>
<p>Left stick steers. RT accelerates, LT brakes. Use D-pad up and down to shift in manual. A pulls the handbrake, X changes camera, Y resets, LB toggles lights, RB toggles wipers and Start pauses.</p>
<p>In menus use D-pad up for countries, down for the garage and left or right to change country. Use bumpers to change car, X for setup, Y for Events, A to confirm and B to go back.</p>
</details>`;

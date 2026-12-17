import { format } from "./timing.js";
import { routeProfile } from "./preview.js";

const select = (name, id, choices, selected) =>
  `<label>${name}<select id="${id}">${choices.map((value) => `<option ${value === selected ? "selected" : ""}>${value}</option>`).join("")}</select></label>`;

export function setupPanel(course, stage, weather, time) {
  return `<div class="summary"><span>${stage[1]}</span><span>${stage[3].toFixed(2)} km · ${stage[2]}</span></div>
    ${routeProfile(course)}
    ${select("Weather", "weather", ["Clear", "Rain", "Snow", "Fog"], weather)}
    ${select("Time of day", "daylight", ["Day", "Dusk", "Night"], time)}
    <p class="hint">Rain and snow reduce grip. Use L for headlights and V for wipers.</p>`;
}

export function standings(rally, stages) {
  return `<ol class="rounds">${stages
    .map(([country, name, , km], i) => {
      const row = rally.results[i];
      return `<li class="${i === rally.results.length ? "upcoming" : ""}">
      <span class="rank">0${i + 1}</span><div>${country}<small>${name}</small></div>
      <div>${row ? format(row.elapsed + row.service) : km.toFixed(2) + " km"}
      ${row ? `<small>Penalty +${row.penalties}s · Service +${row.service}s</small>` : ""}</div></li>`;
    })
    .join("")}</ol>
    <div class="summary"><span>${rally.complete ? "Final time" : "Total time"}</span><strong>${format(rally.total)}</strong></div>`;
}

export function resultsPanel(clock, damage) {
  return `<div class="summary"><span>Time <strong>${format(clock.elapsed)}</strong></span>
   <span>Best <strong>${format(clock.best)}</strong></span></div>
   <div class="sectorGrid">${clock.sectors.map((time, i) => `<div><small>S${i + 1}</small>${format(time)}</div>`).join("")}</div>
   <p class="hint">Reset penalties +${clock.penalties}s included · Damage ${damage === null ? "off" : Math.ceil(damage * 100) + "%"}</p>`;
}

export const preferences = `
<label>Vehicle damage <input type="checkbox" id="damageEnabled"></label>
<label>Engine sound <input type="checkbox" id="sound"></label>
<label>Spoken pace notes <input type="checkbox" id="spoken"></label>
<label>Personal best ghost <input type="checkbox" id="ghost"></label>
<label>Cockpit FOV <output id="degrees"></output><input aria-label="Cockpit field of view" type="range" min="55" max="95" id="fov"></label>
<label>Steering dead zone <output id="steerPercent"></output><input aria-label="Steering dead zone" type="range" min="0" max="40" id="steerZone"></label>
<label>Trigger dead zone <output id="brakePercent"></output><input aria-label="Trigger dead zone" type="range" min="0" max="40" id="pedalZone"></label>
<p class="hint">Use WASD or arrows. Hold brake to reverse. Space pulls the handbrake. R resets with a 3 s penalty. C changes camera, L toggles lights and V toggles wipers. Lower pace note numbers mean tighter corners.</p>
<details><summary>Controller layout</summary>
<p>Left stick steers. RT accelerates, LT brakes. A pulls the handbrake, X changes camera, Y resets, LB toggles lights, RB toggles wipers and Start pauses.</p>
<p>In menus use the D-pad to select stages or options, bumpers to change car, X for setup, Y for championship, A to confirm and B to go back.</p>
</details>`;

import { stock } from "./running-gear.js";

const fields = [
  ["springs", "Springs", 70, 135, 5, "Soft", "Firm"],
  ["damping", "Damping", 70, 135, 5, "Free", "Controlled"],
  ["gearing", "Final drive", 85, 115, 1, "Top speed", "Acceleration"],
  ["lock", "Differential lock", 0, 100, 5, "Open", "Locked"],
  ["bias", "Front brake bias", 50, 75, 1, "More rear", "More front"],
  ["pressure", "Cold pressure", 150, 240, 5, "Lower", "Higher"],
];
const key = (vehicle) => "rallye-tune-1-" + vehicle;
const saved = new Map();
const display = (name, value) => value + (name === "pressure" ? " kPa" : "%");

export function readTune(vehicle, event = "open") {
  if (event !== "open") return stock;
  if (saved.has(vehicle)) return saved.get(vehicle);
  const tune = { ...stock };
  try {
    const data = JSON.parse(localStorage.getItem(key(vehicle)));
    for (const [name, , min, max, step] of fields) {
      const value = data?.[name];
      if (
        Number.isFinite(value) &&
        value >= min &&
        value <= max &&
        (value - min) % step === 0
      )
        tune[name] = value;
    }
  } catch {}
  return tune;
}

export function setupSheet(vehicle, name) {
  const tune = readTune(vehicle);
  return `<details class="tune"><summary>Car setup <span>${name}</span></summary>
  <div class="tuneGrid">${fields
    .map(
      ([id, label, min, max, step, low, high]) => `
    <label>${label}<output for="tune-${id}">${display(id, tune[id])}</output>
    <input id="tune-${id}" aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" value="${tune[id]}">
    <small>${low}</small><small>${high}</small></label>`,
    )
    .join("")}</div>
    <div class="tuneFooter"><span>Saved per car. Daily and weekly challenges use factory settings.</span>
    <button type="button" id="factoryTune">Restore defaults</button></div></details>`;
}

export function bindTune(vehicle) {
  const draft = { ...readTune(vehicle) };
  const controls = fields.map(([name]) => {
    const input = document.getElementById("tune-" + name);
    input.oninput = () => {
      draft[name] = input.valueAsNumber;
      input.previousElementSibling.textContent = display(name, draft[name]);
    };
    return { input, name };
  });
  document.getElementById("factoryTune").onclick = () => {
    for (const { input, name } of controls) {
      input.value = stock[name];
      input.oninput();
    }
  };
  return () => {
    saved.set(vehicle, draft);
    try {
      localStorage.setItem(key(vehicle), JSON.stringify(draft));
    } catch {}
  };
}

export function thermalWarning(body) {
  if (body.corners.some((w) => w.fade > 0.04)) return "Brake fade";
  if (body.corners.some((w) => w.tireTemp > 105)) return "Hot tires";
  return "";
}

export function wheelReport(body) {
  const wheels = [...body.corners].sort(
    (a, b) => Math.sign(a.z) - Math.sign(b.z) || a.x - b.x,
  );
  return `<details class="wheelReport"><summary>Wheel telemetry <span>${body.compound} tires</span></summary>
    <table><thead><tr><th>Wheel</th><th>Tire</th><th>Pressure</th><th>Brake</th><th>Slip</th></tr></thead>
    <tbody>${wheels
      .map(
        (w, i) => `<tr><th>${["FL", "FR", "RL", "RR"][i]}</th>
    <td>${Math.round(w.tireTemp)}°</td><td>${Math.round(w.pressure)}</td>
    <td class="${w.fade > 0.04 ? "fading" : ""}">${Math.round(w.brakeTemp)}°</td>
    <td>${Math.round(w.slipRatio * 100)}%</td></tr>`,
      )
      .join("")}</tbody></table>
    <small>Temperatures in °C · Pressure in kPa · Longitudinal slip</small>
    </details>`;
}

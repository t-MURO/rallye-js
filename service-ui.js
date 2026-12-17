import { translate } from "./language.js";
import { planService } from "./service.js";
import "./service.css";

// Each toggle queues or removes one complete repair. Keep the same DOM
// elements as the budget changes so focus survives keyboard/gamepad input.
export function mountService(
  container,
  snapshot,
  onChange,
  budget = 20,
  queued = [],
) {
  const initial = planService(snapshot, [], budget);
  const selected = new Set(queued);
  const panel = document.createElement("section");
  panel.className = "servicePark";
  panel.setAttribute("aria-label", "Service work");
  panel.innerHTML = `
    <div class="serviceTime">
      <span>Service time</span><output aria-live="polite" aria-atomic="true"></output>
    </div>
    <div class="serviceTrack" aria-hidden="true"><i></i></div>
    <div class="serviceList" role="group" aria-label="Select repairs"></div>
    <p class="serviceHint"></p>`;
  const header = panel.querySelector("output");
  const hint = panel.querySelector(".serviceHint");
  const time = panel.querySelector(".serviceTrack i");
  const list = panel.querySelector(".serviceList");
  const buttons = new Map();
  for (const { key, label, effect } of initial.rows) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.repair = key;
    button.innerHTML = `
      <span class="serviceCheck" aria-hidden="true"></span>
      <span class="serviceName">${label}<small>${effect}</small></span>
      <span class="serviceState"><span></span><i></i></span>
      <span class="serviceCost"></span>`;
    button.addEventListener("click", () => {
      if (selected.has(key)) selected.delete(key);
      else selected.add(key);
      refresh();
    });
    buttons.set(key, button);
    list.append(button);
  }

  function refresh() {
    const plan = planService(initial.wear, selected, budget);
    const total = plan.cost + plan.remaining;
    header.textContent = plan.remaining + " of " + total + " min left";
    time.style.width = (total ? (100 * plan.cost) / total : 0) + "%";
    let blocked = false;
    for (const row of plan.rows) {
      const { key, label, effect, chosen, minutes, value } = row;
      const button = buttons.get(key);
      const full = minutes === 0;
      const over = !chosen && minutes > plan.remaining;
      const wear = Math.ceil(100 * value);
      const status = full
        ? "Good"
        : wear + "% " + (key === "damage" ? "damage" : "worn");
      const cost = full ? "—" : minutes + " min";
      blocked ||= over;
      button.disabled = full || over;
      button.dataset.severity =
        value >= 0.9 ? "critical" : value >= 0.55 ? "high" : "normal";
      button.setAttribute("aria-pressed", String(chosen));
      button.setAttribute(
        "aria-label",
        [label, status, effect, cost, over ? "Not enough time" : ""]
          .filter(Boolean)
          .map((part) => translate(part))
          .join(", "),
      );
      button.querySelector(".serviceCheck").textContent = chosen ? "✓" : "";
      button.querySelector(".serviceState span").textContent = chosen
        ? wear + "% → 0%"
        : status;
      button
        .querySelector(".serviceState i")
        .style.setProperty("--wear", wear + "%");
      button.querySelector(".serviceCost").textContent = cost;
    }
    if (blocked && plan.cost)
      hint.textContent = "Deselect work to free up time.";
    else if (!plan.rows.some((row) => row.minutes))
      hint.textContent = "No repairs needed.";
    else if (
      blocked &&
      !plan.rows.some((row) => row.minutes && row.minutes <= plan.remaining)
    )
      hint.textContent = "No repairs fit the available time.";
    else
      hint.textContent = "Select repairs to restore parts to full condition.";
    onChange(plan);
  }
  container.replaceChildren(panel);
  refresh();
}

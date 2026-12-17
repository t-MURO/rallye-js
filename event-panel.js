import { stageInfo } from "./locations.js";
import { describeRace } from "./competition.js";
import { previewImage, flag } from "./gallery.js";
import { format } from "./timing.js";
import { revealEventControl } from "./event-navigation.js";
import "./competition.css";

export const $ = (id) => document.getElementById(id);
export const escapeText = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const rowNumber = (i) => String(i).padStart(2, "0");
export const ghostTime = (run) => format(run.timeMs / 1000);
export const status = (panel, text) => {
  const label = panel.querySelector("[role=status]");
  if (label) label.textContent = text;
};
export const statusLine =
  '<p class="notice" role="status" aria-live="polite"></p>';
export const seasonName = (cup) => cup.name + " · " + cup.era;
export function raceStrip(setup, heading = "Stage") {
  const { country, route, distance, car, weather } = describeRace(setup);
  const region = stageInfo(setup.stage, setup.variant).character.flag;
  const image =
    setup.variant === 3
      ? previewImage("vehicle", setup.vehicle)
      : previewImage("country", setup.stage);
  return `<div class="raceStrip">
    <img alt="" src="${image}">
    <div><small>${heading} · ${distance}</small>
    <b>${flag(region)} ${country} <i>/</i> ${route}</b><span>${car} · ${weather}</span></div>
  </div>`;
}

export function createPanels(dialog) {
  let cancel;
  // On Back, return to the tile or action that opened the child panel.
  const origins = new Map();
  function show(title, html, actions, back, theme = "") {
    const modal = $("modal");
    if (!modal.open) origins.clear();
    const buttons = actions
      .map(
        ([label], i) =>
          `<button type="button" data-action="${i}">${label}</button>`,
      )
      .join("");
    dialog(
      title,
      `<section class="eventPanel ${theme}">${html}
      <div class="eventActions">${buttons}</div>
    </section>`,
      [],
    );
    cancel = back;
    const panel = modal.querySelector(".eventPanel");
    const previous = origins.get(title);
    if (theme === "eventHome") origins.clear();
    // Service jobs, standings and form choices are populated by the caller
    // immediately after show(). Wait for that work before choosing focus.
    queueMicrotask(() => {
      if (!panel.isConnected || !modal.open) return;
      const safe = [
        "REPLACE SEASON?",
        "REMOVE TIME",
        "RESTORE CAREER?",
      ].includes(title);
      const field =
        (safe && panel.querySelector('[data-action="1"]')) ||
        (previous && panel.querySelector(previous)) ||
        (theme === "briefPanel" && panel.querySelector('[data-action="0"]')) ||
        panel.querySelector(
          'input[type="text"], select, .eventTile, [data-repair]:enabled, .standTabs [aria-pressed="true"], [data-share]',
        ) ||
        panel.querySelector("button:enabled");
      field?.focus({ preventScroll: true });
      if (field) revealEventControl(modal, field);
    });
    panel.addEventListener("focusin", ({ target }) => {
      if (target.matches(":focus-visible"))
        queueMicrotask(() => revealEventControl(modal, target));
    });
    panel.addEventListener(
      "click",
      (event) => {
        const button = event.target.closest("button");
        if (button?.id) origins.set(title, "#" + button.id);
        else if (button?.dataset.action)
          origins.set(title, '[data-action="' + button.dataset.action + '"]');
      },
      true,
    );
    for (const b of panel.querySelectorAll("[data-action]"))
      b.onclick = actions[Number(b.dataset.action)][1];
    return panel;
  }
  function back() {
    if (!$("modal").querySelector(".eventPanel") || !cancel) return false;
    cancel();
    return true;
  }
  return { show, back };
}

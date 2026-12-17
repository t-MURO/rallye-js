import { cars } from "./garage.js";
import { drivetrains } from "./drivetrain.js";
import { stages, stageChoices } from "./locations.js";
import { flagStrips } from "./crowd-flags.js";
import "./gallery.css";

const photos = import.meta.glob("./previews/*.webp", {
  eager: true,
  query: "?inline",
  import: "default",
});
export function previewImage(kind, index) {
  return photos["./previews/" + kind + "-" + index + ".webp"];
}
export function flag(index) {
  return `<svg class="nation" viewBox="0 0 300 200" shape-rendering="crispEdges" aria-hidden="true">${flagStrips(
    index,
  )
    .map(
      ([l, r, t, b, color]) =>
        `<rect x="${300 * l}" y="${200 * t}" width="${300 * (r - l)}" height="${200 * (b - t)}" fill="#${color.toString(16).padStart(6, "0")}"/>`,
    )
    .join("")}</svg>`;
}
const tile = (
  kind,
  i,
  active,
  body,
) => `<button type="button" class="tile" data-entry="${i}" aria-pressed="${active === i}">
<img alt="" src="${previewImage(kind, i)}" draggable="false">${body}</button>`;

function garage(active) {
  const groups = ["All", "Group 4", "Group B", "Group A", "WRC"];
  const filters = groups
    .map(
      (name, i) =>
        `<button type="button" data-class="${name.toUpperCase()}" aria-pressed="${!i}">${name}</button>`,
    )
    .join("");
  const order = cars.map((_, i) => i).sort((a, b) => cars[a][1] - cars[b][1]);
  const cards = order.map((i) => {
    const [name, year, hp, , , , group] = cars[i];
    const spec = drivetrains[i];
    return tile(
      "vehicle",
      i,
      active,
      `
      <small>${year} · ${group}</small>
      <b>${name}</b>
      <span>${hp} hp · ${spec.frontShare === 0 ? "RWD" : "AWD"} · ${spec.gears.length}-speed</span>`,
    );
  });
  return `<div class="filters" aria-label="Vehicle class">${filters}</div>
    <div class="gallery vehicles">${cards.join("")}</div>`;
}

function countries(active) {
  return `<div class="gallery destinations">${stages
    .map(([country, , surface], i) => {
      const routes = stageChoices(i);
      const distances = routes.map(([, km]) => km);
      return tile(
        "country",
        i,
        active,
        `
      ${flag(i)}
      <b>${country}</b>
      <span>${surface} · ${routes.length} stages</span>
      <span>${Math.min(...distances).toFixed(2)} – ${Math.max(...distances).toFixed(2)} km</span>`,
      );
    })
    .join("")}</div>`;
}

export function openGallery(dialog, kind, active, select) {
  const modal = document.getElementById("modal");
  const vehicles = kind === "vehicle";
  dialog(
    vehicles ? "GARAGE" : "COUNTRIES",
    vehicles ? garage(active) : countries(active),
    [["Back", () => modal.close()]],
  );
  const tiles = modal.querySelectorAll(".tile");
  for (const tile of tiles)
    tile.onclick = () => {
      modal.close();
      select(Number(tile.dataset.entry));
    };
  const filters = modal.querySelectorAll("[data-class]");
  for (const filter of filters)
    filter.onclick = () => {
      const group = filter.dataset.class;
      for (const f of filters) f.setAttribute("aria-pressed", f === filter);
      for (const tile of tiles)
        tile.hidden = group !== "ALL" && cars[tile.dataset.entry][6] !== group;
      modal.querySelector(".gallery").scrollTop = 0;
    };
  const current = modal.querySelector('.tile[aria-pressed="true"]');
  current?.focus({ preventScroll: true });
  if (
    current &&
    current.getBoundingClientRect().bottom >
      modal.getBoundingClientRect().bottom
  )
    current.scrollIntoView({ block: "center" });
}

// Share arrow-key navigation with controller D-pad input in the grids.
// Respect CSS reflow, including filtering and landscape phones.
export function moveInGallery(current, key) {
  const filters = current?.closest?.(".filters");
  if (filters) {
    const target = {
      ArrowLeft: current.previousElementSibling,
      ArrowRight: current.nextElementSibling,
      ArrowDown: filters.nextElementSibling.querySelector(
        ".tile:not([hidden])",
      ),
    }[key];
    if (!target) return false;
    target.focus();
    return true;
  }
  const grid = current?.closest?.(".gallery");
  if (!grid) return false;
  const items = Array.from(grid.querySelectorAll(".tile:not([hidden])"));
  const at = items.indexOf(current);
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const step = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
  }[key];
  if (!step) return false;
  const target =
    items[at + step] ??
    (step < 0
      ? grid.previousElementSibling?.querySelector('[aria-pressed="true"]')
      : grid.nextElementSibling);
  if (!target) return false;
  target.focus();
  return true;
}

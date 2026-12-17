import { cars } from "./garage.js";
import { stageInfo } from "./locations.js";

export const difficulties = Object.freeze(["Easy", "Club", "Expert"]);
export const points = Object.freeze([10, 8, 6, 5, 4, 3, 2, 1]);

function round(
  stage,
  variant = 0,
  reverse = false,
  conditions = "Clear",
  daylight = "Day",
) {
  return Object.freeze({ stage, variant, reverse, conditions, daylight });
}

function season(id, name, era, category, rounds) {
  const vehicles = cars.flatMap((car, index) =>
    car[6] === category ? [index] : [],
  );
  const metres = rounds.reduce(
    (sum, r) => sum + stageInfo(r.stage, r.variant).len,
    0,
  );
  return Object.freeze({
    id,
    name,
    era,
    category,
    vehicles: Object.freeze(vehicles),
    rounds: Object.freeze(rounds),
    km: metres / 1000,
  });
}

// Fictional calendars inspired by each era. A round is a single timed stage.
// The order within each cup is part of the career save format.
export const seasons = Object.freeze([
  season("group4", "Group 4", "1975", "GROUP 4", [
    round(1),
    round(2, 0, false, "Snow"),
    round(3, 0, false, "Clear", "Dusk"),
    round(4),
    round(0, 1, true),
    round(8, 0, false, "Dynamic", "Dusk"),
  ]),
  season("groupb", "Group B", "1983–86", "GROUP B", [
    round(1, 0, true, "Clear", "Dusk"),
    round(2, 1, false, "Snow"),
    round(5),
    round(4, 0, true),
    round(0, 1, true, "Dynamic"),
    round(8, 1, false, "Clear", "Night"),
    round(7, 2, false, "Dynamic", "Dusk"),
  ]),
  season("groupa", "Group A", "1992–99", "GROUP A", [
    round(1, 1),
    round(2, 0, true, "Snow", "Dusk"),
    round(5, 1, false, "Fog"),
    round(3, 1),
    round(4, 1, false, "Clear", "Dusk"),
    round(0, 2, true, "Dynamic"),
    round(8, 0, true, "Clear", "Night"),
    round(7, 1, false, "Rain"),
  ]),
  season("wrc", "World Rally Cars", "1997–2004", "WRC", [
    round(1, 0, false, "Dynamic"),
    round(2, 1, false, "Snow"),
    round(5, 0, true, "Clear", "Dusk"),
    round(3, 0, false, "Dynamic"),
    round(4, 1, true),
    round(0, 0, true, "Clear", "Dusk"),
    round(9, 1, false, "Rain"),
    round(6, 1, false, "Fog"),
    round(7, 1, false, "Rain", "Night"),
    round(8, 2, false, "Dynamic", "Dusk"),
  ]),
]);

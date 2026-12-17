import { cars } from "./garage.js";
import { stages, stageChoices, stageInfo, worldStages } from "./locations.js";

const day = 86_400_000;
const climates = ["Clear", "Rain", "Snow", "Fog", "Dynamic"];
const times = ["Day", "Dusk", "Night"];
const dateLabel = (t) => new Date(t).toISOString().slice(0, 10);

// Monday at 00:00 UTC is the weekly boundary. Rotate through the full
// garage and mix surfaces independently of the player's saved selections.
export function challenge(kind, now = Date.now()) {
  const weekly = kind === "weekly";
  if (!weekly && kind !== "daily") throw new Error("Unknown challenge");
  const period = weekly ? 7 * day : day;
  const offset = weekly ? 3 * day : 0;
  const slot = Math.floor((+now + offset) / period);
  const from = slot * period - offset;
  const stage =
    (slot * 7 + Math.floor(slot / stages.length) + (weekly ? 3 : 1)) %
    stages.length;
  const variant = weekly ? 2 : (slot + Math.floor(slot / 5)) % 2;
  const vehicle = (slot * 7 + (weekly ? 6 : 1)) % cars.length;
  let seed = (slot + (weekly ? 5011 : 101)) >>> 0;
  function pick(options) {
    seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
    seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b);
    seed = (seed ^ (seed >>> 16)) >>> 0;
    return options[seed % options.length];
  }
  const reverse = pick([false, true]);
  const conditions = pick(
    stage === 2
      ? ["Snow", "Clear", "Dynamic", "Fog"]
      : ["Clear", "Rain", "Dynamic", "Dynamic", "Fog", "Clear"],
  );
  const daylight = pick(["Day", "Day", "Dusk", "Night"]);
  return {
    event: kind + "-" + dateLabel(from),
    kind,
    from,
    until: from + period,
    stage,
    variant,
    reverse,
    vehicle,
    conditions,
    daylight,
    tires: "Auto",
  };
}

export function validSetup(setup) {
  const { stage, variant, reverse, vehicle, conditions, daylight } =
    setup ?? {};
  return (
    Number.isInteger(stage) &&
    !!stages[stage] &&
    Number.isInteger(variant) &&
    (variant === 3 ? !!worldStages[stage] : !!stageChoices(stage)[variant]) &&
    typeof reverse === "boolean" &&
    Number.isInteger(vehicle) &&
    !!cars[vehicle] &&
    climates.includes(conditions) &&
    times.includes(daylight)
  );
}

export function boardId(setup) {
  if (setup.event && setup.event !== "open") return setup.event;
  const { stage, variant, reverse, vehicle, conditions, daylight } = setup;
  return [
    "open",
    stage,
    variant,
    reverse ? "r" : "f",
    vehicle,
    conditions,
    daylight,
  ].join("-");
}

export function boardSetup(id) {
  if (typeof id !== "string" || id.length > 65) return null;
  const dated = id.match(/^(daily|weekly)-(\d{4}-\d{2}-\d{2})$/);
  if (dated) {
    const t = Date.parse(dated[2] + "T00:00:00Z");
    if (!Number.isFinite(t) || t < 0) return null;
    const event = challenge(dated[1], t);
    return event.event === id ? event : null;
  }
  const [, stage, variant, way, vehicle, conditions, daylight] = id.split("-");
  const result = {
    event: "open",
    stage: Number(stage),
    variant: Number(variant),
    reverse: way === "r",
    vehicle: Number(vehicle),
    conditions,
    daylight,
  };
  return validSetup(result) && boardId(result) === id ? result : null;
}

export function describeRace(setup) {
  const { country, name, km } = stageInfo(
    setup.stage,
    setup.variant,
    setup.reverse,
  );
  return {
    country,
    route: name + (setup.reverse ? " · Reverse" : ""),
    distance: km.toFixed(2) + " km",
    car: cars[setup.vehicle][0],
    weather: setup.conditions + " · " + setup.daylight,
  };
}

export const fileLimit = 1_100_000;
export function driverName(value) {
  if (typeof value !== "string") return "";
  const name = value.trim().normalize("NFC").replace(/ +/g, " ");
  return /^[\p{L}\p{N}][\p{L}\p{N} ._’-]{0,19}$/u.test(name) ? name : "";
}

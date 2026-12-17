import { cars } from "./garage.js";
import { jobs } from "./service.js";
import { seasons } from "./seasons.js";
import { simulateRivals, stageOrder } from "./rivals.js";

export const teamKey = "rallye-privateer-1";
export const budget = 12400;
export const kitPrice = 450;
export const stockLimit = 12;
export const crew = {
  mechanic: { name: "Liv Jensen", role: "Mechanic", cost: 3200 },
  navigator: { name: "Matteo Costa", role: "Co-driver", cost: 3600 },
};

// Each era is a three-stage series. Keep the order stable across releases.
// The corresponding historic season supplies weather, opponents and benchmarks.
const calendar = [
  [0, 1, 4],
  [2, 4, 5],
  [0, 3, 7],
  [3, 6, 8],
];
export const series = seasons.map((season, i) => ({
  ...season,
  rounds: calendar[i].map((index) => season.rounds[index]),
}));
const projects = [
  27800, 19400, 22400, 31500, 7200, 15300, 17200, 18400, 20100, 21100, 19600,
  20300, 26300, 29500, 30800,
];
const asFound = {
  tires: 0.57,
  suspension: 0.36,
  drivetrain: 0.28,
  engine: 0.41,
  damage: 0.24,
};
const labor = {
  tires: 225,
  suspension: 850,
  drivetrain: 1100,
  engine: 1650,
  damage: 610,
};
export const price = (vehicle, prepared) =>
  projects[vehicle] + (prepared ? 4700 : 0);
export const eraOf = (vehicle) =>
  series.findIndex((cup) => cup.vehicles.includes(vehicle));
export const makeOf = (vehicle) => cars[vehicle][0].split(" ")[0];
export const carCondition = (wear) =>
  1 - jobs.reduce((sum, { key }) => sum + wear[key], 0) / jobs.length;

function newTeam() {
  return {
    cash: budget,
    spares: 2,
    vehicle: null,
    garage: {},
    sponsor: null,
    factory: null,
    mechanic: false,
    navigator: false,
    ledger: [],
    records: series.map(() => ({
      starts: 0,
      wins: 0,
      best: [null, null, null],
    })),
  };
}

export const unlocked = (team) =>
  Math.min(series.length - 1, team.records.filter((r) => r.starts >= 3).length);
export const finishes = (team) =>
  team.records.reduce((n, r) => n + r.starts, 0);
export const podiums = (team) =>
  Object.values(team.garage).reduce((n, c) => n + c.podiums, 0);
export const sponsorOffers = [
  {
    id: "local",
    name: "Northline",
    terms: "€900 for every finish",
    eligible: (s) => finishes(s) >= 1,
  },
  {
    id: "pace",
    name: "Apex Timing",
    terms: "€2,400 for a podium",
    eligible: (s) => podiums(s) >= 1,
  },
];
export function makesAvailable(team) {
  const starts = new Map();
  for (const [index, entry] of Object.entries(team.garage)) {
    const make = makeOf(index);
    starts.set(make, (starts.get(make) ?? 0) + entry.starts);
  }
  return [...starts].filter(([, n]) => n >= 2).map(([make]) => make);
}
export function factorySupport(team) {
  return team.factory && makeOf(team.vehicle) === team.factory;
}

function check(ok, message = "Invalid team save") {
  if (!ok) throw new RangeError(message);
}
function natural(n) {
  return Number.isSafeInteger(n) && n >= 0;
}
function copyWear(wear) {
  return Object.fromEntries(
    jobs.map(({ key }) => {
      const value = wear?.[key];
      check(Number.isFinite(value) && value >= 0 && value <= 1);
      return [key, value];
    }),
  );
}

function readTeam(text) {
  const team = JSON.parse(text);
  check(
    natural(team.cash) && natural(team.spares) && team.spares <= stockLimit,
  );
  check(
    typeof team.mechanic === "boolean" && typeof team.navigator === "boolean",
  );
  check(Array.isArray(team.records) && team.records.length === series.length);
  for (const [i, r] of team.records.entries()) {
    check(natural(r.starts) && natural(r.wins) && r.wins <= r.starts);
    check(!r.starts || !i || team.records[i - 1].starts >= 3);
    check(Array.isArray(r.best) && r.best.length === 3);
    for (const [j, run] of r.best.entries()) {
      if (j >= r.starts) check(run === null);
      else {
        check(
          series[i].vehicles.includes(run.vehicle) && team.garage[run.vehicle],
        );
        check(
          Number.isFinite(run.elapsed) &&
            run.elapsed > 0 &&
            run.elapsed < 86400,
        );
        check(natural(run.rank) && run.rank >= 1 && run.rank <= 8);
      }
    }
  }
  check(natural(team.vehicle) && Object.hasOwn(team.garage, team.vehicle));
  let stages = 0;
  for (const [index, car] of Object.entries(team.garage)) {
    const era = eraOf(Number(index));
    check(String(Number(index)) === index && era >= 0 && era <= unlocked(team));
    check(
      natural(car.starts) && natural(car.podiums) && car.podiums <= car.starts,
    );
    check(
      typeof car.project === "boolean" && typeof car.restored === "boolean",
    );
    car.wear = copyWear(car.wear);
    stages += car.starts;
  }
  check(stages === finishes(team));
  check(team.factory === null || makesAvailable(team).includes(team.factory));
  check(
    team.sponsor === null ||
      sponsorOffers.some((s) => s.id === team.sponsor && s.eligible(team)),
  );
  check(
    Array.isArray(team.ledger) &&
      team.ledger.length <= 8 &&
      team.ledger.every(
        (row) =>
          Number.isSafeInteger(row.amount) &&
          typeof row.note === "string" &&
          row.note.length < 100,
      ),
  );
  return team;
}

export function estimateRepair(team, keys) {
  const car = team.garage[team.vehicle];
  const chosen = jobs.filter(
    ({ key }) => keys.includes(key) && car.wear[key] > 0,
  );
  const parts = Math.max(0, chosen.length - team.spares);
  const wages = chosen.reduce(
    (total, { key }) =>
      total +
      Math.ceil(
        (70 + labor[key] * car.wear[key]) *
          (team.mechanic ? 0.6 : 1) *
          (factorySupport(team) ? 0.8 : 1),
      ),
    0,
  );
  // A mobile supplier can deliver missing kits, at a premium over stocking up.
  return { chosen, parts, wages, total: wages + parts * (kitPrice + 200) };
}

export function nextStage(team) {
  const era = eraOf(team.vehicle);
  const cup = series[era];
  const record = team.records[era];
  const index = record.starts % cup.rounds.length;
  const rivals = simulateRivals(
    cup,
    index,
    era === 0 ? "Easy" : "Club",
    1985 + era,
  );
  return {
    era,
    cup,
    index,
    rivals,
    round: cup.rounds[index],
    target: Math.min(...rivals.map((r) => r.elapsed)),
    returning: record.starts >= 3,
  };
}

function settle(team, stage, elapsed, penalties, wear) {
  const { era, cup, index, rivals, returning } = stage;
  const vehicle = team.vehicle,
    car = team.garage[vehicle],
    record = team.records[era];
  const { rank } = stageOrder(cup, vehicle, { elapsed, rivals }).find(
    (row) => row.player,
  );
  const firstCup = record.starts === 2;
  const earnings = [
    ["Finish", (returning ? 2600 : 4700) + era * 1050],
    [
      "P" + rank + " prize",
      [3000, 2100, 1450, 900, 650, 450, 300, 150][rank - 1],
    ],
    ["Series complete", firstCup ? 3500 : 0],
    ["Northline", team.sponsor === "local" ? 900 : 0],
    ["Apex Timing", team.sponsor === "pace" && rank <= 3 ? 2400 : 0],
    [team.factory + " contract", factorySupport(team) ? 1200 : 0],
    [
      "Clean run with " + crew.navigator.name,
      team.navigator && penalties === 0 ? 950 : 0,
    ],
  ].filter(([, amount]) => amount);
  const income = earnings.reduce((n, [, amount]) => n + amount, 0);
  const pb = record.best[index];
  if (!pb || elapsed < pb.elapsed)
    record.best[index] = { vehicle, elapsed, rank };
  car.wear = copyWear(wear);
  car.starts++;
  if (rank <= 3) car.podiums++;
  record.starts++;
  if (rank === 1) record.wins++;
  if (team.mechanic && team.spares < stockLimit) team.spares++;
  return {
    rank,
    vehicle,
    elapsed,
    penalties,
    income,
    earnings,
    firstCup,
    personalBest: !pb || elapsed < pb.elapsed,
  };
}

export function createTeam(host = globalThis.window) {
  let team = newTeam(),
    storage,
    original = null,
    warning = "";
  try {
    storage = host?.localStorage ?? host;
    original = storage.getItem(teamKey);
    if (original !== null) team = readTeam(original);
  } catch {
    warning =
      original === null
        ? "Browser storage is unavailable. Progress lasts until you close this tab."
        : "Your saved team could not be read. Playing in memory keeps the original file safe.";
    storage = null;
  }

  // Commit a complete transaction or leave the old team untouched. Save the
  // result and purse together so refreshing after a replay cannot pay twice.
  function change(note, apply) {
    const draft = structuredClone(team);
    const amount = apply(draft);
    check(
      Number.isSafeInteger(amount) && draft.cash + amount >= 0,
      "Insufficient funds",
    );
    if (amount !== 0) {
      draft.cash += amount;
      draft.ledger.unshift({ note, amount });
      draft.ledger.length = Math.min(8, draft.ledger.length);
    }
    team = draft;
    if (!storage) return;
    try {
      if (storage.getItem(teamKey) !== original) {
        warning =
          "Another tab changed this team. Changes here are in memory only. Reload to use the saved team.";
        storage = null;
        return;
      }
      const text = JSON.stringify(team);
      storage.setItem(teamKey, text);
      original = text;
    } catch {
      warning = "Unable to save. Keep this tab open to retain your progress.";
    }
  }
  function requireCar() {
    check(team.vehicle !== null, "Buy a car first");
  }
  return {
    get state() {
      return structuredClone(team);
    },
    get warning() {
      return warning;
    },
    buy(vehicle, prepared = false) {
      const era = eraOf(vehicle);
      check(
        era >= 0 && era <= unlocked(team) && !team.garage[vehicle],
        "Car unavailable",
      );
      change(cars[vehicle][0], (draft) => {
        draft.vehicle = vehicle;
        draft.garage[vehicle] = {
          wear: prepared
            ? Object.fromEntries(jobs.map((j) => [j.key, 0]))
            : { ...asFound },
          project: !prepared,
          restored: false,
          starts: 0,
          podiums: 0,
        };
        return -price(vehicle, prepared);
      });
    },
    select(vehicle) {
      check(natural(vehicle) && team.garage[vehicle], "Car not owned");
      change("", (draft) => {
        draft.vehicle = vehicle;
        return 0;
      });
    },
    stock(count) {
      requireCar();
      check(
        natural(count) && count > 0 && team.spares + count <= stockLimit,
        "Check shelf capacity",
      );
      change(count === 1 ? "One spare kit" : count + " spare kits", (draft) => {
        draft.spares += count;
        return -kitPrice * count;
      });
    },
    repair(keys) {
      requireCar();
      const quote = estimateRepair(team, keys);
      check(quote.chosen.length > 0, "Select a worn part");
      change("Workshop · " + cars[team.vehicle][0], (draft) => {
        const car = draft.garage[draft.vehicle];
        draft.spares = Math.max(0, draft.spares - quote.chosen.length);
        for (const { key } of quote.chosen) car.wear[key] = 0;
        if (car.project && jobs.every(({ key }) => car.wear[key] === 0))
          car.restored = true;
        return -quote.total;
      });
    },
    hire(role) {
      requireCar();
      check(
        Object.hasOwn(crew, role) && !team[role],
        "Crew member unavailable",
      );
      change("Hire " + crew[role].name, (draft) => {
        draft[role] = true;
        return -crew[role].cost;
      });
    },
    signSponsor(id) {
      check(
        sponsorOffers.some((s) => s.id === id && s.eligible(team)),
        "Sponsor unavailable",
      );
      change("", (draft) => {
        draft.sponsor = id;
        return 0;
      });
    },
    signFactory(make) {
      check(makesAvailable(team).includes(make), "Factory unavailable");
      change("", (draft) => {
        draft.factory = make;
        return 0;
      });
    },
    entry() {
      requireCar();
      const stage = nextStage(team);
      const start = team;
      const session = {
        privateer: true,
        vehicle: team.vehicle,
        index: stage.index,
        rounds: stage.cup.rounds,
        target: stage.target,
        wear: { ...team.garage[team.vehicle].wear },
        noteLeadBonus: team.navigator ? 0.6 : 0,
        finish(elapsed, penalties, wear, splits) {
          if (session.last) return session.last;
          check(start === team, "Team changed after entry");
          check(
            elapsed > 0 &&
              elapsed < 86400 &&
              Number.isFinite(elapsed) &&
              natural(penalties) &&
              penalties <= elapsed,
            "Invalid stage time",
          );
          let result;
          change(stage.cup.name + " · SS " + (stage.index + 1), (draft) => {
            result = settle(draft, stage, elapsed, penalties, wear);
            return result.income;
          });
          session.last = { ...result, splits, stage };
          return session.last;
        },
      };
      return session;
    },
  };
}

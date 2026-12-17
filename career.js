import { tireOptions } from "./physics.js";
import { jobs, planService } from "./service.js";
import { stageInfo, stages } from "./locations.js";
import {
  championship,
  simulateRivals,
  stageOrder,
  validRival,
} from "./rivals.js";
import { difficulties, points, seasons } from "./seasons.js";
export { difficulties, points, seasons };

const key = "rallye-career-1";
const wearKeys = jobs.map((job) => job.key);
const surfaces = [...new Set(stages.map((stage) => stage[2]))];

export const achievements = Object.freeze(
  [
    ["finish", "First finish", "Finish a championship stage."],
    ["clean", "Clean run", "Finish a stage without a time penalty."],
    ["win", "Stage winner", "Set the fastest time on a stage."],
    ["night", "Night shift", "Finish a stage at night."],
    ["endurance", "Long haul", "Complete a stage of at least 10 km."],
    ["surfaces", "All surfaces", "Finish on gravel, tarmac and snow."],
    ["season", "Season finisher", "Complete a full season."],
    ["title", "Champion", "Win a championship."],
    ["eras", "Four eras", "Complete a season in every era."],
    ["expert", "Expert title", "Win a championship on Expert."],
  ].map(([id, name, description]) => Object.freeze({ id, name, description })),
);

function newProfile() {
  return {
    starts: 0,
    stages: 0,
    wins: 0,
    podiums: 0,
    titles: 0,
    distanceKm: 0,
    achievements: [],
    surfaces: [],
    best: [],
  };
}

function ensure(valid) {
  if (!valid) throw new RangeError("Invalid career data");
}

function snapshot(wear) {
  const values = {};
  for (const part of wearKeys) {
    const value = wear?.[part];
    ensure(Number.isFinite(value) && value >= 0 && value <= 1);
    values[part] = value;
  }
  return values;
}

function readEntry({ seasonId, vehicle, difficulty }) {
  const season = seasons.find((item) => item.id === seasonId);
  ensure(
    season?.vehicles.includes(vehicle) && difficulties.includes(difficulty),
  );
  return season;
}

function validTime(value) {
  return (
    Number.isFinite(value) &&
    value > 0 &&
    Number.isFinite(new Date(value * 1000).getTime())
  );
}

function validList(list, options) {
  return (
    Array.isArray(list) &&
    list.length <= options.length &&
    list.every((id) => options.includes(id)) &&
    new Set(list).size === list.length
  );
}

function readProfile(input) {
  const profile = newProfile();
  for (const field of ["starts", "stages", "wins", "podiums", "titles"]) {
    ensure(Number.isSafeInteger(input[field]) && input[field] >= 0);
    profile[field] = input[field];
  }
  ensure(
    profile.titles <= profile.starts &&
      profile.podiums <= profile.stages &&
      profile.wins <= profile.podiums,
  );
  ensure(Number.isFinite(input.distanceKm) && input.distanceKm >= 0);
  ensure(
    validList(
      input.achievements,
      achievements.map((a) => a.id),
    ),
  );
  ensure(validList(input.surfaces, surfaces));
  profile.distanceKm = input.distanceKm;
  profile.achievements = input.achievements;
  profile.surfaces = input.surfaces;
  ensure(
    Array.isArray(input.best) &&
      input.best.length <= seasons.length * difficulties.length,
  );
  for (const record of input.best) {
    const season = readEntry(record);
    const {
      seasonId,
      vehicle,
      difficulty,
      rank,
      points: score,
      elapsed,
    } = record;
    ensure(Number.isInteger(rank) && rank >= 1 && rank <= points.length);
    ensure(
      Number.isInteger(score) &&
        score >= season.rounds.length &&
        score <= points[0] * season.rounds.length,
    );
    ensure(
      validTime(elapsed) &&
        !profile.best.some(
          (b) => b.seasonId === seasonId && b.difficulty === difficulty,
        ),
    );
    profile.best.push({
      seasonId,
      vehicle,
      difficulty,
      rank,
      points: score,
      elapsed,
    });
  }
  return profile;
}

// A service selection is a draft. The car stays in its arrival condition
// until departure, so revisiting the standings cannot grant a second budget.
function repairs(wear, keys) {
  ensure(validList(keys, wearKeys));
  return planService(wear, keys)
    .rows.filter((row) => row.chosen)
    .map((row) => row.key);
}

function readSplits(splits, elapsed, rivals) {
  // Optional data, so older saves and damaged sector details are recoverable.
  const { sectors, targets } = splits ?? {};
  const valid = (values) =>
    Array.isArray(values) && values.length === 4 && values.every(validTime);
  if (
    !valid(sectors) ||
    !valid(targets) ||
    targets.some((t, i) => i > 0 && t <= targets[i - 1])
  )
    return;
  if (
    Math.abs(sectors.reduce((a, b) => a + b, 0) - elapsed) > 0.001 ||
    Math.abs(targets[3] - Math.min(...rivals.map((r) => r.elapsed))) > 0.001
  )
    return;
  return { sectors: [...sectors], targets: [...targets] };
}

function readActive(input, profile) {
  const season = readEntry(input);
  const { seasonId, vehicle, difficulty, seed, state, results } = input;
  ensure(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff);
  ensure(
    Array.isArray(results) &&
      results.length <= season.rounds.length &&
      profile.stages >= results.length,
  );
  const done = results.length === season.rounds.length;
  ensure(
    done
      ? state === "complete"
      : state === "stage" || (state === "service" && results.length > 0),
  );
  const cleanResults = results.map((result) => {
    const { elapsed, penalties, earned, rivals } = result;
    ensure(
      validTime(elapsed) &&
        Number.isFinite(penalties) &&
        penalties >= 0 &&
        penalties <= elapsed,
    );
    ensure(validList(earned, profile.achievements));
    ensure(
      Array.isArray(rivals) &&
        rivals.length === points.length - 1 &&
        rivals.every(validRival),
    );
    return {
      elapsed,
      penalties,
      earned: [...earned],
      rivals: rivals.map(({ elapsed, issue, loss }) => ({
        elapsed,
        issue,
        loss,
      })),
      splits: readSplits(result.splits, elapsed, rivals),
    };
  });
  if (results.length)
    ensure(validTime(results.reduce((sum, r) => sum + r.elapsed, 0)));
  const wear = snapshot(input.wear);
  let queued = [];
  if (state === "service" && input.queued) {
    try {
      queued = repairs(wear, input.queued);
    } catch {
      /* Discard an invalid plan without losing results. */
    }
  }
  return {
    seasonId,
    vehicle,
    difficulty,
    seed,
    state,
    // These are optional in early saves. A missing setup must not cost a season.
    manual: input.manual === true,
    tires: tireOptions.includes(input.tires) ? input.tires : "Auto",
    queued,
    wear,
    results: cleanResults,
  };
}

function classify(
  season,
  vehicle,
  index,
  { elapsed, penalties, rivals, earned, splits },
) {
  const order = stageOrder(season, vehicle, { elapsed, rivals });
  const player = order.find((row) => row.player);
  return {
    ...season.rounds[index],
    elapsed,
    penalties,
    rank: player.rank,
    points: player.points,
    order,
    splits: readSplits(splits, elapsed, rivals),
    earned: [...earned],
  };
}

function updateProfile(profile, active, result) {
  const { km, surface } = stageInfo(result.stage, result.variant);
  profile.stages++;
  profile.distanceKm = Math.round((profile.distanceKm + km) * 1000) / 1000;
  if (result.rank === 1) profile.wins++;
  if (result.rank <= 3) profile.podiums++;
  if (!profile.surfaces.includes(surface)) profile.surfaces.push(surface);

  let champion = false;
  if (active.complete) {
    const {
      vehicle,
      difficulty,
      season: { id: seasonId },
    } = active;
    const { rank, points, elapsed } = active.standings.find(
      (row) => row.player,
    );
    champion = rank === 1;
    if (champion) profile.titles++;
    const record = { seasonId, difficulty, vehicle, rank, points, elapsed };
    const old = profile.best.find(
      (b) => b.seasonId === seasonId && b.difficulty === difficulty,
    );
    if (!old) profile.best.push(record);
    else if (
      rank < old.rank ||
      (rank === old.rank &&
        (points > old.points ||
          (points === old.points && elapsed < old.elapsed)))
    )
      Object.assign(old, record);
  }

  const unlocked = {
    finish: true,
    clean: result.penalties === 0,
    win: result.rank === 1,
    night: result.daylight === "Night",
    endurance: km >= 10,
    surfaces: profile.surfaces.length === surfaces.length,
    season: active.complete,
    title: champion,
    eras: new Set(profile.best.map((b) => b.seasonId)).size === seasons.length,
    expert: champion && active.difficulty === "Expert",
  };
  const earned = Object.keys(unlocked).filter(
    (id) => unlocked[id] && !profile.achievements.includes(id),
  );
  profile.achievements.push(...earned);
  return earned;
}

// Only career data travels between the local file and a hosted game.
// Neither leaderboard ownership nor personal ghosts belong in this file.
export const careerFileLimit = 131072;

function parseBackup(text) {
  ensure(typeof text === "string" && text.length <= careerFileLimit);
  const input = JSON.parse(text);
  ensure(input?.game === "Rallye JS" && input.version === 1);
  const profile = readProfile(input.profile);
  const slot = input.active === null ? null : readActive(input.active, profile);
  ensure(profile.starts > 0);
  return { profile, slot };
}

export function previewBackup(text) {
  const { profile, slot } = parseBackup(text);
  return {
    stages: profile.stages,
    distanceKm: profile.distanceKm,
    season: slot ? readEntry(slot).name : null,
    completed: slot?.results.length,
    vehicle: slot?.vehicle,
  };
}

export function createCareerStore(host = globalThis.window) {
  let profile = newProfile(),
    slot = null,
    active = null,
    saved = false,
    previous = null;
  const storage = () => host?.localStorage ?? host;
  try {
    previous = storage().getItem(key);
    if (previous != null) {
      const save = JSON.parse(previous);
      ensure(save.version === 1);
      // A damaged active season need not erase a valid lifetime profile.
      profile = readProfile(save.profile);
      if (save.active !== null) {
        slot = readActive(save.active, profile);
        active = bind(slot);
      }
    }
    saved = true;
  } catch {
    // Private mode, corrupt data and disabled browser storage are playable.
  }

  function save() {
    saved = false;
    try {
      const target = storage();
      // Leave a newer season from a second open tab intact.
      if (target.getItem(key) !== previous) return;
      const data = JSON.stringify({ version: 1, profile, active: slot });
      target.setItem(key, data);
      previous = data;
      saved = true;
    } catch {
      // Retain progress in memory. The next transaction retries the write.
    }
  }

  function bind(entry) {
    const season = readEntry(entry);
    const { vehicle, difficulty, seed, results } = entry;
    const { rounds } = season;
    const times = rounds.map((_, i) =>
      simulateRivals(season, i, difficulty, seed),
    );
    function requireState(...states) {
      if (slot !== entry || !states.includes(entry.state))
        throw new Error("Career stage is no longer active");
    }
    return Object.freeze({
      season,
      vehicle,
      difficulty,
      rounds,
      get state() {
        return entry.state;
      },
      get index() {
        return results.length;
      },
      get complete() {
        return entry.state === "complete";
      },
      get wear() {
        return { ...entry.wear };
      },
      get next() {
        return rounds[this.index] ?? null;
      },
      get target() {
        return this.complete
          ? null
          : Math.min(...times[this.index].map((t) => t.elapsed));
      },
      get results() {
        return results.map((r, i) => classify(season, vehicle, i, r));
      },
      get last() {
        return this.index
          ? classify(season, vehicle, this.index - 1, results.at(-1))
          : null;
      },
      get standings() {
        return championship(season, vehicle, this.results);
      },
      finish(elapsed, penalties, wear, splits) {
        requireState("stage");
        ensure(
          validTime(elapsed) &&
            Number.isFinite(penalties) &&
            penalties >= 0 &&
            penalties <= elapsed,
        );
        const official = Math.round(elapsed * 1000) / 1000;
        ensure(
          official > 0 &&
            penalties <= official &&
            validTime(results.reduce((sum, r) => sum + r.elapsed, official)),
        );
        entry.wear = snapshot(wear);
        const result = {
          elapsed: official,
          penalties,
          rivals: times[results.length],
          earned: [],
          splits: readSplits(splits, official, times[results.length]),
        };
        results.push(result);
        entry.state = results.length === rounds.length ? "complete" : "service";
        result.earned = updateProfile(profile, active, active.last);
        save();
        return active.last;
      },
      get manual() {
        return entry.manual;
      },
      get tires() {
        return entry.tires;
      },
      configure({ manual, tires }) {
        requireState("stage", "service");
        ensure(typeof manual === "boolean" && tireOptions.includes(tires));
        // Compound is a setup choice. Only service work restores tire life.
        if (entry.manual === manual && entry.tires === tires) return;
        entry.manual = manual;
        entry.tires = tires;
        save();
      },
      get queuedRepairs() {
        return [...entry.queued];
      },
      queueRepairs(keys) {
        requireState("service");
        const selected = repairs(entry.wear, keys);
        if (selected.join() === entry.queued.join()) return;
        entry.queued = selected;
        save();
      },
      depart(wear = planService(entry.wear, entry.queued).wear) {
        requireState("service");
        entry.wear = snapshot(wear);
        entry.queued = [];
        entry.state = "stage";
        save();
      },
    });
  }

  return Object.freeze({
    get active() {
      return active;
    },
    get saved() {
      return saved;
    },
    get profile() {
      return structuredClone(profile);
    },
    backup() {
      if (!profile.starts) return null;
      return JSON.stringify({
        game: "Rallye JS",
        version: 1,
        profile,
        active: slot,
      });
    },
    restore(text) {
      const imported = parseBackup(text);
      const next = imported.slot ? bind(imported.slot) : null;
      const data = JSON.stringify({
        version: 1,
        profile: imported.profile,
        active: imported.slot,
      });
      // Commit to persistent storage first. A blocked or stale tab must leave
      // its current profile intact, including any unsaved progress in memory.
      const target = storage();
      if (target.getItem(key) !== previous) throw Error("Stale career");
      target.setItem(key, data);
      profile = imported.profile;
      slot = imported.slot;
      active = next;
      previous = data;
      saved = true;
    },
    start(
      seasonId,
      vehicle,
      difficulty = "Club",
      seed = Math.floor(Math.random() * 0x100000000),
      manual = false,
    ) {
      const wear = Object.fromEntries(wearKeys.map((part) => [part, 0]));
      const entry = readActive(
        {
          seasonId,
          vehicle,
          difficulty,
          seed,
          manual,
          wear,
          state: "stage",
          results: [],
        },
        profile,
      );
      const next = bind(entry);
      profile.starts++;
      slot = entry;
      active = next;
      save();
      return active;
    },
    abandon() {
      slot = null;
      active = null;
      save();
    },
  });
}

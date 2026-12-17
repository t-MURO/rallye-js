export const format = (seconds) =>
  new Date(Math.round(seconds * 1000))
    .toISOString()
    .slice(seconds >= 3599.9995 ? 11 : 14, 23);

// A record is one completed run. Comparing against independent best sectors
// would create a target that the driver may never actually have achieved.
export function createTiming(
  stage,
  vehicle,
  length,
  storage = globalThis.window,
  revision = "v3",
) {
  const key = `rallye-${revision}-${stage}-${vehicle}`;
  let record;
  try {
    const saved = JSON.parse(storage?.localStorage.getItem(key));
    if (
      Array.isArray(saved) &&
      saved.length === 4 &&
      saved.every((t, i) => Number.isFinite(t) && t > (saved[i - 1] ?? 0))
    )
      record = saved;
  } catch {
    /* Offline play can have storage disabled. */
  }
  const times = [];
  let penalties = 0;
  let elapsed = 0,
    remaining = 3;
  return {
    get elapsed() {
      return elapsed;
    },
    get countdownElapsed() {
      return 3 - remaining;
    },
    get waiting() {
      return remaining > 0;
    },
    get signal() {
      return remaining > 0
        ? String(Math.ceil(remaining))
        : elapsed < 0.7
          ? "GO!"
          : "";
    },
    advance(dt) {
      const wait = Math.min(remaining, dt);
      remaining -= wait;
      return dt - wait;
    },
    get penalties() {
      return penalties;
    },
    penalty() {
      penalties += 3;
      elapsed += 3;
    },
    update(dt, distance) {
      elapsed += dt;
      const sector = times.length;
      if (sector >= 4 || distance < (length * (sector + 1)) / 4) return;
      times.push(elapsed);
      const duration = elapsed - (times[sector - 1] ?? 0);
      const delta = record ? elapsed - record[sector] : null;
      if (sector === 3 && (!record || delta < 0)) {
        record = [...times];
        try {
          storage?.localStorage.setItem(key, JSON.stringify(record));
        } catch {}
      }
      return { number: sector + 1, duration, delta };
    },
    get best() {
      return record?.[3];
    },
    get sectors() {
      return times.map((t, i) => t - (times[i - 1] ?? 0));
    },
  };
}

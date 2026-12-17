// Damage covers the windscreen and bodywork. Mechanical wear is a separate
// 0..1 fraction for each assembly. Service work takes whole minutes.
export const jobs = [
  {
    key: "tires",
    label: "Tires",
    effect: "Grip and stopping",
    base: 5,
    extra: 0,
  },
  {
    key: "suspension",
    label: "Suspension",
    effect: "Damping and steering",
    base: 4,
    extra: 8,
  },
  {
    key: "drivetrain",
    label: "Drivetrain",
    effect: "Shifts and traction",
    base: 5,
    extra: 10,
  },
  {
    key: "engine",
    label: "Engine",
    effect: "Power and top speed",
    base: 6,
    extra: 12,
  },
  {
    key: "damage",
    label: "Windshield",
    effect: "Glass and bodywork",
    base: 2,
    extra: 5,
  },
];

const unit = (value) => Math.max(0, Math.min(1, value));
const valid = (value) => (Number.isFinite(value) ? unit(value) : 0);
const failedAt = 0.9;
const copy = (snapshot) =>
  Object.fromEntries(jobs.map(({ key }) => [key, valid(snapshot?.[key])]));

export function beginWear(body, snapshot = null, enabled = body.damageEnabled) {
  body.wear = enabled ? copy(snapshot) : null;
  body.damage = body.wear?.damage ?? 0;
}

export function snapshotWear(body) {
  return body.wear ? { ...copy(body.wear), damage: valid(body.damage) } : null;
}

function jobTime(job, value) {
  return value > 0 ? job.base + Math.ceil(job.extra * value) : 0;
}

export function planService(snapshot, selectedKeys = [], budget = 20) {
  const wear = copy(snapshot);
  const selected = new Set(selectedKeys);
  const limit = Number.isFinite(budget) ? Math.max(0, Math.floor(budget)) : 0;
  let cost = 0;
  const rows = jobs.map((job) => {
    const value = wear[job.key];
    const minutes = jobTime(job, value);
    const chosen = minutes > 0 && selected.has(job.key);
    if (chosen) {
      cost += minutes;
      wear[job.key] = 0;
    }
    return { ...job, value, minutes, chosen };
  });
  // Keep the API atomic. The UI also prevents selecting an unaffordable job.
  if (cost > limit) throw new RangeError("Insufficient service time");
  return { wear, cost, remaining: limit - cost, rows };
}

// These are racing-game tuning values per kilometre or per second. Events
// (a shift, collision or landing) must be passed only on the step they occur.
export function stepWear(
  body,
  dt,
  {
    surface,
    off = false,
    water = false,
    shifted = false,
    landingSpeed = 0,
    rearEngine = false,
  } = {},
) {
  const wear = body.wear;
  if (!wear || !(dt > 0)) return;
  const speed = Math.abs(body.v ?? 0);
  const km = body.airborne ? 0 : speed * dt * 0.001 * unit(body.grip ?? 1);
  const throttle = unit(body.throttle ?? 0);
  const slip = Math.abs(Math.sin(body.slip ?? 0));
  const lock = unit(body.rearLock ?? 0);
  const rpm = unit((body.rpm ?? 0) / (body.redline || 8000));
  const rough = surface === "Gravel" || off;
  let spin = 0,
    wrong = 0;
  for (const wheel of body.corners ?? []) {
    spin += unit(wheel.spin ?? 0) * 0.25;
    if (
      body.tires &&
      body.tires !== "Auto" &&
      wheel.surface !== body.tires &&
      wheel.surface !== "Verge" &&
      !(body.tires === "Snow" && wheel.surface === "Ice")
    )
      wrong += 0.25;
  }
  wear.tires +=
    km *
    (0.011 +
      (rough ? 0.003 : 0) +
      (off ? 0.023 : 0) +
      0.01 * wrong +
      0.056 * slip +
      0.08 * lock +
      0.05 * spin);
  wear.suspension +=
    km *
    (0.0025 +
      (rough ? 0.0035 : 0) +
      (off ? 0.027 * unit(speed / 18) : 0) +
      (water ? 0.01 : 0));
  wear.drivetrain +=
    km * (0.002 + 0.002 * throttle + 0.02 * spin + 0.025 * lock * throttle);
  if (shifted) wear.drivetrain += 0.00026 + 0.00046 * throttle;
  wear.engine +=
    km * (0.0028 + 0.0055 * (body.boost ?? 0) ** 2) +
    dt *
      throttle *
      (rpm * 0.00006 +
        0.00085 * unit((rpm - 0.8) / 0.2) +
        (body.limiter ? 0.0065 : 0));

  // Impulse is normalized to 24 m/s by the contact solver. Glancing
  // scrapes and mild touchdowns should not consume a service stop.
  const strike = unit(((body.impact ?? 0) * 24 - 2) / 22) ** 1.4;
  if (strike) {
    const side = body.impactEnd === "side";
    const motor = body.impactEnd === (rearEngine ? "rear" : "front");
    wear.tires += strike * (side ? 0.29 : 0.105);
    wear.suspension += strike * (side ? 0.53 : 0.31);
    wear.drivetrain += strike * (side ? 0.12 : 0.205);
    wear.engine += strike * (motor ? 0.43 : 0.09);
  }
  const landing = unit((landingSpeed - 3.5) / 7.5) ** 2;
  wear.suspension += 0.09 * landing;
  wear.tires += 0.024 * landing;
  wear.drivetrain += 0.025 * landing * throttle;
  wear.damage = valid(body.damage);
  for (const { key } of jobs) wear[key] = unit(wear[key]);
}

// The last part of each component's life progressively loses effectiveness.
// Never snap the vehicle to a speed cap or introduce an involuntary steer.
const loss = (w) => w * (0.57 + 0.43 * w);
const critical = (w) => unit((w - 0.8) / 0.2);

export function wearEffects(body) {
  const wear = body.wear;
  if (!wear) {
    const damage = body.damage ?? 0;
    return {
      power: 1 - 0.42 * damage,
      braking: 1 - 0.18 * damage,
      steering: 1 - 0.24 * damage,
      grip: 1,
      spring: 1,
      damping: 1,
      shift: 1,
    };
  }
  const tire = loss(wear.tires),
    suspension = loss(wear.suspension);
  const drive = loss(wear.drivetrain),
    engine = loss(wear.engine);
  const gearbox = critical(wear.drivetrain),
    motor = critical(wear.engine);
  const speed = Math.abs(body.v ?? 0);
  const protection = Math.max(
    motor * unit((speed - 21) / 8),
    gearbox * unit((speed - 25) / 8),
  );
  return {
    power:
      (1 - 0.32 * engine - 0.16 * motor) *
      (1 - 0.2 * drive - 0.13 * gearbox) *
      (1 - protection),
    braking: 1 - 0.08 * tire - 0.12 * suspension,
    steering: 1 - 0.16 * suspension - 0.09 * critical(wear.suspension),
    grip: 1 - 0.2 * tire - 0.19 * critical(wear.tires),
    spring: 1 - 0.15 * suspension,
    damping: 1 - 0.35 * suspension - 0.17 * critical(wear.suspension),
    shift: 1 + 0.8 * drive + 1.35 * gearbox,
  };
}

export function wearIndicator(body) {
  if (!body.wear)
    return body.damage > 0
      ? "Damage " + Math.ceil(body.damage * 100) + "% · Reduced power"
      : "";
  let worst = 0,
    label;
  for (const { key, label: name } of jobs) {
    if (key === "damage") continue;
    if (body.wear[key] > worst) {
      worst = body.wear[key];
      label = name;
    }
  }
  if (worst >= failedAt)
    return "Limp · " + label + " " + Math.ceil(worst * 100) + "%";
  if (body.damage >= 0.15 && body.damage > worst)
    return "Glass damage " + Math.ceil(body.damage * 100) + "%";
  return worst >= 0.05 ? label + " " + Math.ceil(worst * 100) + "% worn" : "";
}

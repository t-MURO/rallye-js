import { historic } from "./historic.js";
import { cars } from "./garage.js";

// One rally gear set per car, in garage order. Gear and final-drive options
// and torque peaks are based on the Tech-RacingCars sheets linked below.
// Other curve points, shift timing, limits, tyre radii, boost response and
// torque splits are game tuning. Torque is in Nm at full boost, radius in
// metres, times in seconds and mass (from the garage) in kg.
export const drivetrains = [
  {
    // https://tech-racingcars.wikidot.com/subaru-impreza-gc8-wrc97
    gears: [2.923, 2.125, 1.736, 1.45, 1.227, 1.043],
    reverse: 2,
    finalDrive: 4.875,
    radius: 0.338,
    idle: 1230,
    redline: 7350,
    shiftPoint: 6250,
    shiftTime: 0.115,
    torque: [
      [1200, 226],
      [2500, 363],
      [4000, 471],
      [4800, 434],
      [5500, 390],
      [6250, 328],
      [7350, 230],
    ],
    spool: 0.29,
    fullBoost: 3600,
    offBoost: 0.58,
    frontShare: 0.46,
  },
  {
    // https://tech-racingcars.wikidot.com/audi-sport-quattro-s1
    gears: [3.111, 2.273, 1.706, 1.318, 0.962],
    reverse: 3.5,
    finalDrive: 4.857,
    radius: 0.331,
    idle: 1450,
    redline: 8100,
    shiftPoint: 7650,
    shiftTime: 0.215,
    torque: [
      [1400, 219],
      [3000, 317],
      [4200, 463],
      [5500, 550],
      [6500, 517],
      [7500, 452],
      [8100, 365],
    ],
    spool: 0.48,
    fullBoost: 4950,
    offBoost: 0.46,
    frontShare: 0.5,
  },
  {
    // https://tech-racingcars.wikidot.com/mitsubishi-lancer-evo-vi
    gears: [2.833, 2.063, 1.684, 1.381, 1.174, 1],
    reverse: 3.25,
    finalDrive: 4.529,
    radius: 0.326,
    idle: 1300,
    redline: 7560,
    shiftPoint: 6400,
    shiftTime: 0.105,
    torque: [
      [1200, 255],
      [2400, 402],
      [3500, 520],
      [4600, 448],
      [6000, 368],
      [6400, 332],
      [7560, 238],
    ],
    spool: 0.23,
    fullBoost: 3300,
    offBoost: 0.6,
    frontShare: 0.43,
  },
  {
    // https://tech-racingcars.wikidot.com/subaru-impreza-gd-wrc2004
    gears: [3, 2.25, 1.8, 1.47, 1.21, 1],
    reverse: 3.545,
    finalDrive: 3.9,
    radius: 0.337,
    idle: 1180,
    redline: 7710,
    shiftPoint: 6050,
    shiftTime: 0.078,
    torque: [
      [1100, 276],
      [2400, 451],
      [3500, 564],
      [4000, 589],
      [4700, 480],
      [5500, 409],
      [6050, 343],
      [7710, 199],
    ],
    spool: 0.18,
    fullBoost: 3100,
    offBoost: 0.63,
    frontShare: 0.48,
  },
  ...historic.map((entry) => entry.powertrain),
].map((spec, index) => ({ ...spec, mass: cars[index][3] }));

const unit = (value) => Math.min(1, Math.max(0, value));
export const gearLabel = (gear) => (gear < 0 ? "R" : String(gear));

function torqueAt(curve, rpm) {
  for (let i = 1; i < curve.length; i++) {
    const [high, end] = curve[i];
    if (rpm > high) continue;
    const [low, start] = curve[i - 1];
    return start + (end - start) * unit((rpm - low) / (high - low));
  }
  return curve.at(-1)[1];
}

export function resetDrivetrain(body, index) {
  const spec = drivetrains[index];
  Object.assign(body, {
    rpm: spec.idle,
    redline: spec.redline,
    shiftPoint: spec.shiftPoint,
    gear: 1,
    topGear: spec.gears.length,
    shiftTimer: 0,
    shiftCooldown: 0,
    throttle: 0,
    boost: 0,
    limiter: false,
  });
}

function selectGear(body, spec, shaftRpm, shift) {
  const { gear, throttle, topGear, shiftPoint } = body;
  if (gear < 0 || body.shiftTimer > 0) return gear;
  if (body.manual) {
    if (shift > 0 && gear < topGear) return gear + 1;
    if (shift < 0 && gear > 1 && shaftRpm * spec.gears[gear - 2] < spec.redline)
      return gear - 1;
    return gear;
  }
  if (body.airborne) return gear;
  const rpm = shaftRpm * spec.gears[gear - 1];
  if (body.shiftCooldown > 0 && rpm < spec.redline) return gear;
  // Keep the next lower gear below the upshift threshold, including when
  // coming off the brakes and asking for full throttle again.
  if (gear < topGear && rpm >= shiftPoint && throttle > 0) return gear + 1;
  if (
    gear > 1 &&
    shaftRpm * spec.gears[gear - 2] < shiftPoint * (0.58 + 0.28 * throttle)
  )
    return gear - 1;
  return gear;
}

// Signed velocity in m/s. Brake holds the car to a stop before selecting
// reverse. The same two-pedal convention applies to the sequential manual.
export function stepDrivetrain(
  body,
  index,
  { gas = 0, brake = 0, hand = false, shift = 0 },
  dt,
) {
  const spec = drivetrains[index];
  const speed = Math.abs(body.v);
  body.shiftTimer = Math.max(0, body.shiftTimer - dt);
  body.shiftCooldown = Math.max(0, body.shiftCooldown - dt);
  if (speed < 0.05 && !body.airborne) {
    if (brake && !gas) body.gear = -1;
    else if ((body.gear === -1 && gas) || (!body.manual && body.gear > 1))
      body.gear = 1;
  }
  const reversing = body.gear < 0;
  // Sliding backwards after a spin mustn't force a forward gear into the
  // limiter. Let the clutch slip as the car pulls in the selected direction.
  const rolling = body.v * Math.cos(body.slip ?? 0);
  const wheelSpeed = Math.max(0, reversing ? -rolling : rolling);
  const finalDrive = spec.finalDrive * ((body.tune?.gearing ?? 100) / 100);
  const shaftRpm = (wheelSpeed * finalDrive * 60) / (2 * Math.PI * spec.radius);
  const braking = reversing ? gas : brake;
  body.throttle = braking ? 0 : reversing ? brake : gas;
  const gear = selectGear(body, spec, shaftRpm, shift);
  if (gear !== body.gear) {
    body.gear = gear;
    body.shiftTimer = spec.shiftTime;
    body.shiftCooldown = spec.shiftTime + 0.17;
  }

  const ratio = reversing ? spec.reverse : spec.gears[gear - 1];
  const coupledRpm = shaftRpm * ratio;
  const shifting = body.shiftTimer > 0;
  const { idle, redline } = spec;
  const throttle = body.throttle;
  // Automatic clutch slips on launch. Off the ground there's no road load.
  const launch = idle + throttle * (hand ? 3000 : 1850);
  const target = body.airborne
    ? Math.max(coupledRpm, idle + throttle * (redline - idle))
    : Math.max(coupledRpm, launch);
  const response = shifting
    ? spec.shiftTime / 3
    : coupledRpm < launch || body.airborne
      ? 0.095
      : 0.025;
  body.rpm +=
    (Math.min(redline, target) - body.rpm) * -Math.expm1(-dt / response);

  // Cut fuel until revs fall clear of the limiter. Retain some turbo speed
  // through short sequential shifts, with a faster dump on a full lift.
  body.limiter = coupledRpm >= redline - (body.limiter ? 65 : 0);
  // The Stratos has no compressor. A belt-driven blower builds pressure
  // immediately at low revs. The S4 carries that response until its turbo
  // can take over, without treating the two compressors as additive power.
  if (spec.induction === "natural") {
    body.boost = 0;
  } else {
    const demand =
      throttle *
      unit((body.rpm - idle) / (spec.fullBoost - idle)) *
      (shifting ? 0.62 : 1);
    const release = spec.induction === "supercharger" ? 0.045 : 0.135;
    body.boost +=
      (demand - body.boost) *
      -Math.expm1(-dt / (demand > body.boost ? spec.spool : release));
    if (spec.induction === "twincharger") {
      const blower =
        throttle *
        0.65 *
        unit((body.rpm - idle) / 730) *
        unit((5300 - body.rpm) / 1400);
      body.boost = Math.max(blower, body.boost);
    }
  }
  const engineTorque =
    torqueAt(spec.torque, body.rpm) *
    (spec.offBoost + (1 - spec.offBoost) * body.boost);
  // Transfer crank torque to the tyre, allowing for driveline losses.
  const accelPerNm = (ratio * finalDrive * 0.86) / (spec.radius * spec.mass);
  const drive =
    shifting || body.limiter ? 0 : throttle * engineTorque * accelPerNm;
  const accel = reversing ? -Math.min(5, drive) : drive;
  const engaged = unit((coupledRpm - idle) / 850);
  const engineBrake =
    shifting || body.airborne
      ? 0
      : (body.limiter ? 1 : 1 - throttle) *
        engaged *
        (18 + (43 * body.rpm) / redline) *
        accelPerNm;
  return { accel, frontShare: spec.frontShare, engineBrake, braking };
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const unit = (x) => clamp(x, 0, 1);

export const stock = Object.freeze({
  springs: 100,
  damping: 100,
  gearing: 100,
  lock: 55,
  bias: 63,
  pressure: 190,
});

export function prepareRunningGear(body, course, previous) {
  body.ambient =
    course.surface === "Snow" || course.weather === "Snow"
      ? -3
      : course.weather === "Rain"
        ? 12
        : 20;
  body.ruts = previous ? body.ruts : new Map();
  body.yawRate = 0;
  body.axles = [true, false].map((front) =>
    body.corners.filter((w) => w.z < 0 === front),
  );
  for (const [i, w] of body.corners.entries()) {
    const old = previous?.[i];
    w.tireTemp = old?.tireTemp ?? body.ambient;
    w.brakeTemp = old?.brakeTemp ?? body.ambient;
    w.fade = old?.fade ?? 0;
    w.spin =
      w.speedDelta =
      w.slipRatio =
      w.slipAngle =
      w.treadSpeed =
      w.steerAngle =
        0;
    w.travel = w.camber = 0;
  }
}

// Gauge kPa. The enclosed gas warms at constant volume. Grip peaks across a
// broad working window, so a reasonable setup stays forgiving on a short stage.
const optimum = { Tarmac: 70, Wet: 49, Gravel: 55, Snow: 27 };
export function tireCondition(body, w) {
  const cold = body.tune?.pressure ?? stock.pressure;
  w.pressure =
    (cold + 101.3) * ((w.tireTemp + 273.15) / (body.ambient + 273.15)) - 101.3;
  const target = optimum[body.compound];
  const coldLoss = unit((target - 15 - w.tireTemp) / 45);
  const hotLoss = unit((w.tireTemp - target - 20) / 40);
  const pressureLoss = unit((Math.abs(w.pressure - 222) - 17) / 65);
  return 1 - 0.045 * coldLoss - 0.19 * hotLoss - 0.105 * pressureLoss;
}

export function updateHeat(body, course, mass, dt) {
  const speed = Math.abs(body.v);
  const wet = course.wetness ?? Number(course.weather === "Rain");
  for (const w of body.corners) {
    // At lockup the sliding tire absorbs the energy instead of the disc.
    const work = w.retarding * mass * Math.abs(w.treadSpeed);
    const air = 0.009 + 0.0011 * speed + wet * 0.017;
    w.brakeTemp += dt * (work / 2350 - air * (w.brakeTemp - body.ambient));
    w.fade = 0.54 * unit((w.brakeTemp - 425) / 245);
    const slipSpeed =
      Math.abs(w.treadSpeed - w.roadSpeed) +
      Math.abs(Math.sin(w.slipAngle)) * speed;
    const cooling =
      0.012 +
      speed * 0.00055 +
      wet * 0.016 +
      (w.surface === "Snow" ? 0.009 : 0);
    const heating = w.load * (0.023 * speed + 0.48 * Math.min(16, slipSpeed));
    w.tireTemp = Math.min(
      175,
      w.tireTemp +
        dt *
          (heating +
            Math.max(0, w.brakeTemp - w.tireTemp) * 0.001 -
            cooling * (w.tireTemp - body.ambient)),
    );
  }
}

// One metre along the road, one tire width across. Use route coordinates so
// the marks stay put when the scenery streams out or the driver reverses.
export function sampleRuts(body, w, offset) {
  w.rut = w.loose = 0;
  if (w.surface !== "Gravel" && w.surface !== "Snow") return 1;
  w.cell = Math.floor(w.d) * 256 + Math.round(offset * 4);
  const passes = body.ruts.get(w.cell) ?? 0;
  const edge = unit((Math.abs(offset) - 1.2) / 2.5);
  const loose = 0.28 + 0.18 * Math.sin(w.d * 0.19) + edge * 0.5;
  w.loose = loose * Math.exp(-0.65 * passes);
  w.rut = (w.surface === "Snow" ? 0.034 : 0.021) * unit(passes / 8);
  // First passes sweep loose material away. Deep grooves cost grip again.
  return 1 - 0.085 * w.loose - 0.12 * unit((passes - 3) / 5);
}

export function cutRuts(body, dt) {
  for (const w of body.corners) {
    if (!w.contact || (w.surface !== "Gravel" && w.surface !== "Snow"))
      continue;
    const distance = Math.abs(body.v) * dt;
    if (!distance) continue;
    const churn =
      1 + Math.min(3, Math.abs(w.slipRatio) * 3 + Math.abs(w.slipAngle) * 2);
    const wear = (body.ruts.get(w.cell) ?? 0) + distance * w.load * churn;
    body.ruts.set(w.cell, Math.min(8, wear));
  }
}

// An open differential can only send equal torque to the two outputs.
// Locking transfers part of the unspent demand to the side with headroom.
function splitTorque(a, b, demand, lock) {
  const half = demand / 2;
  const common = Math.min(half, a.limit, b.limit);
  const reserve = (demand - 2 * common) * lock;
  const extraA = Math.min(a.limit - common, reserve);
  const extraB = Math.min(b.limit - common, reserve - extraA);
  a.force = common + extraA;
  b.force = common + extraB;
  a.demand = half + (extraA - extraB) * 0.5;
  b.demand = demand - a.demand;
}

export function distributeDrive(body, drive, frontShare) {
  const [front, rear] = body.axles;
  const lock = (body.tune?.lock ?? stock.lock) / 100;
  const frontLock = lock * 0.7;
  const limit = ([a, b], locking) =>
    2 * Math.min(a.limit, b.limit) + locking * Math.abs(a.limit - b.limit);
  let forward = drive * frontShare;
  if (frontShare > 0 && frontShare < 1) {
    const f = limit(front, frontLock),
      r = limit(rear, lock);
    const spareFront = f - forward,
      spareRear = r - (drive - forward);
    forward +=
      lock *
      (Math.min(Math.max(0, spareFront), Math.max(0, -spareRear)) -
        Math.min(Math.max(0, spareRear), Math.max(0, -spareFront)));
  }
  splitTorque(front[0], front[1], forward, frontLock);
  splitTorque(rear[0], rear[1], drive - forward, lock);
}

export function wheelMotion(car, w, drive, braking, dt) {
  const tangent = Math.tan(car.steer * 0.38);
  // Inside wheel turns more sharply. Axle speed also varies across a bend.
  w.steerAngle =
    w.z < 0 ? Math.atan(tangent / (1 + (tangent * w.x) / car.wheelbase)) : 0;
  const forward = car.v * Math.cos(car.slip) + car.yawRate * w.x;
  const lateral = car.v * Math.sin(car.slip) - car.yawRate * w.arm;
  const cos = Math.cos(w.steerAngle),
    sin = Math.sin(w.steerAngle);
  w.roadSpeed = forward * cos + lateral * sin;
  w.slipAngle = Math.atan2(
    lateral * cos - forward * sin,
    Math.max(3, Math.abs(w.roadSpeed)),
  );
  const lock = w.z < 0 ? 0 : car.rearLock;
  const excess = Math.max(0, w.demand - w.limit);
  const wheelspin = Math.sign(drive) * Math.min(22, excess * 3.2);
  const skid = unit((braking - w.retarding) / Math.max(1, braking));
  const target = (w.roadSpeed * (1 - 0.64 * skid) + wheelspin) * (1 - lock);
  // Relax the speed difference, not vehicle speed, to avoid artificial slip
  // during acceleration, teleporting to a test speed or stopping at the line.
  w.speedDelta +=
    (target - w.roadSpeed - w.speedDelta) * -Math.expm1(-dt * (lock ? 52 : 24));
  w.treadSpeed = lock === 1 ? 0 : w.roadSpeed + w.speedDelta;
  w.spin = unit(Math.abs(wheelspin) / 12) * (1 - lock);
  w.slipRatio =
    (w.treadSpeed - w.roadSpeed) / Math.max(3, Math.abs(w.roadSpeed));
}

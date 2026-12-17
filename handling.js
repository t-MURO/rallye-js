import { distributeDrive, wheelMotion, stock } from "./running-gear.js";
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const approach = (x, target, rate, dt) =>
  x + (target - x) * -Math.expm1(-rate * dt);

export function vehicleState(angle = 0) {
  return {
    v: 0,
    angle,
    steer: 0,
    slip: 0,
    pressure: 0,
    rearLock: 0,
    yawMomentum: 0,
    longitudinalLoad: 0,
    lateralLoad: 0,
    rollMomentum: 0,
  };
}

// Normal load is relative to a quarter of the car's weight. A compression or
// rebound impulse changes grip independently of the slower sprung mass transfer.
function tireForces(car, drive, brake, frontShare, grip, contact, dt) {
  let front = 0,
    rear = 0,
    thrust = 0,
    stopping = 0,
    brakeMoment = 0;
  const direction = Math.sign(drive);
  const corners = car.corners;
  const bias = (car.tune?.bias ?? stock.bias) / 100;
  function capacityAt(nose, side, wheel) {
    const weight =
      1 + (nose ? -1 : 1) * car.longitudinalLoad + side * car.lateralLoad;
    const load = Math.max(0, weight * (wheel?.contact ?? contact));
    if (wheel) wheel.load = load;
    return (wheel?.grip ?? grip) * (wheel?.condition ?? 1) * load ** 0.86;
  }
  if (corners) {
    for (const wheel of corners) {
      wheel.capacity = capacityAt(wheel.z < 0, Math.sign(wheel.x), wheel);
      wheel.limit = 3.9 * wheel.capacity;
    }
    distributeDrive(car, Math.abs(drive), frontShare);
  }
  for (let i = 0; i < 4; i++) {
    const wheel = corners?.[i];
    const nose = wheel ? wheel.z < 0 : i < 2;
    const side = wheel ? Math.sign(wheel.x) : i % 2 ? 1 : -1;
    const capacity = wheel?.capacity ?? capacityAt(nose, side);
    const traction =
      (Math.abs(drive) * (nose ? frontShare : 1 - frontShare)) / 2;
    const braking =
      brake * (nose ? bias : 1 - bias) * 0.5 * (1 - (wheel?.fade ?? 0));
    const lock = nose ? 0 : car.rearLock;
    const force =
      (wheel?.force ?? Math.min(capacity * 3.9, traction)) * (1 - lock);
    const retarding = Math.min(capacity * 2.8, braking);
    if (wheel) {
      wheel.retarding = retarding;
      wheelMotion(car, wheel, drive, braking, dt);
    }
    thrust += force;
    stopping += retarding;
    brakeMoment -= side * retarding;
    // Combined-slip budget: a tyre spending its grip on acceleration or braking
    // has less left to change direction. Locking the rear takes away its support.
    const used = Math.min(
      0.98,
      Math.max(force, retarding) / Math.max(0.001, capacity * 4.65),
    );
    const sliding = wheel
      ? clamp((Math.abs(wheel.slipRatio) - 0.12) * 0.45, 0, 0.28) +
        clamp((Math.abs(wheel.slipAngle) - 0.16) * 0.28, 0, 0.14)
      : 0;
    const cornering =
      capacity * Math.sqrt(1 - used * used) * (1 - lock) * (1 - sliding);
    if (nose) front += cornering * 0.5;
    else rear += cornering * 0.5;
    if (wheel) wheel.cornering = cornering;
  }
  return { front, rear, thrust: direction * thrust, stopping, brakeMoment };
}

// Signed speed in m/s. Heading is continuous through spins. Slip is the
// difference between the velocity direction and the car's forward/reverse axis.
export function stepVehicle(
  car,
  {
    turn = 0,
    gas = 0,
    brake = 0,
    hand,
    accel = 0,
    grip = 1,
    off,
    contact = 1,
    water = false,
    brakingForce = 15,
    steering = 1.48,
    stability = 6,
    drive,
    braking,
    engineBrake = 0,
    frontShare = 0.5,
  },
  dt,
) {
  car.steer = approach(car.steer, turn, turn ? 8 : 16, dt);
  car.pressure = clamp(car.pressure + dt * (hand ? 9 : -12), 0, 1);
  const targetLock = clamp(
    (car.pressure - grip * 0.31) / Math.max(0.001, 0.52 * grip),
    0,
    1,
  );
  car.rearLock = approach(
    car.rearLock,
    targetLock,
    targetLock > car.rearLock ? 29 : 14 * grip,
    dt,
  );
  if (car.rearLock < 0.001) car.rearLock = 0;
  if (car.rearLock > 0.999) car.rearLock = 1;

  const { v, slip, steer, pressure, rearLock } = car;
  const speed = Math.abs(v);
  // Inputs from the gearbox are signed. The standalone model also supports a
  // simple automatic drive/reverse for the handling bench.
  braking ??= v > 0 ? brake : v < 0 ? gas : 0;
  drive ??= braking ? 0 : brake ? -5 * brake : accel * gas;
  if (hand && speed === 0) drive = 0;
  const axles = tireForces(
    car,
    drive * (1 - 0.8 * pressure),
    braking * brakingForce,
    frontShare,
    grip,
    contact,
    dt,
  );
  const drag =
    speed * ((water ? 0.43 : off ? 0.54 : 0.012) * contact + speed * 0.0011);
  const rearDrag = 4.8 * grip * pressure * Math.cos(slip);
  const coast = (!gas && !brake ? 1.4 : 0) + engineBrake;
  const scrub = 7.5 * grip * Math.sin(slip) ** 2;
  const resistance =
    drag +
    Math.max(axles.stopping, contact * rearDrag) +
    contact * (scrub + coast);
  // Apply engine torque along the chassis, even when the car slides across
  // the road. Pedal braking and rolling resistance oppose actual travel.
  const forward = v * Math.cos(slip) + dt * axles.thrust;
  const sideways = v * Math.sin(slip);
  const sign = Math.sign(forward) || Math.sign(v);
  const travel = Math.atan2(sign * sideways, sign * forward);
  car.v = sign * Math.max(0, Math.hypot(forward, sideways) - dt * resistance);
  if (drive < 0 && v <= 0) car.v = Math.max(Math.min(-10, v), car.v);

  const moving = clamp(Math.abs(car.v) / 9, 0, 1);
  const direction = Math.sign(car.v);
  const speedFactor = 1 + speed * 0.022;
  // Front loading on entry improves the response to a steering reversal. While
  // the mass is still moving across the chassis the rear is easiest to displace.
  const reversal = Math.max(0, -turn * car.lateralLoad);
  const frontBite = Math.min(
    1.13,
    Math.sqrt(axles.front) * (1 + reversal * 0.35),
  );
  const steeringRate =
    (steer * direction * Math.cos(travel) * moving * steering * frontBite) /
    speedFactor;
  const rearSlip =
    -direction * Math.sin(travel) +
    ((steeringRate + car.yawMomentum) * 1.25) / Math.max(4, speed);
  const lostGrip = rearLock * moving;
  const balance = clamp(axles.front - axles.rear, -0.55, 0.55);
  const lift = clamp(-car.longitudinalLoad, 0, 0.45);
  const oversteer = (1 - lostGrip) * moving * (balance * 0.38 + lift * 0.54);
  // A Scandinavian flick needs an already loaded chassis. As the driver
  // reverses the steering the spring unloads, then the roll impulse decays.
  const rollImpulse =
    reversal * turn * moving * contact * (gas ? 0.6 : 1.65 + lift);
  car.rollMomentum = approach(
    car.rollMomentum,
    rollImpulse,
    reversal ? 12 : 4,
    dt,
  );
  const brakeYaw =
    clamp(axles.brakeMoment * 0.08, -0.32, 0.32) * direction * Math.cos(travel);
  const yawTarget =
    (lostGrip * (1 + 0.3 * (1 - Math.min(1, Math.abs(travel) / 0.36))) +
      oversteer) *
      clamp(rearSlip * 3.8, -1.12, 1.12) +
    brakeYaw;
  car.yawMomentum = approach(
    car.yawMomentum,
    yawTarget,
    5 + 6 * grip * (1 - lostGrip),
    dt,
  );
  const yawRate =
    steeringRate + (car.yawMomentum + car.rollMomentum) * moving * contact;
  car.angle += yawRate * dt;

  // Preserve the travel vector during rotation. At speed the road can only
  // bend that vector by the available lateral force divided by speed.
  const recovery =
    stability * (gas ? 0.88 : 1.12) * (slip * yawRate > 0 ? 1.35 : 1);
  const follow =
    recovery * axles.rear +
    1.15 * lostGrip * grip * contact +
    (1 - moving) * 5 * contact;
  const inertia = Math.min(1, Math.abs(car.v) / 20 + 0.47 * lostGrip);
  const lateralLimit = (12 * (axles.front + axles.rear)) / Math.max(speed, 4);
  const lateral = clamp(
    -Math.sin(travel) * Math.cos(travel) * follow,
    -lateralLimit,
    lateralLimit,
  );
  car.slip = travel + (lateral - yawRate * inertia) * dt;
  if (Math.abs(car.slip) > Math.PI / 2) {
    // Switching the axle used as the leading end keeps the same world velocity
    // when the car rotates beyond broadside. Do not wrap the chassis heading.
    car.v = -car.v;
    car.slip -= Math.sign(car.slip) * Math.PI;
  }
  if (Math.abs(car.v) < 0.05) car.slip = 0;
  const acceleration =
    axles.thrust - Math.sign(v) * Math.cos(slip) * resistance;
  car.longitudinalLoad = approach(
    car.longitudinalLoad,
    clamp(acceleration * 0.026, -0.4, 0.4),
    8,
    dt,
  );
  car.lateralLoad = approach(
    car.lateralLoad,
    clamp(yawRate * forward * 0.023, -0.54, 0.54),
    6,
    dt,
  );
  return yawRate;
}

export function rollWheels(wheels, car, dt) {
  for (let i = 0; i < wheels.length; i++) {
    const wheel = wheels[i];
    const front = wheel.position.z < 0;
    const rolling = front ? 1 : 1 - car.rearLock;
    const corner = car.corners?.[i];
    wheel.rotation.order = "YZX";
    wheel.rotation.x -=
      ((corner?.treadSpeed ?? car.v * Math.cos(car.slip) * rolling) * dt) /
      (wheel.userData.radius || 0.36);
    if (front) wheel.rotation.y = corner?.steerAngle ?? car.steer * 0.38;
    wheel.rotation.z = corner?.camber ?? 0;
  }
}

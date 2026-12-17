const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const approach = (x, target, rate, dt) =>
  x + (target - x) * (1 - Math.exp(-rate * dt));

export function vehicleState(angle = 0) {
  return {
    v: 0,
    angle,
    steer: 0,
    slip: 0,
    pressure: 0,
    rearLock: 0,
    yawMomentum: 0,
  };
}

// Speed is signed in m/s. Slip is the difference between travel and body headings.
export function stepVehicle(
  car,
  {
    turn,
    gas,
    brake,
    hand,
    accel,
    grip,
    off,
    contact = 1,
    water = false,
    brakingForce = 15,
    steering = 1.48,
    stability = 6,
  },
  dt,
) {
  car.steer = approach(car.steer, turn, turn ? 8 : 16, dt);
  // A cable/hydraulic pull builds pressure before the rear tyres break traction.
  // Lower friction means earlier lock and a longer run-up to rolling speed on release.
  car.pressure = clamp(car.pressure + dt * (hand ? 9 : -12), 0, 1);
  const targetLock = clamp((car.pressure - grip * 0.31) / (0.52 * grip), 0, 1);
  car.rearLock = approach(
    car.rearLock,
    targetLock,
    targetLock > car.rearLock ? 29 : 14 * grip,
    dt,
  );
  if (car.rearLock < 0.001) car.rearLock = 0;
  if (car.rearLock > 0.999) car.rearLock = 1;

  let { v, slip, steer, pressure, rearLock } = car;
  const speed = Math.abs(v);
  const opposing = (gas && v < 0) || (brake && v > 0);
  // Only the front axle can pull against a locked rear. Don't accelerate through
  // a stop when the handbrake is held, even with reverse or throttle pressed.
  const drive =
    opposing || (hand && speed === 0)
      ? 0
      : brake
        ? -5 * brake
        : accel * (gas || 0);
  const drag =
    speed * ((water ? 0.43 : off ? 0.54 : 0.023) * contact + speed * 0.0028);
  const rearDrag = 4.8 * grip * pressure * Math.cos(slip);
  const braking = opposing
    ? brakingForce * (v > 0 ? brake : gas) * Math.sqrt(grip)
    : rearDrag + (!gas && !brake ? 1.4 : 0);
  const scrub = 4 * grip * Math.sin(slip) ** 2;
  v += dt * contact * drive * Math.sqrt(grip) * (1 - 0.86 * pressure);
  v =
    Math.sign(v) *
    Math.max(0, Math.abs(v) - dt * ((braking + scrub) * contact + drag));
  car.v = Math.max(-10, v);

  const moving = clamp(Math.abs(car.v) / 9, 0, 1);
  const steeringRate =
    (steer * Math.sign(car.v) * moving * steering * contact) /
    (1 + Math.abs(car.v) * 0.022);
  // Approximate lateral motion at the rear contact patch, 1.25 m behind the centre.
  // Removing the rear cornering force leaves the front tyres turning the body.
  const rearSlip =
    -Math.sin(slip) +
    ((steeringRate + car.yawMomentum) * 1.25) / Math.max(4, speed);
  const lostGrip = rearLock * moving;
  const yawTarget = lostGrip * clamp(rearSlip * 3.8, -1.12, 1.12);
  car.yawMomentum = approach(
    car.yawMomentum,
    yawTarget,
    5 + 6 * grip * (1 - lostGrip),
    dt,
  );
  const yawRate = clamp(
    steeringRate + car.yawMomentum * moving * contact,
    (-1.47 - car.angle) / dt,
    (1.47 - car.angle) / dt,
  );
  car.angle = clamp(car.angle + yawRate * dt, -1.47, 1.47);

  // The travel direction catches up gradually. A short pull preserves momentum,
  // while a sustained lock spends more of the tyre friction budget on braking.
  const recovery =
    stability * (gas ? 0.88 : 1.12) * (slip * yawRate > 0 ? 1.35 : 1);
  const follow =
    contact *
    (grip * (recovery * (1 - lostGrip) + 1.15 * lostGrip) + (1 - moving) * 5);
  const inertia = Math.min(1, Math.abs(car.v) / 20 + 0.47 * lostGrip);
  car.slip = clamp(
    slip - (yawRate * inertia + slip * follow) * dt,
    -0.99,
    0.99,
  );
  return yawRate;
}

export function rollWheels(wheels, car, dt) {
  for (const wheel of wheels) {
    const front = wheel.position.z < 0;
    const rolling = front ? 1 : 1 - car.rearLock;
    wheel.rotation.order = "YXZ";
    wheel.rotation.x -=
      (car.v * Math.cos(car.slip) * rolling * dt) /
      (wheel.userData.radius || 0.36);
    if (front) wheel.rotation.y = car.steer * 0.38;
  }
}

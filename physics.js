import {
  vehicleState,
  stepVehicle as updateHandling,
  rollWheels,
} from "./handling.js";
import { resolveImpacts } from "./impacts.js";
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const approach = (value, target, rate, dt) =>
  value + (target - value) * -Math.expm1(-rate * dt);

const gravity = 9.81;
const droop = 0.145;
const bumpStop = 0.112;

// Order matches the garage. Spring and damper rates are normalized by corner mass.
const setups = [
  {
    spring: 169,
    damping: 16,
    steering: 1.48,
    brake: 15,
    stability: 6,
    spool: 5,
  },
  {
    spring: 144,
    damping: 14,
    steering: 1.57,
    brake: 14,
    stability: 5.3,
    spool: 2.5,
  },
  {
    spring: 210,
    damping: 19,
    steering: 1.54,
    brake: 16.4,
    stability: 6.7,
    spool: 6,
  },
  {
    spring: 182,
    damping: 17,
    steering: 1.44,
    brake: 16,
    stability: 6.4,
    spool: 5.5,
  },
];

function sampleRoad(body, course) {
  const sin = Math.sin(body.angle),
    cos = Math.cos(body.angle);
  for (const corner of body.corners) {
    const { x, z } = corner;
    corner.previous = corner.floor;
    corner.floor = course.ground(
      body.d + sin * x - cos * z,
      body.X + cos * x + sin * z,
    );
  }
}

export function resetVehicle(body, course, car, vehicle, pos) {
  const corners = car.userData.wheels.map((wheel) => {
    const rest = (wheel.userData.restY ??= wheel.position.y);
    wheel.position.y = rest;
    wheel.rotation.order = "YXZ";
    wheel.rotation.x = wheel.rotation.y = 0;
    return {
      wheel,
      rest,
      x: wheel.position.x * car.scale.x,
      z: wheel.position.z * car.scale.z,
    };
  });
  const centerZ = corners.reduce((sum, c) => sum + c.z, 0) / 4;
  for (const c of corners) c.arm = c.z - centerZ;
  Object.assign(body, {
    d: pos,
    X: course.x(pos),
    ...vehicleState(course.yaw(pos)),
    boost: 0,
    damage: 0,
    impact: 0,
    hitCooldown: 0,
    grip: 1,
    airborne: false,
    corners,
    heave: 0,
    pitchRate: 0,
    rollRate: 0,
    pitchMoment: corners.reduce((sum, c) => sum + c.arm ** 2, 0),
    rollMoment: corners.reduce((sum, c) => sum + c.x ** 2, 0),
  });
  sampleRoad(body, course);
  const mean = corners.reduce((sum, c) => sum + c.floor, 0) / 4;
  body.pitch = Math.atan(
    -corners.reduce((sum, c) => sum + c.arm * c.floor, 0) / body.pitchMoment,
  );
  body.roll = Math.atan(
    corners.reduce((sum, c) => sum + c.x * c.floor, 0) / body.rollMoment,
  );
  body.height = mean + Math.sin(body.pitch) * centerZ;
  poseWheels(body, car, 0);
}

function compression(body, c) {
  return (
    c.floor -
    body.height +
    c.z * Math.sin(body.pitch) -
    c.x * Math.sin(body.roll)
  );
}

function poseWheels(body, car, dt) {
  let load = 0;
  for (const c of body.corners) {
    const travel = compression(body, c);
    const wheel = c.wheel;
    wheel.position.y = c.rest + clamp(travel, -droop, bumpStop) / car.scale.y;

    load += clamp((travel + droop) / 0.09, 0, 1);
  }
  rollWheels(car.userData.wheels, body, dt);
  body.airborne = load === 0;
  body.grip = body.airborne ? 0 : approach(body.grip, load / 4, 25, dt);
}

function suspension(body, course, car, setup, acceleration, yawRate, dt) {
  sampleRoad(body, course);
  const dive = clamp(acceleration * 0.003, -0.05, 0.04);
  const lean = clamp(body.v * yawRate * 0.003, -0.06, 0.06);
  // Aero load builds with speed. The progressive springs take up part of
  // this load, letting the chassis settle slightly at high speed.
  const downforce = 0.0045 * body.v ** 2;
  let lift = 0,
    pitch = 0,
    roll = 0;
  for (const c of body.corners) {
    const travel = compression(body, c);
    // A tyre at full extension cannot pull the chassis down over a crest.
    if (travel <= -droop) continue;
    const relativeSpeed =
      (c.floor - c.previous) / dt -
      body.heave +
      c.arm * body.pitchRate -
      c.x * body.rollRate;
    const force = clamp(
      gravity +
        downforce * 0.8 +
        setup.spring * (travel - dive * c.arm - lean * c.x) +
        setup.damping * relativeSpeed,
      0,
      6 * gravity,
    );
    lift += force;
    pitch -= force * c.arm;
    roll += force * c.x;
  }
  body.heave += (lift / 4 - gravity - downforce) * dt;
  body.pitchRate += (pitch / body.pitchMoment - 1.8 * body.pitchRate) * dt;
  body.rollRate += (roll / body.rollMoment - 2.5 * body.rollRate) * dt;
  body.height += body.heave * dt;
  body.pitch = clamp(body.pitch + body.pitchRate * dt, -0.49, 0.49);
  body.roll = clamp(body.roll + body.rollRate * dt, -0.32, 0.32);
  let bottomed = 0;
  for (const c of body.corners)
    bottomed = Math.max(bottomed, compression(body, c) - bumpStop);
  if (bottomed > 0) {
    body.height += bottomed;
    body.heave = Math.max(body.heave, 0);
  }
  poseWheels(body, car, dt);
}

function laneOffset(body, course) {
  return (body.X - course.x(body.d)) * Math.cos(course.yaw(body.d));
}

// Called in substeps of at most 10 ms. Returning true requests a recovery.
export function stepVehicle(body, course, car, vehicle, keys, dt) {
  if (dt <= 0) return false;
  const setup = setups[vehicle];
  const offset = laneOffset(body, course);
  const off = Math.abs(offset) > 4.32;
  const ice = course.onIce?.(body.d);
  const water = course.inWater?.(body.d);
  const grip = course.grip * (off ? 0.55 : 1) * (ice ? 0.42 : water ? 0.68 : 1);
  const gas = keys.KeyW || keys.ArrowUp ? 1 : clamp(keys.throttle ?? 0, 0, 1);
  const brake = keys.KeyS || keys.ArrowDown ? 1 : clamp(keys.brake ?? 0, 0, 1);
  const hand = keys.Space;
  const turn = clamp(
    Number(!!(keys.KeyA || keys.ArrowLeft)) -
      Number(!!(keys.KeyD || keys.ArrowRight)) +
      (keys.axis ?? 0),
    -1,
    1,
  );
  body.boost = approach(body.boost, gas, gas ? setup.spool : 8, dt);
  const previous = body.v;
  const accel =
    car.userData.powerToWeight *
    33 *
    (0.65 + 0.35 * body.boost) *
    (1 - 0.42 * body.damage);
  const rate = updateHandling(
    body,
    {
      turn,
      gas,
      brake,
      hand,
      accel,
      grip,
      off,
      water,
      contact: body.grip,
      brakingForce: setup.brake * (1 - 0.18 * body.damage),
      steering: setup.steering * (1 - 0.24 * body.damage) * (ice ? 0.7 : 1),
      stability: setup.stability,
    },
    dt,
  );
  body.X -= Math.sin(body.angle + body.slip) * body.v * dt;
  body.d += Math.cos(body.angle + body.slip) * body.v * dt;
  resolveImpacts(body, course.obstacles, dt);
  if (body.d < -5) return true;
  // Catch the car on the outer bank. Keep the driver's heading, so they
  // can steer back on or reverse instead of jumping to the centre line.
  const nextOffset = laneOffset(body, course);
  const overshoot = Math.abs(nextOffset) - (course.obstacles ? 7.1 : 5.85);
  if (overshoot > 0) {
    body.X -=
      (Math.sign(nextOffset) * overshoot) / Math.cos(course.yaw(body.d));
    body.v *= Math.exp(-overshoot * 1.8);
  }
  suspension(body, course, car, setup, (body.v - previous) / dt, rate, dt);
  return false;
}

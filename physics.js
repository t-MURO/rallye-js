import { stepWear, wearEffects } from "./service.js";
import { historic } from "./historic.js";
import {
  vehicleState,
  stepVehicle as updateHandling,
  rollWheels,
} from "./handling.js";
import {
  prepareRunningGear,
  tireCondition,
  updateHeat,
  cutRuts,
  sampleRuts,
} from "./running-gear.js";
import { drivetrains, resetDrivetrain, stepDrivetrain } from "./drivetrain.js";
import { resolveImpacts } from "./impacts.js";
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const approach = (value, target, rate, dt) =>
  value + (target - value) * -Math.expm1(-rate * dt);

const gravity = 9.81;
const droop = 0.145;
const bumpStop = 0.112;

// Effective on-road friction multipliers by road condition and fitted compound.
// Stage grip and weather still set the ceiling for a correctly matched tyre.
export const tireOptions = ["Auto", "Tarmac", "Gravel", "Wet", "Snow"];
const compounds = {
  Tarmac: {
    Tarmac: 1,
    Gravel: 0.81,
    Wet: 0.87,
    Snow: 0.68,
    Ice: 0.54,
    Verge: 0.68,
  },
  Gravel: {
    Tarmac: 0.86,
    Gravel: 1,
    Wet: 0.88,
    Snow: 0.78,
    Ice: 0.69,
    Verge: 1,
  },
  Wet: {
    Tarmac: 0.92,
    Gravel: 0.85,
    Wet: 1,
    Snow: 0.72,
    Ice: 0.61,
    Verge: 0.78,
  },
  Snow: {
    Tarmac: 0.76,
    Gravel: 0.83,
    Wet: 0.79,
    Snow: 1,
    Ice: 1.21,
    Verge: 0.88,
  },
};

export function recommendedTires(surface, weather) {
  if (weather === "Snow" || surface === "Snow") return "Snow";
  if (weather === "Rain") return "Wet";
  return surface === "Tarmac" ? "Tarmac" : "Gravel";
}

function laneOffset({ X, d }, course) {
  return course.route ? X : (X - course.x(d)) * Math.cos(course.yaw(d));
}

function beyondEdge(position, course) {
  return (
    Math.abs(laneOffset(position, course)) >
    (course.halfWidth?.(position.d) ?? 4.32)
  );
}

function sampleTires(body, course, tireGrip = 1) {
  const dry = recommendedTires(course.surface);
  const road = recommendedTires(course.surface, course.weather);
  const compound = Object.hasOwn(compounds, body.tires) ? body.tires : road;
  body.compound = compound;
  const tire = compounds[compound];
  const wet = course.wetness ?? Number(course.weather === "Rain");
  const snow = course.snowfall ?? Number(course.weather === "Snow");
  // Blend the road as precipitation starts or clears. A permanent snowpack
  // stays snowy and Auto always supplies the best available compound.
  const damp =
    dry === "Snow" ? tire.Snow : tire[dry] + (tire.Wet - tire[dry]) * wet;
  const roadGrip =
    compound === body.tires ? damp + (tire.Snow - damp) * snow : 1;
  let total = 0;
  for (const wheel of body.corners) {
    const { d } = wheel;
    const off = beyondEdge(wheel, course);
    const ice = course.onIce?.(d);
    const water = course.inWater?.(d);
    wheel.surface = off ? "Verge" : ice ? "Ice" : water ? "Wet" : road;
    const rutGrip = sampleRuts(body, wheel, laneOffset(wheel, course));
    wheel.floor = wheel.ground - wheel.rut;
    wheel.condition = tireCondition(body, wheel);
    wheel.grip =
      rutGrip *
      course.grip *
      tireGrip *
      (off
        ? 0.55 * tire.Verge
        : ice
          ? 0.42 * tire.Ice
          : water
            ? 0.68 * tire.Wet
            : roadGrip);
    total += wheel.grip;
  }
  return total / body.corners.length;
}

// Order matches the garage. Spring and damper rates are normalized by corner mass.
const midEngine = new Set(["stratos", "037", "205", "rs200", "s4"]);
const setups = [
  {
    spring: 169,
    damping: 16,
    steering: 1.48,
    brake: 15,
    stability: 6,
  },
  {
    spring: 144,
    damping: 14,
    steering: 1.57,
    brake: 14,
    stability: 5.3,
  },
  {
    spring: 210,
    damping: 19,
    steering: 1.54,
    brake: 16.4,
    stability: 6.7,
  },
  {
    spring: 182,
    damping: 17,
    steering: 1.44,
    brake: 16,
    stability: 6.4,
  },
  ...historic.map(({ chassis, slug }) => ({
    ...chassis,
    rearEngine: midEngine.has(slug),
  })),
];

function sampleRoad(body, course) {
  const sin = Math.sin(body.angle),
    cos = Math.cos(body.angle);
  const center = course.route?.point(body.d, body.X);
  for (const corner of body.corners) {
    const { x, z } = corner;
    corner.previous = corner.floor;
    const dx = cos * x + sin * z,
      dz = cos * z - sin * x;
    if (center) {
      // Wheel offsets live on the chassis, so project all four contact
      // patches separately on a tight corner or while sliding sideways.
      const p = course.route.project(center.x + dx, center.z + dz, body.d);
      corner.d = p.d;
      corner.X = p.offset;
    } else {
      corner.d = body.d - dz;
      corner.X = body.X + dx;
    }
    corner.ground = course.ground(corner.d, corner.X);
    corner.floor = corner.ground - (corner.rut ?? 0);
  }
}

export function resetVehicle(body, course, car, vehicle, pos, recover = false) {
  const previous = recover ? body.corners : null;
  const corners = car.userData.wheels.map((wheel) => {
    const rest = (wheel.userData.restY ??= wheel.position.y);
    wheel.position.y = rest;
    wheel.rotation.order = "YXZ";
    wheel.rotation.x = wheel.rotation.y = wheel.rotation.z = 0;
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
    footprint: car.userData.footprint,
    X: course.route ? 0 : course.x(pos),
    ...vehicleState(course.yaw(pos)),
    damage: body.wear?.damage ?? 0,
    impact: 0,
    impactEnd: null,
    dentedEnd: recover ? body.dentedEnd : null,
    hitCooldown: 0,
    grip: 1,
    airborne: false,
    corners,
    wheelbase:
      Math.max(...corners.map((w) => w.z)) -
      Math.min(...corners.map((w) => w.z)),
    heave: 0,
    pitchRate: 0,
    rollRate: 0,
    pitchMoment: corners.reduce((sum, c) => sum + c.arm ** 2, 0),
    rollMoment: corners.reduce((sum, c) => sum + c.x ** 2, 0),
  });
  prepareRunningGear(body, course, previous);
  resetDrivetrain(body, vehicle);
  sampleRoad(body, course);
  sampleTires(body, course);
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
    c.travel = clamp(travel, -droop, bumpStop);
    wheel.position.y = c.rest + c.travel / car.scale.y;
    c.camber = Math.sign(c.x) * (0.014 + c.travel * 0.26);

    c.contact = clamp((travel + droop) / 0.09, 0, 1);
    load += c.contact;
  }
  rollWheels(car.userData.wheels, body, dt);
  body.airborne = load === 0;
  body.grip = body.airborne ? 0 : approach(body.grip, load / 4, 25, dt);
}

function suspension(
  body,
  course,
  car,
  setup,
  acceleration,
  yawRate,
  dt,
  condition,
) {
  sampleRoad(body, course);
  const dive = clamp(acceleration * 0.003, -0.05, 0.04);
  const lean = clamp(
    body.v * Math.cos(body.slip) * yawRate * 0.003,
    -0.06,
    0.06,
  );
  // Aero load builds with speed. The progressive springs take up part of
  // this load, letting the chassis settle slightly at high speed.
  const downforce = 0.0045 * body.v ** 2;
  const spring =
    (setup.spring * condition.spring * (body.tune?.springs ?? 100)) / 100;
  const damper =
    (setup.damping * condition.damping * (body.tune?.damping ?? 100)) / 100;
  for (const [a, b] of body.axles) {
    // The anti-roll bar only resists a difference in travel across its axle.
    const twist = (compression(body, a) - compression(body, b)) * spring * 0.12;
    a.bar = twist;
    b.bar = -twist;
  }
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
        spring * (travel - dive * c.arm - lean * c.x) +
        c.bar +
        4200 * Math.max(0, travel - 0.074) ** 2 +
        damper * (relativeSpeed < 0 ? 1.12 : 0.91) * relativeSpeed,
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

function moveVehicle(body, course, dt) {
  const dx = -Math.sin(body.angle + body.slip) * body.v * dt;
  const dz = -Math.cos(body.angle + body.slip) * body.v * dt;
  if (course.route) {
    // Integrate in world space. A metre on the inside of a bend advances
    // further along the road than a metre on the outside.
    const center = course.route.point(body.d, body.X);
    const p = course.route.project(center.x + dx, center.z + dz, body.d);
    body.d = p.d;
    body.X = p.offset;
  } else {
    body.X += dx;
    body.d -= dz;
  }
}

// Called in substeps of at most 10 ms. Returning true requests a recovery.
export function stepVehicle(body, course, car, vehicle, keys, dt) {
  if (dt <= 0) return false;
  const setup = setups[vehicle];
  const off = beyondEdge(body, course);
  const water = course.inWater?.(body.d);
  const condition = wearEffects(body);
  const grip = sampleTires(body, course, condition.grip);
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
  const previous = body.v * Math.cos(body.slip);
  const before = body.gear;
  const { accel, frontShare, engineBrake, braking } = stepDrivetrain(
    body,
    vehicle,
    { gas, brake, hand, shift: keys.shift },
    dt,
  );
  const shifted = before !== body.gear && body.shiftTimer > 0;
  if (shifted) {
    const delay = body.shiftTimer * (condition.shift - 1);
    body.shiftTimer += delay;
    body.shiftCooldown += delay;
  }
  const rate = updateHandling(
    body,
    {
      turn,
      gas,
      brake,
      hand,
      drive: accel * condition.power,
      frontShare,
      engineBrake,
      braking,
      grip,
      off,
      water,
      contact: body.grip,
      brakingForce: setup.brake * condition.braking,
      steering: setup.steering * condition.steering,
      stability: setup.stability,
    },
    dt,
  );
  body.yawRate = rate;
  updateHeat(body, course, drivetrains[vehicle].mass, dt);
  cutRuts(body, dt);
  if (course.route?.grade) {
    // Gravity acts along the track, even when the car is pointing back uphill.
    // Fade to a hold at walking speed so the starting grid and stops are stable.
    const slope = course.route.grade(body.d);
    const heading = body.angle + body.slip - course.yaw(body.d);
    const downhill =
      (-gravity * slope * Math.cos(heading)) / Math.hypot(1, slope);
    body.v += downhill * body.grip * Math.min(1, Math.abs(body.v)) * dt;
  }
  moveVehicle(body, course, dt);
  resolveImpacts(body, course.obstacles, dt, course.route);
  if (body.impact && body.impactEnd) body.dentedEnd = body.impactEnd;
  const recover = body.d < -5;
  // Catch the car on the outer bank. Keep the driver's heading, so they
  // can steer back on or reverse instead of jumping to the centre line.
  const nextOffset = laneOffset(body, course);
  const verge =
    (course.halfWidth?.(body.d) ?? 4.35) + (course.obstacles ? 2.75 : 1.5);
  const overshoot = Math.abs(nextOffset) - verge;
  if (overshoot > 0) {
    body.X -=
      (Math.sign(nextOffset) * overshoot) /
      (course.route ? 1 : Math.cos(course.yaw(body.d)));
    body.v *= Math.exp(-overshoot * 1.8);
  }
  const acceleration = (body.v * Math.cos(body.slip) - previous) / dt;
  const wasAirborne = body.airborne;
  const verticalSpeed = body.heave;
  suspension(body, course, car, setup, acceleration, rate, dt, condition);
  if (body.wear) {
    // Landing load is relative to the moving road contact. A descending
    // chassis on a downhill slope can touch down almost without a jolt.
    let landingSpeed = 0;
    if (wasAirborne && !body.airborne) {
      for (const c of body.corners)
        if (c.contact) {
          const rise = (c.floor - c.previous) / dt;
          landingSpeed = Math.max(
            landingSpeed,
            rise - verticalSpeed + c.arm * body.pitchRate - c.x * body.rollRate,
          );
        }
    }
    stepWear(body, dt, {
      surface: course.surface,
      off,
      water,
      shifted,
      landingSpeed,
      rearEngine: setup.rearEngine,
    });
  }
  return recover;
}

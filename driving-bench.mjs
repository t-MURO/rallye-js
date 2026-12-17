import { cars } from "./garage.js";
import { drivetrains } from "./drivetrain.js";
import { resetVehicle, stepVehicle } from "./physics.js";
import assert from "node:assert/strict";

// Constant road profiles isolate drivetrain changes from the location of turns,
// crests and obstacles. The browser test drives the generated stages.
const profiles = [
  ["Tarmac", "Clear", 1],
  ["Gravel", "Clear", 0.82],
  ["Tarmac", "Rain", 0.78],
  ["Snow", "Snow", 0.6 * 0.67],
];
const wheels = [-1.25, 1.25].flatMap((z) =>
  [-0.77, 0.77].map((x) => ({
    position: { x, y: 0.33, z },
    rotation: {},
    userData: { radius: 0.33 },
  })),
);
const car = { userData: { wheels }, scale: { x: 1, y: 1, z: 1 } };
const flat = () => 0;

function measure(i, [surface, weather, grip]) {
  const course = {
    x: flat,
    y: flat,
    yaw: flat,
    ground: flat,
    surface,
    weather,
    grip,
  };
  const b = { tires: "Auto" };
  resetVehicle(b, course, car, i, 0);
  const shifts = [];
  let launch,
    braking,
    topSpeed = 0;
  for (let n = 1; n <= 4500; n++) {
    const gear = b.gear;
    stepVehicle(b, course, car, i, { throttle: 1 }, 0.01);
    if (b.gear !== gear) shifts.push(b.gear);
    if (b.v * 3.6 >= 100 && !launch) {
      launch = n / 100;
      braking = { d: b.d, v: 100 / 3.6, gear: b.gear };
    }
    topSpeed = Math.max(topSpeed, b.v * 3.6);
  }
  assert.ok(launch && b.v > 100 / 3.6, "Unable to accelerate to 100 km/h");
  assert.ok(
    shifts.every((g, j) => g === j + 2),
    "Automatic shifted back under steady acceleration",
  );
  assert.equal(b.X, 0);
  assert.equal(b.angle, 0);
  resetVehicle(b, course, car, i, braking.d);
  Object.assign(b, braking);
  for (let n = 1; n <= 1200 && b.v > 0.05; n++)
    stepVehicle(b, course, car, i, { brake: 1 }, 0.01);
  assert.ok(b.v <= 0.05 && b.v >= -0.05, "Could not stop");
  return {
    car: cars[i][0],
    surface,
    weather,
    compound: b.compound,
    "0–100 s": launch,
    "100–0 m": Number((b.d - braking.d).toFixed(1)),
    "max km/h": Math.round(topSpeed),
    gears: shifts.length + 1,
  };
}
assert.equal(cars.length, drivetrains.length);
const results = [];
for (let i = 0; i < cars.length; i++) {
  assert.equal(cars[i][3], drivetrains[i].mass);
  const data = profiles.map((p) => measure(i, p));
  assert.ok(data[0]["100–0 m"] < data.at(-1)["100–0 m"]);
  results.push(...data);
}
console.table(results);

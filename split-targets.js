import { sampleClimate } from "./climate.js";

// Cumulative passage times through the four timing controls. A spin or a
// reverse manoeuvre must not move a control that the ghost already passed.
export function ghostTargets(trace, length) {
  const splits = [];
  for (let i = 1; i < trace.length && splits.length < 3; i++) {
    const a = trace[i - 1],
      b = trace[i];
    while (splits.length < 3 && b.d >= (length * (splits.length + 1)) / 4) {
      const target = (length * (splits.length + 1)) / 4;
      const dt = b.time - a.time;
      const fraction =
        dt > 0.4 || b.d === a.d ? 1 : (target - a.d) / (b.d - a.d);
      splits.push(a.time + fraction * dt);
    }
  }
  if (splits.length !== 3) return null;
  splits.push(trace.at(-1).time);
  return splits;
}

// The seeded rivals have a known overall stage time. Divide it between the
// sectors according to the bends, road surface and weather in each one.
// This speed profile is only used for timing, never to steer or assist a car.
export function rivalTargets(course, total, mode, baseGrip = course.grip) {
  const count = 4 * Math.ceil(course.len / 20);
  const metres = course.len / count;
  const speeds = new Float64Array(count + 1);
  const grip = new Float64Array(count + 1);
  const sample = {};
  for (let i = 0; i <= count; i++) {
    const d = i * metres;
    sampleClimate(mode, course.biome, i / count, sample);
    grip[i] = baseGrip * sample.grip * (course.onIce?.(d) ? 0.48 : 1);
    const angle = course.route.yaw(d + 5) - course.route.yaw(d - 5);
    const bend = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) / 10;
    const corner = Math.sqrt((9.4 * grip[i]) / Math.max(bend, 0.001));
    speeds[i] = Math.max(6, Math.min(course.inVillage?.(d) ? 16 : 28, corner));
  }
  // Propagate braking constraints backwards, then accelerate from rest.
  for (let i = count - 1; i >= 0; i--)
    speeds[i] = Math.min(
      speeds[i],
      Math.sqrt(speeds[i + 1] ** 2 + 12 * grip[i] * metres),
    );
  speeds[0] = 0;
  let time = 0;
  const targets = [];
  for (let i = 1; i <= count; i++) {
    speeds[i] = Math.min(
      speeds[i],
      Math.sqrt(speeds[i - 1] ** 2 + 9 * grip[i] * metres),
    );
    time += (2 * metres) / (speeds[i] + speeds[i - 1]);
    if (i % (count / 4) === 0) targets.push(time);
  }
  return targets.map((t) => (t / time) * total);
}

export function signedGap(delta, places = 2) {
  if (Math.abs(delta) < 0.5 * 10 ** -places) return "±" + (0).toFixed(places);
  return (delta < 0 ? "−" : "+") + Math.abs(delta).toFixed(places);
}

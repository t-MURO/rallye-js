import {
  boardId,
  boardSetup,
  driverName,
  fileLimit,
  validSetup,
} from "./competition.js";
import { previewRoute } from "./locations.js";
import { roadProfile } from "./road-profile.js";
import { decode, routeSignature } from "./trace.js";

// Build the same centreline and contact mesh as the game without constructing
// scenery or a WebGL context. Bound the server's cache of large terrain grids.
const profiles = new Map();
export function courseFor({ stage, variant, reverse }) {
  const key = [stage, variant, reverse].join("/");
  if (!profiles.has(key)) {
    const info = previewRoute(stage, variant, reverse);
    const { x, ground } = roadProfile(info);
    const signature = routeSignature({ ...info, x, ground });
    if (profiles.size >= 3) profiles.delete(profiles.keys().next().value);
    profiles.set(key, { signature, ground, len: info.len, route: info.route });
  }
  return profiles.get(key);
}

export class RunError extends Error {}
function requireRun(ok, message) {
  if (!ok) throw new RunError(message);
}

// This is a plausibility check, not authoritative physics. The browser
// submits positions and a clock, never code, assets or an arbitrary URL.
export function verifyRun(run, { now, board } = {}) {
  requireRun(run?.version === 1 && validSetup(run), "Invalid Rallye JS ghost.");
  const name = driverName(run.name);
  requireRun(name, "Enter a driver name with 1–20 letters, numbers or spaces.");
  const {
    stage,
    variant,
    reverse,
    vehicle,
    conditions,
    daylight,
    event,
    timeMs,
    penalties,
    signature,
    trace,
    tires,
    manual,
  } = run;
  const id = boardId(run);
  const expected = boardSetup(id);
  requireRun(
    !!expected && event === expected.event && (!board || id === board),
    "Wrong leaderboard.",
  );
  requireRun(
    ["Auto", "Tarmac", "Gravel", "Wet", "Snow"].includes(tires) &&
      typeof manual === "boolean",
    "Invalid setup.",
  );
  if (event !== "open") {
    requireRun(
      [
        "stage",
        "variant",
        "reverse",
        "vehicle",
        "conditions",
        "daylight",
        "tires",
      ].every((k) => run[k] === expected[k]),
      "The car or setup does not match the challenge.",
    );
    if (now !== undefined)
      requireRun(
        now >= expected.from && now < expected.until,
        "This challenge has closed.",
      );
  }
  requireRun(
    Number.isSafeInteger(timeMs) &&
      timeMs > 0 &&
      timeMs <= 3_600_000 &&
      Number.isSafeInteger(penalties) &&
      penalties >= 0 &&
      penalties % 3 === 0 &&
      penalties * 1000 < timeMs,
    "Invalid clock or recovery penalty.",
  );
  requireRun(
    typeof trace === "string" &&
      trace.length < fileLimit &&
      trace.length % 4 === 0 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(trace),
    "Invalid ghost data.",
  );
  const course = courseFor(run);
  requireRun(
    signature === course.signature,
    "This ghost was recorded on a different road layout.",
  );
  let poses;
  try {
    poses = decode(trace);
  } catch {
    throw new RunError("Unreadable ghost.");
  }
  const { route, ground, len } = course;
  const duration = timeMs / 1000 - penalties;
  requireRun(
    duration >= len / 78 &&
      poses.length >= duration * 7 &&
      poses.length <= duration * 12 + penalties + 5,
    "Implausible distance or recording length.",
  );
  const start = poses[0],
    end = poses.at(-1);
  requireRun(
    start.time === 0 && Math.abs(start.d) < 0.1 && Math.abs(start.X) < 0.1,
    "Missing start.",
  );
  requireRun(
    end.d >= len - 0.01 &&
      end.d <= len + 2 &&
      Math.round(end.time * 1000) === timeMs,
    "The finish and clock do not agree.",
  );
  let previous,
    previousPoint,
    recoveryTime = 0;
  for (const pose of poses) {
    const { time, X, d, height, pitch, roll, angle } = pose;
    requireRun(
      d >= -5.2 &&
        d <= len + 2 &&
        Math.abs(X) <= 8.2 &&
        Math.abs(angle) <= 3.143 &&
        Math.abs(roll) <= 0.33 &&
        Math.abs(pitch) <= 0.5,
      "Pose outside the course.",
    );
    const clearance = height - ground(d, X);
    requireRun(
      clearance >= -1.6 && clearance <= 12,
      "Ghost leaves the road surface.",
    );
    const point = route.point(d, X);
    if (previous) {
      const dt = time - previous.time;
      // A recovery adds three seconds and recentres the car at its current
      // progress. Downsampling can combine consecutive recoveries.
      const wait = Math.floor((dt + 0.001) / 3) * 3;
      recoveryTime += wait;
      const moving = dt - wait;
      requireRun(
        dt >= 0 &&
          moving >= -0.001 &&
          moving <= 0.17 &&
          Math.abs(d - previous.d) <= Math.max(0, moving) * 195 + 2 &&
          Math.hypot(point.x - previousPoint.x, point.z - previousPoint.z) <=
            Math.max(0, moving) * 90 + 1.6 + (wait ? 8.2 : 0),
        "Unexpected movement or clock gap.",
      );
    }
    previousPoint = point;
    previous = pose;
  }
  requireRun(
    recoveryTime === penalties,
    "Recovery penalties do not match the trace.",
  );
  return {
    version: 1,
    name,
    event,
    stage,
    variant,
    reverse,
    vehicle,
    conditions,
    daylight,
    tires,
    manual,
    signature,
    timeMs,
    penalties,
    trace,
  };
}

import { encode } from "./trace.js";
import { courseFor } from "./verify-run.js";
import { challenge } from "./competition.js";

export function recording(
  setup = challenge("daily", Date.UTC(2026, 11, 17, 9)),
  kph = 72,
) {
  const course = courseFor(setup);
  const frames = Math.ceil((course.len * 72) / kph);
  const trace = encode(
    Array.from({ length: frames + 1 }, (_, i) => {
      const d = (course.len * i) / frames;
      return {
        d,
        time: i / 20,
        X: 0,
        height: course.ground(d, 0),
        pitch: 0,
        roll: 0,
        angle: course.route.yaw(d),
      };
    }),
  );
  return {
    ...setup,
    version: 1,
    name: "B. Alpine",
    signature: course.signature,
    trace,
    timeMs: frames * 50,
    penalties: 0,
    manual: false,
  };
}

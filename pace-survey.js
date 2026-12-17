// Survey once at stage load. World routes already use arc length, while the
// small straight-strip courses used by tooling can have a lateral profile.
const gradeFor = (curvature) =>
  1 + [18, 26, 36, 52, 80].filter((radius) => curvature < 1 / radius).length;

function corner(curves, start, end, hairpins) {
  let total = 0,
    weighted = 0,
    peak = 0,
    entry = 0,
    exit = 0;
  for (const { change, at, rate } of curves) {
    total += change;
    weighted += change * at;
    peak = Math.max(peak, rate);
    if (at < start + (end - start) * 0.42) entry = Math.max(entry, rate);
    if (at > start + (end - start) * 0.58) exit = Math.max(exit, rate);
  }
  if (Math.abs(total) < 0.21 || peak < 1 / 140) return;
  const apex = weighted / total;
  const hairpin =
    Math.abs(total) > 2.6 || hairpins.some((d) => Math.abs(d - apex) < 7);
  const side = total > 0 ? "left" : "right";
  const tightens =
    !hairpin &&
    end - start >= 36 &&
    exit > entry * 1.55 &&
    gradeFor(exit) < gradeFor(entry);
  const grade = hairpin ? 1 : gradeFor(tightens ? entry : peak);
  const long = !hairpin && !tightens && end - start >= 85;
  const name = side === "left" ? "↰ LEFT" : "RIGHT ↱";
  const label = hairpin
    ? "HAIRPIN " + side.toUpperCase()
    : name +
      " " +
      grade +
      (tightens ? " › " + gradeFor(exit) : long ? " LONG" : "");
  const voice = hairpin
    ? "hairpin " + side
    : side +
      " " +
      grade +
      (tightens ? " tightens " + gradeFor(exit) : long ? " long" : "");
  return {
    kind: hairpin ? "hairpin" : "corner",
    side,
    grade,
    apex,
    // Warn at turn-in when the apex lies deep inside a long bend.
    at: Math.min(apex, start + (hairpin ? 6 : 14)),
    end,
    label,
    voice,
    danger: hairpin || gradeFor(peak) <= 2,
  };
}

const zones = {
  water: "inWater",
  ice: "onIce",
  bridge: "onBridge",
  crossing: "onCrossing",
  village: "inVillage",
  tunnel: "inTunnel",
};

function hazards(course, calls, distance) {
  const len = course.len;
  function add(kind, d, end = d) {
    if (d < 0 || d >= len) return;
    calls.push({
      kind,
      at: distance(d),
      end: distance(end),
      voice: kind,
      label: kind.toUpperCase(),
      danger: ["jump", "ice", "water", "crossing", "village"].includes(kind),
    });
  }
  for (const [kind, predicate] of Object.entries(zones)) {
    const sites = course.features?.filter?.((site) => site.type === kind);
    if (sites?.length) {
      for (const { start, end } of sites) add(kind, start, end);
      continue;
    }
    const inside = course[predicate];
    if (!inside) continue;
    let start = null;
    for (let d = 0; d <= len + 2; d += 2) {
      if (d < len && inside(d)) {
        start ??= d;
      } else if (start !== null) {
        add(kind, start, Math.min(d, len));
        start = null;
      }
    }
  }

  // Distinguish an ordinary blind crest from a sharp lip that can unload
  // the suspension at rally speeds. Suppress short-wave noise and potholes.
  const ground = course.ground;
  const jumps = [];
  if (ground) {
    let peak = 0,
      center;
    for (let d = 10; d <= len - 5; d += 2) {
      const curve =
        (2 * ground(d, 0) - ground(d - 5, 0) - ground(d + 5, 0)) / 25;
      if (
        curve > 0.0245 &&
        !course.inWater?.(d - 12) &&
        !course.inWater?.(d + 12)
      ) {
        if (curve > peak) {
          peak = curve;
          center = d;
        }
      } else if (peak) {
        if (center - (jumps.at(-1) ?? -Infinity) > 50) jumps.push(center);
        peak = 0;
      }
    }
  }
  for (const d of jumps) add("jump", d);
  for (const d of course.route?.crests ?? []) {
    if (!jumps.some((j) => Math.abs(j - d) < 32)) add("crest", d);
  }
}

// A feature at the turn-in belongs in the same instruction. Keep the corner
// descriptor available to the HUD and retain each obstacle's warning.
function combine(calls) {
  const merged = [];
  for (const call of calls.sort((a, b) => a.at - b.at)) {
    const last = merged.at(-1);
    if (
      !last ||
      last.combined ||
      call.at - last.at > 14 ||
      (last.side && call.side)
    ) {
      merged.push(call);
      continue;
    }
    const main = call.side ? call : last;
    merged[merged.length - 1] = {
      ...main,
      at: last.at,
      end: Math.max(last.end, call.end),
      combined: true,
      danger: last.danger || call.danger,
      label: last.label + " · " + call.label,
      voice: last.voice + ", " + call.voice,
    };
  }
  return merged;
}

export function survey(course) {
  const { len, route } = course;
  const yaw = route?.yaw ?? course.yaw;
  const count = Math.ceil(len / 2),
    step = len / count;
  const metres = new Float64Array(count + 1);
  function distance(d) {
    if (route) return d;
    const t = Math.max(0, Math.min(d / step, count));
    const i = Math.min(count - 1, Math.floor(t));
    return metres[i] + (metres[i + 1] - metres[i]) * (t - i);
  }
  const bends = [];
  const curves = [];
  let previousX = route ? 0 : (course.x?.(0) ?? 0),
    previousYaw = yaw(0),
    start = 0;
  function endBend(end) {
    const call = corner(curves, start, end, route?.hairpins ?? []);
    if (call) bends.push(call);
    curves.length = 0;
    start = end;
  }
  for (let i = 1; i <= count; i++) {
    const d = i * step;
    const lateral = route ? 0 : (course.x?.(d) ?? 0);
    const heading = yaw(d);
    const length = route ? step : Math.hypot(step, lateral - previousX);
    metres[i] = metres[i - 1] + length;
    const change = heading - previousYaw;
    if (curves.length && curves.at(-1).change * change <= 0)
      endBend(metres[i - 1]);
    if (change) {
      if (!curves.length) start = metres[i - 1];
      curves.push({
        change,
        at: metres[i] - length / 2,
        rate: Math.abs(change) / length,
      });
    }
    previousX = lateral;
    previousYaw = heading;
  }
  if (curves.length) endBend(metres[count]);
  hazards(course, bends, distance);
  const calls = combine(bends);
  const last = calls.at(-1);
  const finish = distance(len);
  if (last && finish - last.at < 35) {
    last.voice += " to finish";
    last.label += " · FINISH";
    last.toFinish = true;
  }
  calls.push({
    at: finish,
    end: finish,
    kind: "finish",
    label: "FINISH",
    voice: last?.toFinish ? "" : "finish",
  });
  return { calls, distance };
}

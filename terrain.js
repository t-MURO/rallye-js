import { stageFeatures } from "./landmarks.js";
// Road coordinates are metres down the stage and metres across the driving line.
// The 1 m rows include the apron before the start and beyond the finish.
const lanes = [
  -180, -55, -16, -9, -5.7, -4.8, -4.35, -4.14, -4, -3.15, -2, -1.35, -0.61, 0,
  0.61, 1.35, 2, 3.15, 4, 4.14, 4.35, 4.8, 5.7, 9, 16, 55, 180,
];
const first = -320;
const stride = lanes.length * 2;
const { sin, cos, abs, min, max } = Math;
const clamp = (v, lo, hi) => max(lo, min(hi, v));
function rise(distance, radius) {
  return abs(distance) < radius
    ? 0.5 + 0.5 * cos((Math.PI * distance) / radius)
    : 0;
}

export function makeTerrain(stage, { x, y, yaw, len }, rand) {
  const { inWater, inTunnel, onIce } = stageFeatures(stage, len);
  const sections = [];
  for (let start = 12; start < len; start += 65 + rand() * 55) {
    const center = start + 18 + rand() * 21;
    const bend = yaw(center + 7) - yaw(center - 7);
    sections.push({
      center,
      side: abs(bend) > 0.14 ? -Math.sign(bend) : rand() < 0.5 ? -1 : 1,
      strength: (0.7 + rand() * 0.5) * (abs(bend) > 0.4 ? 0.58 : 1),
    });
  }

  const roughness = [0.012, 0.003, 0.009, 0.021][stage];
  function relief(d, lane, section) {
    const fade = clamp(min(d - 6, len - d - 4) / 12, 0, 1);
    const edge = clamp((abs(lane) - 3.35) / 1.5, 0, 1);
    let height =
      roughness * (sin(d * 0.85 + lane) + 0.55 * sin(d * 1.54 - lane));
    height +=
      edge * (0.05 * sin(d * 1.3 + lane) + (stage === 2 ? 0.18 : 0.025));
    if (stage !== 1)
      height -=
        (stage === 2
          ? 0.055
          : stage === 3
            ? 0.066 + 0.035 * sin(d * 0.11)
            : 0.024) * rise(abs(lane) - 0.95, 0.83);
    if (!section) return fade * height;
    const dz = d - section.center;
    const across = lane * section.side;
    const rut = rise(across - 1.55, 2.15);
    let bump;
    switch (stage) {
      case 0: // Long gravel crests and a hollow on the exit
        bump = 0.59 * rise(dz, 10) - 0.17 * rise(dz - 11, 6);
        break;
      case 1: // Repaired asphalt and depressions beside the racing line
        bump =
          0.046 * rise(dz + 0.34 * lane, 2.5) -
          0.075 * rise(dz - 5, 3) * rise(across - 3, 1.9);
        break;
      case 2: // Snow blown across one wheel track
        bump =
          0.21 * rise(dz + across, 6) * (0.35 + rut) - 0.082 * rise(dz - 6, 4);
        break;
      default: // Washouts and corrugated dirt
        bump =
          -0.24 * rise(dz, 5) * (0.5 + rut) +
          0.077 * rise(dz - 9, 13) * sin(dz * 1.38 + lane * 0.4);
    }
    return fade * (height + bump * section.strength);
  }

  // Open the forest along the shore. Keep the water level across each lake.
  const lakes = [];
  if (stage === 0 || stage === 2) {
    for (let d = 120; d < len - 140; d += 470) {
      let center = d;
      for (let i = d; i < d + 220; i++) if (y(i) < y(center)) center = i;
      lakes.push({ center, level: y(center) - 0.75 });
    }
  }
  const last = Math.ceil((len + 260) / 80) * 80;
  const rows = new Float32Array((last - first + 1) * stride);
  const shore = [];
  const patches = [];
  for (let d = first; d <= last; d++) {
    const scale = 1 / cos(yaw(d)),
      center = x(d),
      base = y(d);
    const section = sections.find((s) => abs(d - s.center) < 27);
    const lake = lakes.find((l) => abs(d - l.center) < 55);
    if (lake) shore[d] = true;
    if (stage === 1 && section) patches[d] = d - section.center;
    const fordCenter = 160 + 720 * Math.round((d - 160) / 720);
    const ford =
      stage === 3 && inWater(fordCenter)
        ? rise(max(0, abs(d - fordCenter) - 6), 15)
        : 0;
    let index = (d - first) * stride;
    for (const lane of lanes) {
      const dist = abs(lane);
      const offset =
        dist <= 9
          ? lane * scale
          : Math.sign(lane) * max(dist, 11 * scale + (dist - 16));
      let height = base;
      if (dist <= 9) height += relief(d, lane, section);
      else if (lake && lane > 0 && lane < 180) height = lake.level;
      else if (stage === 1 && lane < 0)
        height +=
          dist === 16 ? 10 + 1.6 * sin(d * 0.26) + 0.65 * cos(d * 0.89) : 18;
      else
        height +=
          (dist === 16 ? 1.2 : dist === 55 ? 5 : 8) *
          (1 + 0.26 * sin(d * 0.14 + lane));
      if (ford > 0 && dist < 180) {
        const river = y(fordCenter) - 0.36 + 0.012 * cos(lane * 1.1 + d * 0.7);
        height += (river - height) * ford;
      }
      rows[index++] = center + offset;
      rows[index++] = height;
    }
  }

  // Interpolate on the same two triangles emitted by batch.quad. Bilinear
  // interpolation would put the wheels above or below the diagonal on a crest.
  function ground(d, worldX) {
    d = clamp(d, first, last - 0.0001);
    const near = Math.floor(d),
      t = d - near;
    const start = (near - first) * stride;
    let lo = 0,
      hi = lanes.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1,
        i = start + mid * 2;
      if (worldX < rows[i] * (1 - t) + rows[i + stride] * t) hi = mid;
      else lo = mid;
    }
    const a = start + lo * 2,
      b = a + 2,
      c = b + stride;
    const dx = worldX - (rows[a] * (1 - t) + rows[c] * t);
    const i = dx > 0 ? a : a + stride;
    return (
      rows[a + 1] * (1 - t) +
      rows[c + 1] * t +
      (dx * (rows[i + 1] - rows[i + 3])) / (rows[i] - rows[i + 2])
    );
  }

  function draw(batch, from, road, grass) {
    let prev;
    for (let d = from; d <= from + 80; d++) {
      const row = lanes.map((lane, k) => {
        const i = (d - first) * stride + k * 2;
        return [rows[i], rows[i + 1], -d];
      });
      if (prev)
        for (let k = 0; k < lanes.length - 1; k++) {
          const lane = (lanes[k] + lanes[k + 1]) / 2;
          const mid = abs(lane);
          let color = mid < 4.8 ? road : grass;
          let tone =
            mid > 9 ? 0.8 : mid > 4.8 ? 0.97 : mid > 4.35 ? 0.73 : 0.96;
          if (mid > 0.61 && mid < 1.35) tone = stage === 1 ? 0.9 : 0.79;
          if (stage === 1) {
            if (mid > 4 && mid < 4.14) color = 0xf3edda;
            if (mid < 4 && abs(patches[d] + 0.34 * lane) < 1.65) tone *= 0.79;
            if (lane < -9) color = 0x938b80;
          }
          const lift =
            (row[k][1] + row[k + 1][1] - prev[k][1] - prev[k + 1][1]) / 2;
          tone *= 0.96 + 0.08 * rand() + clamp(lift * 0.7, -0.19, 0.19);
          if (shore[d] && shore[d - 1] && lane > 16 && lane < 55) {
            color = stage === 2 ? 0xa9d2e3 : 0x538da3;
            tone = 1 + 0.04 * sin(d * 1.4);
          }
          if (inTunnel(d - 0.5)) tone *= 0.44;
          if (onIce(d - 0.5) && mid < 4.4) {
            color = 0x9abcca;
            tone = 0.9 + 0.1 * sin(d + lane * 0.4);
          }
          if (inWater(d - 0.5) && mid < 55) {
            color = 0x709a9c;
            tone =
              0.82 +
              0.19 * cos(d * 2 + lane * 0.67) +
              (mid < 5 && abs((d - 160) % 720) === 5 ? 0.44 : 0);
          }
          batch.quad(prev[k], prev[k + 1], row[k + 1], row[k], color, tone);
        }
      prev = row;
    }
  }
  return { ground, draw, shore };
}

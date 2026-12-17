import { isConcrete, rangeWeight } from "./regions.js";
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

export function makeTerrain(
  stage,
  {
    x,
    y,
    yaw,
    heading = yaw,
    len,
    character = {},
    features = stageFeatures(stage, len, character),
  },
  rand,
) {
  const { inWater, inTunnel, onIce, siteAt, halfWidth } = features;
  const { country } = character;
  const welsh = country === "Wales";
  const vineyard = country === "Germany";
  const mountain =
    character.cliff ?? (stage === 1 && !vineyard && country !== "Japan");
  const waterLevels = new Map();
  for (const site of features.sites) {
    if (site.type !== "bridge") continue;
    let low = Infinity;
    for (let d = site.start; d <= site.end; d++) low = min(low, y(d));
    waterLevels.set(site, low - 2.3);
  }
  const bridges = [...waterLevels.keys()];
  const crossings = features.sites.filter((s) => s.type === "crossing");
  const holes = [];
  if (stage !== 2) {
    for (let d = 49; d < len - 25; d += 81 + Math.floor(19 * sin(d))) {
      if (siteAt(d) || inTunnel(d) || inWater(d)) continue;
      const lane = (sin(d * 0.3) > 0 ? 1 : -1) * (d % 2 ? 2 : 1.35);
      holes.push({
        d,
        lane,
        offset: (lane * halfWidth(d)) / 4.35,
        depth: stage === 1 ? 0.036 : stage === 3 ? 0.094 : 0.057,
      });
    }
  }
  const sections = [];
  for (let start = 12; start < len; start += 65 + rand() * 55) {
    const center = start + 18 + rand() * 21;
    const bend = heading(center + 7) - heading(center - 7);
    sections.push({
      center,
      side: abs(bend) > 0.14 ? -Math.sign(bend) : rand() < 0.5 ? -1 : 1,
      strength: (0.7 + rand() * 0.5) * (abs(bend) > 0.4 ? 0.58 : 1),
    });
  }

  // Fafe's opening crest has a short, rounded take-off, aligned with the
  // spectator compound. It uses the same ground mesh and tyre contacts as
  // any other jump, in both directions.
  if (country === "Portugal" && character.variant === 0 && sections.length) {
    sections[0].center = 44;
    sections[0].strength = 1.47;
  }

  if (character.jump) {
    // The elevation grid cannot resolve a road-width takeoff lip.
    for (let i = sections.length - 1; i >= 0; i--)
      if (abs(sections[i].center - character.jump) < 50) sections.splice(i, 1);
    sections.push({ center: character.jump, side: 1, strength: 1.6 });
  }
  const roughness = character.roughness ?? [0.012, 0.003, 0.009, 0.021][stage];
  function relief(d, lane, section, strength) {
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
    if (welsh)
      height -= (0.052 + 0.021 * sin(d * 0.12)) * rise(abs(lane) - 0.95, 0.8);
    if (isConcrete(character, d))
      return fade * (height - (d % 6 === 0 ? 0.012 : 0));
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
    if (character.jump === section.center)
      bump = 0.54 * rise(dz, 9) - 0.15 * rise(dz - 11, 7);
    if (welsh) bump *= 0.56;
    if (country === "Portugal")
      bump = 0.42 * rise(dz, 9) - 0.11 * rise(dz - 10, 6);
    if (country === "Greece")
      bump =
        0.11 * rise(dz, 3.8) * rut +
        0.065 * rise(dz - 7, 11) * sin(dz * 1.3 + lane * 0.4);
    return fade * (height + bump * section.strength * strength);
  }

  // Open the forest along the shore. Keep the water level across each lake.
  const lakes = [];
  if (
    (stage === 0 && !welsh && (!character.sites || country === "Finland")) ||
    stage === 2
  ) {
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
    const site = siteAt(d);
    const width = halfWidth(d);
    const roadScale = width / 4.35;
    const crossing = site?.type === "crossing";
    const rail = crossings.find((s) => abs(s.center - d) < 21);
    const river = bridges.find((s) => d >= s.start - 20 && d <= s.end + 20);
    const bank = river ? Math.max(river.start - d, d - river.end) : Infinity;
    const transition = character.width
      ? clamp(1 - (features.openWidth(d) - width) / 0.25, 0, 1)
      : clamp((width - 3.4) / 0.95, 0, 1);
    const defect = holes.find((h) => abs(h.d - d) < 2);
    const lake = lakes.find((l) => abs(d - l.center) < 69);
    if (lake && abs(d - lake.center) < 54) shore[d] = true;
    if (character.coastal) shore[d] = true;
    if (stage === 1 && section) patches[d] = d - section.center;
    const fordCenter = 160 + 720 * Math.round((d - 160) / 720);
    const ford = inWater(fordCenter)
      ? rise(max(0, abs(d - fordCenter) - 6), 15)
      : 0;
    let index = (d - first) * stride;
    for (const lane of lanes) {
      const dist = abs(lane);
      const offset =
        dist <= 9
          ? lane * scale * (dist <= 4.8 ? roadScale : 1)
          : Math.sign(lane) * max(dist, 11 * scale + (dist - 16));
      let height = base;
      if (dist <= 9) {
        const fade = crossing
          ? clamp((abs(d - site.center) - 3) / 4, 0, 1)
          : clamp(bank / 6, 0, 1);
        height += relief(d, lane, section, transition) * fade;
        if (defect)
          height -=
            defect.depth *
            rise(d - defect.d, 1.45) *
            rise(lane - defect.lane, 0.87);
      } else if (vineyard) {
        const range = rangeWeight(character, d);
        height +=
          (0.135 - 0.11 * range) *
          (dist - 9) *
          (1 + 0.22 * sin(d * 0.047) + 0.1 * cos(d * 0.13));
      } else if (mountain && lane < 0)
        height +=
          dist === 16 ? 10 + 1.6 * sin(d * 0.26) + 0.65 * cos(d * 0.89) : 18;
      else
        height +=
          (dist === 16 ? 1.2 : dist === 55 ? 5 : 8) *
          (1 + 0.26 * sin(d * 0.14 + lane));
      if (character.coastal && lane > 9) {
        // The Whaanga section heads south with the Tasman Sea on the right.
        const sea = -character.seaLevel;
        height = lane >= 55 ? sea : base - 4;
      }
      if (lake && lane > 9) {
        const beach = rise(max(0, abs(d - lake.center) - 54), 15);
        height += (lake.level - height) * beach;
      }
      if (rail && dist > 9) {
        const cut = rise(max(0, abs(d - rail.center) - 2), 19);
        height += (base + 0.026 * (dist - 9) - height) * cut;
      }
      if (river && dist > 4.8) {
        // Grade the cut banks beyond the abutments instead of painting a
        // vertical step blue at the first and last metre of the bridge.
        const side = Math.sign(lane);
        const inset = 3 + side * sin(d * 0.35 + lane) * 1.5;
        const blend = rise(max(0, bank + inset), dist > 9 ? 18 : 10);
        height += (waterLevels.get(river) - height) * blend;
      }
      if (ford > 0) {
        const level = y(fordCenter) - 0.36 + 0.012 * cos(lane * 1.1 + d * 0.7);
        height += (level - height) * ford;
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
      if (prev) {
        const site = siteAt(d - 0.5);
        const hole = holes.find((h) => abs(h.d - d + 0.5) <= 1);
        for (let k = 0; k < lanes.length - 1; k++) {
          const lane = (lanes[k] + lanes[k + 1]) / 2;
          const mid = abs(lane);
          let color = mid < 4.8 ? road : grass;
          let tone =
            mid > 9 ? 0.8 : mid > 4.8 ? 0.97 : mid > 4.35 ? 0.73 : 0.96;
          if (mid > 0.61 && mid < 1.35) tone = stage === 1 ? 0.97 : 0.91;
          if (hole && abs(lane - hole.lane) < 0.7) tone *= 0.74;
          if (stage === 1) {
            if (mid > 4 && mid < 4.14) color = 0xf3edda;
            if (mid < 4 && abs(patches[d] + 0.34 * lane) < 1.65) tone *= 0.79;
            if (mountain && lane < -9) color = character.stone ?? 0x938b80;
            if (isConcrete(character, d) && mid < 4.35) {
              color = 0xb4afa5;
              tone =
                (Math.floor(d / 6) % 3 === 0 ? 0.91 : 0.98) *
                (lane < 0 ? 1 : 0.95);
            }
          }
          if (welsh && mid < 4.35) {
            if (mid > 0.61 && mid < 1.35) tone *= 0.71 + 0.1 * sin(d * 0.07);
            if (mid > 3.1) color = 0x5d4934;
          }
          if (mountain && lane < -9 && stage !== 1) color = character.stone;
          const lift =
            (row[k][1] + row[k + 1][1] - prev[k][1] - prev[k + 1][1]) / 2;
          // A rebuilt chunk must have the same colors in both directions.
          const grain = (Math.imul(d * 31 + k, 0x9e3779b1) >>> 0) / 4294967296;
          tone *= 0.96 + 0.08 * grain + clamp(lift * 0.7, -0.19, 0.19);
          if (
            shore[d] &&
            shore[d - 1] &&
            (character.coastal ? lane > 55 : lane > 16 && lane < 55)
          ) {
            color = stage === 2 ? 0xa9d2e3 : 0x538da3;
            tone = 1 + 0.04 * sin(d * 1.4);
          }
          if (inTunnel(d - 0.5)) tone *= 0.44;
          if (onIce(d - 0.5) && mid < 4.4) {
            color = 0x9abcca;
            tone = 0.9 + 0.1 * sin(d + lane * 0.4);
          }
          if (inWater(d - 0.5)) {
            const edge = abs(
              d - 0.5 - (160 + 720 * Math.round((d - 160) / 720)),
            );
            color = edge > 5 ? 0x96afa4 : 0x69969b;
            tone = 0.96 + 0.033 * cos(d * 1.14 + lane * 0.1);
          }
          if (site?.type === "bridge") {
            if (mid < 4.8) {
              color = stage === 2 ? 0xd7e2e8 : 0xa99982;
              tone = d % 2 ? 0.97 : 0.86;
            } else if (mid < 5.7) {
              color = 0x52473d;
              tone = 0.75;
            } else if (d >= site.start + 5 && d <= site.end - 4) {
              color = stage === 2 ? 0x9bc7da : 0x49859a;
              tone = 0.96 + 0.08 * sin(d * 1.4);
            } else {
              color = stage === 2 ? 0xe7eef6 : 0x766553;
              tone = 0.87 + grain * 0.18;
            }
          }
          if (site?.type === "village" && mid >= 4.35 && mid < 9)
            color = 0xb1a79a;
          batch.quad(prev[k], prev[k + 1], row[k + 1], row[k], color, tone);
        }
      }
      prev = row;
    }
  }
  return { ground, draw, shore, holes, waterLevels };
}

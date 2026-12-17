import { safariHerd, pasture } from "./wildlife.js";
import { regionalProps, regionalRoad } from "./regional-scenery.js";
import { isConcrete } from "./regions.js";
import { tree, understory } from "./vegetation.js";
import { box, crowdSite, spectators, mountainRoad } from "./landmarks.js";
import { bridge, crossing, village, house } from "./settlements.js";
export { createCrowd } from "./crowd.js";

const { sin, cos, abs } = Math;

function rock(b, at, d, lane, r, color, rand, snow) {
  const peak = at(d + 0.1 * r, lane, r * (0.66 + rand() * 0.42));
  let prev, top;
  for (let i = 0; i <= 5; i++) {
    const t = i * Math.PI * 0.4;
    const edge = at(d + r * sin(t) * 1.28, lane + r * cos(t), -0.07);
    const cap = at(
      d + r * sin(t) * 0.77,
      lane + r * cos(t) * 0.65,
      (0.49 + 0.07 * cos(t * 3)) * r,
    );
    if (i) {
      b.quad(prev, edge, cap, top, color, 0.71 + 0.21 * cos(t));
      b.tri(top, cap, peak, snow ? 0xf3fcff : color, 0.93 + 0.12 * cos(t));
    }
    prev = edge;
    top = cap;
  }
}

// Fractured limestone on the uphill side. The three ledges share end points
// so their facets meet cleanly even across separately streamed chunks.
function escarpment(b, at, d, extent) {
  function edge(z) {
    const base = 7.6 + 0.44 * cos(z * 0.83) + 0.4 * sin(z * 0.24);
    const height = 3.5 + 1.35 * cos(z / 6) + 0.6 * sin(z * 1.42);
    const p = (u, h) => at(z, -Math.min(extent - 0.1, base + u), h);
    return [
      p(0, -0.28),
      p(0.35 + 0.28 * sin(z), height * 0.46),
      p(0.6 + 0.44 * cos(z * 2), height * 0.95),
      p(2.5, height * 0.63),
    ];
  }
  const a = edge(d),
    c = edge(d + 2);
  for (let i = 0; i < 3; i++) {
    const stone = [0x675f57, 0x897d6d, 0xaba48c][i];
    b.tri(a[i], a[i + 1], c[i], stone, 0.82 + 0.15 * sin(d + i));
    b.tri(a[i + 1], c[i], c[i + 1], stone, 1 + 0.12 * cos(d + i));
  }
}

// The ploughed shelf joins the individual piles between snow poles.
function snowbank(b, at, d, side) {
  function edge(z) {
    const height = 0.73 + 0.18 * cos(z * 0.31) + 0.17 * sin(z * 0.58 + side);
    const lane = 5.38 + 0.09 * sin(z * 0.83);
    return [
      at(z, side * lane, -0.15),
      at(z, side * (lane + 0.22), height * 0.66),
      at(z, side * (lane + 0.64), height),
      at(z, side * (lane + 1.94), -0.13),
    ];
  }
  const a = edge(d),
    c = edge(d + 2);
  for (let i = 0; i < 3; i++)
    b.quad(a[i], a[i + 1], c[i + 1], c[i], [0xbbd2e7, 0xe8f2fd, 0xffffff][i]);
}

function ford(b, at, d, rand, limit) {
  for (let i = 0; i < 20; i++) {
    const x = (rand() - 0.5) * 22;
    const z = d + rand() * 1.94;
    const width = 0.18 + rand() ** 2 * 1.4;
    if (Math.abs(x) + width > limit(z, Math.sign(x))) continue;
    const p = (a, t) => at(z + t, x + a, 0.023);
    const color = i % 3 ? 0x99b9bb : 0xc2dad7;
    b.tri(p(0, 0), p(width * 0.33, 0.045), p(width, 0.025), color);
  }
  for (const s of [-1, 1]) {
    const lane = s * (5.2 + rand() * 2.2);
    rock(b, at, d + 1, lane, 0.35 + rand() * 0.35, 0x7d695b, rand, false);
    for (let i = 0; i < 5; i++)
      grassTuft(
        b,
        at,
        d + 1 + rand() * 0.4,
        lane + s * rand() * 0.4,
        0x788340,
        rand,
        true,
      );
  }
}

function grassTuft(b, at, d, lane, grass, rand, dry) {
  b = b.rigid?.(d) ?? b;
  const [x, y, z] = at(d, lane, -0.04);
  const height = (0.11 + rand() ** 2 * 0.42) * (dry ? 1.4 : 1);
  const color = rand() < 0.3 ? (dry ? 0xf5c873 : 0xb6b860) : grass;
  for (let j = 0; j < 4; j++) {
    const u = (j - 1.5) * 0.097,
      v = ((j % 2) - 0.5) * 0.15;
    b.tri(
      [x + u - 0.048, y, z + v],
      [x + u + 0.055, y, z + v + 0.04],
      [x + u * 1.9 + 0.04, y + height * (0.7 + 0.5 * rand()), z + v * 1.7],
      color,
      0.65 + 0.6 * rand(),
    );
  }
}

function pothole(b, at, { d, offset: lane, depth }) {
  const center = at(d, lane, 0.014);
  let edge, rim;
  for (let i = 0; i <= 10; i++) {
    const a = (i * Math.PI) / 5;
    const r = 0.31 + depth + 0.045 * sin(a * 3 + d);
    const point = (k, h) =>
      at(d + r * k * sin(a) * 1.48, lane + r * k * cos(a), h);
    const p = point(1, 0.018),
      q = point(1.27, 0.025);
    if (i) {
      b.tri(
        edge,
        p,
        center,
        depth < 0.04 ? 0x454951 : 0x805b43,
        0.73 + 0.13 * cos(a),
      );
      b.quad(
        edge,
        p,
        q,
        rim,
        depth < 0.04 ? 0x606269 : 0xb78a60,
        0.89 + 0.12 * cos(a),
      );
    }
    edge = p;
    rim = q;
  }
}

export function drawScenery({
  b,
  surface,
  from,
  n,
  len,
  rand,
  ground,
  features,
  obstacles,
  terrain,
  leaf,
  grass,
  road,
  character = {},
  limit = () => 180,
  props = [],
}) {
  const at = (d, u, h = 0) => [u, ground(d, u) + h, -d];
  const { country } = character;
  const regional = !!character.rhythm;
  const cliffs = character.cliff ?? (n === 1 && !regional);
  terrain.draw(surface, from, road, grass);
  for (const hole of terrain.holes)
    if (hole.d >= from && hole.d < from + 80) pothole(b, at, hole);
  const cabin =
    from >= 0 &&
    from % 400 === 0 &&
    (n === 0 || n === 2) &&
    !regional &&
    !features.siteAt(from + 42) &&
    limit(from + 42, -1) > 16;
  if (cabin) {
    const first = from === 0 && !character.variant;
    const style = first
      ? {
          ...character,
          farm: true,
          facades: n === 0 ? [0xf5c447] : [0xad3129],
          roof: n === 0 ? 0x934537 : 0xf5f8fc,
        }
      : character;
    house(b, at, from + 42, -1, 10.4, first ? 8 : 6, n, rand, style);
  }
  for (let d = from; d < from + 80; d += 2) {
    const site = features.siteAt(d + 1);
    if (site?.type === "bridge") {
      bridge(
        b,
        at,
        d,
        site,
        obstacles,
        n,
        terrain.waterLevels.get(site),
        features.halfWidth(d),
      );
      continue;
    }
    if (site?.type === "village") {
      village(b, at, d, site, obstacles, n, rand, limit, character);
      continue;
    }
    if (site?.type === "crossing" && d === site.center)
      crossing(b, at, d, obstacles, limit);
    const tunnel = features.inTunnel(d + 1);
    const fafe =
      country === "Portugal" && character.variant === 0 && d >= 44 && d < 56;
    const turini =
      country === "Monaco" && character.variant === 0 && d >= 132 && d < 152;
    const crowd =
      (crowdSite(d, len) || fafe || turini) &&
      !site &&
      !tunnel &&
      !features.inWater(d + 1);
    const crowdSide = (n === 1 ? 1 : -1) * (Math.floor(d / 320) % 2 ? -1 : 1);
    if (crowd) {
      const row = fafe ? (d - 44) / 2 : turini ? (d - 132) / 2 : undefined;
      spectators(b, d, crowdSide, at, n, obstacles, props, character, row);
      if (fafe)
        spectators(b, d, -crowdSide, at, n, obstacles, props, character, row);
    }
    const wall =
      tunnel || (cliffs && !site && !crowd && d > 18 && d % 200 < 100);
    if (wall) mountainRoad(b, d, at, obstacles, features.inTunnel);
    if (tunnel) {
      if (country === "Japan")
        regionalRoad(b, at, d, character, features.halfWidth(d));
      continue;
    }
    if (features.inWater(d + 1)) {
      ford(b, at, d, rand, limit);
      continue;
    }

    const w = features.halfWidth(d);
    const snow = n === 2;
    if (regional && !site) regionalRoad(b, at, d, character, w);
    const stone =
      character.stone ?? [0x948578, 0x897d70, 0xb8cdda, 0x995d42][n];
    for (const s of [-1, 1]) {
      const extent = limit(d, s);
      const field =
        country === "Wales" && s === 1 && d % 480 >= 56 && d % 480 < 140;
      const safari = country === "Kenya" && s === 1 && d >= 146 && d < 202;
      if (!site && !crowd) {
        if (snow) snowbank(b, at, d, s);
        if (field && d < len - 14) pasture(b, at, d, extent);
        if (safari) safariHerd(b, at, d, extent);
        if (regional && d >= 12 && d < len - 14)
          regionalProps(b, at, d, s, extent, character, obstacles);
        if (cliffs && s === -1 && d > 18 && (d % 128 < 72 || wall))
          escarpment(b, at, d, extent);
        if (rand() < (snow ? 0.1 : 0.43))
          understory(b, at, d + 1, s * (5.2 + rand() * 2.2), n, rand);
        const radius = snow
          ? 0.98 + rand() * 0.36
          : country === "Germany"
            ? 0.09 + rand() * 0.23
            : country === "Greece"
              ? 0.36 + rand() ** 2 * 1.41
              : 0.15 + rand() ** 3 * 1.4;
        const u = s * (5.2 + radius + rand() * (snow ? 0.35 : 2));
        if (abs(u) + radius < extent) {
          rock(b, at, d, u, radius, stone, rand, snow);
          if (radius > 0.85) {
            const p = at(d, u);
            obstacles.add(p, p, radius * 0.83, "rock");
          }
        }
        if (!snow)
          for (let j = 0; j < 4; j++)
            grassTuft(
              b,
              at,
              d + 2 * rand(),
              s * (w + 0.6 + rand() * 2.9),
              grass,
              rand,
              n === 3,
            );
        if (n === 0 || n === 3)
          for (let j = 0; j < 5; j++) {
            const z = d + rand() * 2,
              a = s * (w - 1.1 + rand() * 1.65),
              size = 0.02 + 0.08 * rand();
            b.tri(
              at(z, a, 0.012),
              at(z + size, a + size, 0.046),
              at(z + size * 2, a - size, 0.012),
              stone,
              0.74 + 0.7 * rand(),
            );
          }
      }
      if (
        !site &&
        !(s > 0 && terrain.shore[d]) &&
        !(s < 0 && cabin && abs(d - from - 42) < 8) &&
        !(crowd && (s === crowdSide || fafe))
      ) {
        const count =
          character.density ??
          (n === 3
            ? 0.6
            : n === 1 && s < 0
              ? 0.95
              : 2.4 + 0.9 * sin(d / 54) + 0.7 * sin(d / 17));
        const trees = Math.floor(count + rand());
        for (let i = 0; i < trees; i++) {
          const z = d + rand() * 2;
          const clearance =
            country === "Germany" && !isConcrete(character, d)
              ? 32
              : regional
                ? 8.2
                : 6.9;
          const forest = country === "Japan" || country === "Wales";
          const u =
            clearance + rand() ** (forest ? 1.86 : 1.65) * (forest ? 33 : 43);
          if (
            regional &&
            u < 20 &&
            ((country === "Italy" && s === 1 && abs((d % 728) - 72) < 45) ||
              (country === "Greece" && s === 1 && abs((d % 652) - 58) < 17) ||
              (country === "Portugal" &&
                s === -1 &&
                abs((d % 650) - 58) < 23) ||
              (country === "Japan" && s === 1 && abs((d % 618) - 54) < 21) ||
              (country === "Wales" &&
                abs((d % 192) - (s === 1 ? 52 : 148)) < 5))
          )
            continue;
          if (u + 2 > extent || (abs(z) < 12 && u < 12)) continue;
          if (cliffs && s < 0 && u > 7.6 && u < 17.3) continue;
          if ((field || safari) && u < 31) continue;

          if (cabin && s === -1 && u < 18 && abs(d - from - 42) < 23) continue;
          if (
            z < 5 &&
            z > -115 &&
            s > 0 &&
            u < (-z + 12) * 2 &&
            u > (-z - 8) * 0.16 &&
            (z > -15 || i > 2)
          )
            continue;
          const h =
            (n === 3 ? 3.5 + rand() * 4.6 : 4.7 + rand() * 9.8) *
            (z < 0 && s > 0 ? 0.68 : 1);
          const height =
            h *
            (country === "Japan"
              ? 1.38
              : country === "Portugal"
                ? 1.6
                : country === "Greece"
                  ? 0.8
                  : 1);
          tree(
            b,
            at,
            z,
            s * u,
            height,
            character.leaf ?? leaf,
            n,
            rand,
            country,
          );
          if (u < 10.5) {
            const p = at(z, s * u);
            obstacles.add(p, p, 0.26, "tree");
          }
        }
      }
      if (site || wall || (crowd && (s === crowdSide || fafe))) continue;
      if (d % 16 === 0) {
        const p = at(d, s * (w + 0.66));
        const high = snow ? 1.84 : 0.75;
        box(b, p, 0.125, high, 0.115, snow ? 0xdc4424 : 0xeee8da);
        box(
          b,
          [p[0], p[1] + high - 0.13, p[2]],
          0.14,
          0.15,
          0.13,
          snow ? 0xffefe3 : 0xee4e2a,
          "reflector",
        );
      }
      if (country === "Germany" || field) continue;
      if (((d % 110) + 110) % 110 < 42) {
        const u = s * 5.95;
        const top = snow ? 1.47 : 0.82;
        obstacles.add(at(d, u), at(d + 2, u), 0.06, "barrier");
        b.quad(
          at(d, u, top - 0.13),
          at(d, u, top),
          at(d + 2, u, top),
          at(d + 2, u, top - 0.13),
          d % 4 ? 0xffffff : 0xff462a,
        );
        if (d % 4 === 0) box(b, at(d, u), 0.08, top + 0.17, 0.08, 0x554331);
      }
    }
  }
}

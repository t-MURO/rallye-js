// Register the actual segment endpoints used for each rendered rail. Keep the
// spatial index in road coordinates and do narrow-phase contact in world space.
const binSize = 8;
function segment(x, d, dx, dd) {
  return { x, d, dx, dd, length2: dx * dx + dd * dd };
}
export function createObstacles() {
  const bins = new Map();
  function add(a, b, radius, kind) {
    const x = a[0],
      d = -a[2],
      dx = b[0] - x,
      dd = -b[2] - d;
    const shape = { ...segment(x, d, dx, dd), radius, kind };
    // A bumper reaches more centreline metres on the inside of a hairpin.
    const first = Math.floor((Math.min(d, d + dd) - 6) / binSize);
    const last = Math.floor((Math.max(d, d + dd) + 6) / binSize);
    for (let i = first; i <= last; i++) {
      if (!bins.has(i)) bins.set(i, []);
      bins.get(i).push(shape);
    }
  }
  return { add, near: (d) => bins.get(Math.floor(d / binSize)) };
}

function worldSegment(item, route) {
  if (!route) return item;
  if (item.route !== route) {
    const a = route.point(item.d, item.x);
    const b = route.point(item.d + item.dd, item.x + item.dx);
    item.world = segment(a.x, -a.z, b.x - a.x, a.z - b.z);
    item.route = route;
  }
  return item.world;
}

const defaultShape = { arms: [-1.12, 0, 1.12], radius: 0.91 };
export function resolveImpacts(body, obstacles, dt, route) {
  body.impact = 0;
  body.impactEnd = null;
  body.hitCooldown = Math.max(0, body.hitCooldown - dt);
  const local = obstacles?.near(body.d);
  if (!local) return;
  const p = route?.point(body.d, body.X);
  let cx = route ? p.x : body.X,
    cd = route ? -p.z : body.d;
  const forwardX = -Math.sin(body.angle),
    forwardD = Math.cos(body.angle);
  const vx = -Math.sin(body.angle + body.slip) * body.v,
    vd = Math.cos(body.angle + body.slip) * body.v;
  let hit = 0,
    touched = false;
  const { arms, radius } = body.footprint ?? defaultShape;
  // Overlapping chassis circles. A glancing scrape loses the normal
  // component of velocity, while a head-on impact almost stops the car.
  for (const item of local) {
    const { x, d, dx, dd, length2 } = worldSegment(item, route);
    if (Math.abs(x - cx) > Math.abs(dx) + 3) continue;
    for (const arm of arms) {
      const ax = cx + forwardX * arm - x,
        ad = cd + forwardD * arm - d;
      const t = length2
        ? Math.max(0, Math.min(1, (ax * dx + ad * dd) / length2))
        : 0;
      const rx = ax - t * dx,
        rd = ad - t * dd;
      const separation = rx * rx + rd * rd;
      const limit = item.radius + radius;
      if (separation >= limit * limit || separation === 0) continue;
      const length = Math.sqrt(separation),
        nx = rx / length,
        nd = rd / length;
      cx += nx * (limit - length);
      cd += nd * (limit - length);
      touched = true;
      const speedIntoObject = -(vx * nx + vd * nd);
      if (speedIntoObject > hit) {
        hit = speedIntoObject;
        const direction = nx * forwardX + nd * forwardD;
        body.impactEnd =
          Math.abs(direction) < 0.55
            ? "side"
            : direction < 0
              ? "front"
              : "rear";
      }
    }
  }
  if (touched) {
    if (route) {
      const contact = route.project(cx, -cd, body.d);
      body.X = contact.offset;
      body.d = contact.d;
    } else {
      body.X = cx;
      body.d = cd;
    }
  }
  if (hit <= 0) return;
  if (body.hitCooldown > 0) {
    body.v *= Math.exp(-hit * dt * 0.3);
    return;
  }
  body.v *= Math.max(0.05, 1 - 0.96 * (hit / Math.abs(body.v)) ** 2);
  if (hit < 2) return;
  body.impact = Math.min(1, hit / 24);
  if (body.damageEnabled || body.wear)
    body.damage = Math.min(
      1,
      body.damage + Math.min(0.48, (hit - 2) ** 1.35 * 0.006),
    );
  body.hitCooldown = 0.3;
}

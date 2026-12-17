// Obstacles use the same (world X, distance down the course) coordinates as
// the body. Register the actual segment endpoints used for each rendered rail.
const binSize = 8;
export function createObstacles() {
  const bins = new Map();
  function add(a, b, radius, kind) {
    const x = a[0],
      d = -a[2],
      dx = b[0] - x,
      dd = -b[2] - d;
    const shape = { x, d, dx, dd, length2: dx * dx + dd * dd, radius, kind };
    // Index the complete segment plus the reach of the front and rear bumpers.
    const first = Math.floor((Math.min(d, d + dd) - 3) / binSize);
    const last = Math.floor((Math.max(d, d + dd) + 3) / binSize);
    for (let i = first; i <= last; i++) {
      if (!bins.has(i)) bins.set(i, []);
      bins.get(i).push(shape);
    }
  }
  return { add, near: (d) => bins.get(Math.floor(d / binSize)) };
}

export function resolveImpacts(body, obstacles, dt) {
  body.impact = 0;
  body.hitCooldown = Math.max(0, body.hitCooldown - dt);
  const local = obstacles?.near(body.d);
  if (!local) return;
  const forwardX = -Math.sin(body.angle),
    forwardD = Math.cos(body.angle);
  const vx = -Math.sin(body.angle + body.slip) * body.v,
    vd = Math.cos(body.angle + body.slip) * body.v;
  let hit = 0;
  // Three overlapping chassis circles. A glancing scrape loses the normal
  // component of velocity, while a head-on impact almost stops the car.
  for (const item of local) {
    const { x, d, dx, dd, length2, radius } = item;
    if (Math.abs(x - body.X) > Math.abs(dx) + 3) continue;
    for (const arm of [-1.12, 0, 1.12]) {
      const ax = body.X + forwardX * arm - x,
        ad = body.d + forwardD * arm - d;
      const t = length2
        ? Math.max(0, Math.min(1, (ax * dx + ad * dd) / length2))
        : 0;
      const rx = ax - t * dx,
        rd = ad - t * dd;
      const separation = rx * rx + rd * rd;
      const limit = radius + 0.91;
      if (separation >= limit * limit || separation === 0) continue;
      const length = Math.sqrt(separation),
        nx = rx / length,
        nd = rd / length;
      body.X += nx * (limit - length);
      body.d += nd * (limit - length);
      hit = Math.max(hit, -(vx * nx + vd * nd));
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
  if (body.damageEnabled)
    body.damage = Math.min(
      1,
      body.damage + Math.min(0.48, (hit - 2) ** 1.35 * 0.006),
    );
  body.hitCooldown = 0.3;
}

import * as T from "three";

// Width (half), height and forward distance from the origin of the body.
// The plane sits on the rake of the glass, in front of the mirror and cage.
// Its UVs remain attached to the cabin as the driver changes FOV and seat.
const panes = [
  [0.69, 0.965, 0.825, 0.574, 1.36, 0.205],
  [0.792, 0.884, 0.835, 0.65, 1.34, 0.282],
  [0.745, 0.946, 0.91, 0.615, 1.43, 0.245],
  [0.777, 0.931, 0.926, 0.607, 1.411, 0.166],
];
function mountedGlass(canvas) {
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  material.forceSinglePass = true;
  const pane = new T.Mesh(geometry, material);
  pane.name = "Windshield effects";
  pane.renderOrder = 10;
  pane.frustumCulled = false;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setY(i, 1 - (i < 2 ? 25 : 374) / height);
  return {
    show(car, visible) {
      pane.visible = !!(visible && car?.userData.detailed);
      if (!pane.visible) return false;
      if (pane.parent !== car) {
        const [w, y, z, u, v, t] =
          car.userData.driver?.glass ?? panes[car.userData.index] ?? panes[0];
        const positions = geometry.attributes.position;
        positions.setXYZ(0, -u, v, -t);
        positions.setXYZ(1, u, v, -t);
        positions.setXYZ(2, -w, y, -z);
        positions.setXYZ(3, w, y, -z);
        positions.needsUpdate = true;
        car.add(pane);
      }
      texture.needsUpdate = true;
      return true;
    },
    dispose() {
      pane.removeFromParent();
      texture.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}

// Fixed glass coordinates keep persistent splatter in place as the viewport changes.
const width = 1100,
  height = 620,
  base = 363;
const pivots = [465, 907];
const reach = 410,
  heel = 65;
const angle = (phase) => Math.PI + 0.055 + 0.86 * (1 - Math.cos(phase));

// Keep each fracture anchored to the glass as the damage grows. A second
// impact spreads from the other pillar, leaving the central sight line clear.
function fracture(x, y, seed) {
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const lines = [];
  let previous;
  for (let i = 0; i < 11; i++) {
    let angle = ((i + random() * 0.5) * Math.PI * 2) / 11;
    let px = x,
      py = y;
    const points = [];
    const extent = 4 + Math.floor(random() ** 2 * 14);
    for (let j = 0; j < extent; j++) {
      const length = 4 + random() * 9;
      angle += (random() - 0.5) * 0.49;
      const nx = px + Math.cos(angle) * length,
        ny = py + Math.sin(angle) * length;
      const radius = Math.hypot(nx - x, ny - y);
      if (ny < 49 || ny > 346) break;
      lines.push([px, py, nx, ny, radius]);
      if (j < 6 && previous?.[j] && random() < 0.46)
        lines.push([px, py, ...previous[j], radius]);
      if (j > 3 && random() < 0.2)
        lines.push([
          px,
          py,
          px + Math.cos(angle + 0.65) * length * 1.6,
          py + Math.sin(angle + 0.65) * length * 1.6,
          radius,
        ]);
      points.push([nx, ny]);
      px = nx;
      py = ny;
    }
    previous = points;
  }
  return lines;
}
const cracks = [
  fracture(530, 208, 79),
  fracture(139, 245, 31),
  fracture(830, 269, 921),
];
function drawDamage(c, damage) {
  for (let i = 0; i < cracks.length; i++) {
    const radius = (damage - 0.09 - i * 0.29) * 300;
    if (radius <= 0) break;
    c.beginPath();
    for (const [x, y, a, b, r] of cracks[i]) {
      if (r > radius) continue;
      c.moveTo(x, y);
      c.lineTo(a, b);
    }
    c.strokeStyle = "#18233188";
    c.lineWidth = 1.8;
    c.stroke();
    c.strokeStyle = "#e3f7ffe0";
    c.lineWidth = 0.85;
    c.stroke();
  }
}

export function makeWindshield() {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;pointer-events:none;width:100%;height:100%;display:none";
  document.getElementById("world").append(canvas);
  const c = canvas.getContext("2d");
  const mounted = mountedGlass(canvas);
  let phase = 0,
    drops = [],
    pending = 0;

  function reset() {
    phase = pending = 0;
    drops = [];
    c.clearRect(0, 0, width, height);
  }
  function sprinkle(dt, speed, rain, snow, grit) {
    pending += dt * ((rain * 30 + snow * 12) * (1 + speed / 22) + speed * grit);
    while (pending >= 1) {
      pending--;
      const mud =
        grit > 0 &&
        Math.random() <
          (speed * grit) / (speed * grit + (rain * 45 + snow * 16));
      const size = 1.1 + Math.random() ** 2 * (mud ? 7 : 3.8);
      const x = 70 + Math.random() * 960,
        y = 55 + Math.random() * 280;
      drops.push({ x, y, size, mud, snow, age: 0 });
      if (mud && size > 5)
        for (let i = 0; i < 5; i++) {
          drops.push({
            x: x + (Math.random() - 0.5) * size * 6,
            y: y + (Math.random() - 0.5) * size * 4,
            size: size * 0.22,
            mud,
            snow,
            age: 0,
          });
        }
    }
    if (drops.length > 370) drops.splice(0, drops.length - 370);
  }
  function update(
    dt,
    visible,
    enabled,
    speed,
    rain,
    snow,
    grit,
    damage = 0,
    car,
    longitudinal = 0,
    lateral = 0,
  ) {
    const fitted = mounted.show(car, visible);
    canvas.style.display = visible && !fitted ? "block" : "none";
    sprinkle(dt, speed, rain, snow, grit);
    const previous = angle(phase);
    const moving = enabled || phase > 0;
    if (moving) {
      phase += dt * (4.7 + rain * 1.7);
      if (phase >= 2 * Math.PI) phase = enabled ? phase % (2 * Math.PI) : 0;
    }
    const now = angle(phase);
    const low = Math.min(previous, now) - 0.03,
      high = Math.max(previous, now) + 0.03;
    drops = drops.filter((drop) => {
      drop.age += dt;
      if (!drop.mud && !drop.snow) {
        const flow = speed * speed * 0.023;
        drop.y += dt * (drop.size ** 2 * 0.34 - flow + longitudinal * 22);
        drop.x += dt * (lateral * 38 + (drop.x / width - 0.5) * flow * 1.6);
      }
      if (drop.y > base || drop.y < 46 || drop.age > (drop.mud ? 90 : 18))
        return false;
      if (moving)
        for (const pivot of pivots) {
          const dx = drop.x - pivot,
            dy = drop.y - base;
          const radius = Math.hypot(dx, dy),
            a = Math.atan2(dy, dx) + 2 * Math.PI;
          if (radius <= reach && radius >= heel && a >= low && a <= high)
            return false;
        }
      return true;
    });
    if (!visible) return;
    c.clearRect(0, 0, width, height);
    for (const { x, y, size, mud, snow } of drops) {
      c.fillStyle = snow ? "#effaffb0" : mud ? "#65402199" : "#24476452";
      c.beginPath();
      c.ellipse(x, y, size, size * (mud ? 0.73 : 1.2), 0.32, 0, Math.PI * 2);
      c.fill();
      if (!mud && !snow) {
        c.strokeStyle = "#e0f6ffba";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, size * 0.8, 0.15, 1.9);
        c.stroke();
      }
    }
    if (damage > 0.09) drawDamage(c, damage);
    if (moving)
      for (const pivot of pivots) {
        c.save();
        c.translate(pivot, base);
        c.rotate(now);
        c.fillStyle = "#151a20";
        c.fillRect(0, -2, (reach + heel) / 2, 5);
        c.fillRect(heel, -5, reach - heel, 9);
        c.fillStyle = "#424c55";
        c.fillRect(heel, -3, reach - heel, 2);
        c.restore();
      }
  }
  return {
    update,
    reset,
    dispose: () => {
      mounted.dispose();
      canvas.remove();
    },
  };
}

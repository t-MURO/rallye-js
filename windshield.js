// Fixed glass coordinates keep persistent splatter in place as the viewport changes.
const width = 1100,
  height = 620,
  base = 363;
const pivots = [465, 907];
const reach = 410,
  heel = 65;
const angle = (phase) => Math.PI + 0.055 + 0.86 * (1 - Math.cos(phase));

export function makeWindshield() {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;pointer-events:none;width:100%;height:100%;display:none";
  document.getElementById("world").append(canvas);
  const c = canvas.getContext("2d");
  let phase = 0,
    drops = [],
    pending = 0;

  function reset() {
    phase = pending = 0;
    drops = [];
    c.clearRect(0, 0, width, height);
  }
  function sprinkle(dt, speed, rain, snow, grit) {
    pending +=
      dt * ((rain ? 30 : snow ? 12 : 0) * (1 + speed / 22) + speed * grit);
    while (pending >= 1) {
      pending--;
      const mud =
        grit > 0 &&
        Math.random() <
          (speed * grit) / (speed * grit + (rain ? 45 : snow ? 16 : 0));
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
  function update(dt, visible, enabled, speed, rain, snow, grit) {
    canvas.style.display = visible ? "block" : "none";
    sprinkle(dt, speed, rain, snow, grit);
    const previous = angle(phase);
    const moving = enabled || phase > 0;
    if (moving) {
      phase += dt * (rain ? 6.4 : 4.7);
      if (phase >= 2 * Math.PI) phase = enabled ? phase % (2 * Math.PI) : 0;
    }
    const now = angle(phase);
    const low = Math.min(previous, now) - 0.03,
      high = Math.max(previous, now) + 0.03;
    drops = drops.filter((drop) => {
      drop.age += dt;
      if (!drop.mud && !drop.snow)
        drop.y += dt * (drop.size ** 2 * 0.34 - speed * 0.36);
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
  return { update, reset, dispose: () => canvas.remove() };
}

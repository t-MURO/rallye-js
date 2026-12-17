export function routeProfile(course) {
  const points = Array.from({ length: 481 }, (_, i) => {
    const d = (i * course.len) / 480;
    const x = course.x(d);
    return { x, height: course.ground(d, x) };
  });
  const min = Math.min(...points.map((p) => p.height));
  const max = Math.max(...points.map((p) => p.height));
  const span = Math.max(1, ...points.map((p) => Math.abs(p.x)));
  const route = points.map(({ x }, i) => [10 + i, 52 + (40 * x) / span]);
  const grade = points.map(({ height }, i) => [
    10 + i,
    178 - ((height - min) * 48) / Math.max(1, max - min),
  ]);
  const path = (pts) =>
    pts.map(([x, y], i) => (i ? "L" : "M") + x + " " + y.toFixed(2)).join("");
  return `<div class="profile"><div class="caption"><span>Route · schematic</span><span>Start → Finish</span></div>
  <svg viewBox="0 0 500 190" role="img" aria-label="Stage route and elevation profile, from start on the left to finish on the right">
    <g stroke="#ffffff22" stroke-dasharray="3 5">${[130, 250, 370].map((x) => `<path d="M${x} 4V180"/>`).join("")}</g>
    <path d="${path(route)}" stroke="#f8fbff" stroke-width="2.8"/>
    ${[0, 120, 240, 360, 480].map((i) => `<circle cx="${route[i][0]}" cy="${route[i][1]}" r="${i % 480 ? 3 : 5}" fill="#ff5435" stroke="#ff5435"/>`).join("")}
    <text x="8" y="118">ELEVATION</text><text x="492" y="118" text-anchor="end">${Math.round(max - min)} M RANGE</text>
    <path d="${path(grade)} V180H10Z" fill="#ff563635" stroke="none"/>
    <path d="${path(grade)}" stroke="#ff5636" stroke-width="2"/>
  </svg></div>`;
}

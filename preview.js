// Display the actual plan and elevation in driving order, including sections
// that double back. A bounded lateral exaggeration keeps long stages legible.
export function routeProfile(course) {
  const { route, len } = course;
  const samples = Math.min(1800, Math.ceil(len / 4));
  const points = Array.from({ length: samples + 1 }, (_, i) => {
    const d = (len * i) / samples;
    const { x, z } = route.point(d);
    return { along: -z, across: x, height: route.y(d) };
  });
  const range = (key) => {
    const values = points.map((p) => p[key]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return { min, max, span: Math.max(1, max - min) };
  };
  const along = range("along"),
    across = range("across"),
    alt = range("height");
  const width = 476 / along.span;
  const height = Math.min(84 / across.span, width * 2.7);
  const plan = points.map((p) => [
    12 + (p.along - along.min) * width,
    49 + (p.across - (across.min + across.max) / 2) * height,
  ]);
  const grade = points.map((p, i) => [
    12 + (476 * i) / samples,
    180 - (46 * (p.height - alt.min)) / alt.span,
  ]);
  const path = (pts) =>
    pts
      .map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1))
      .join("");
  const first = plan[0],
    last = plan.at(-1);
  const pins = route.hairpins.map((d) => plan[Math.round((d / len) * samples)]);
  return `<div class="profile"><div class="caption"><span>Route · ${course.reverse ? "Reverse" : "Forward"}</span><span>${pins.length ? pins.length + " hairpins" : course.variant === 1 ? "Downhill" : "Special stage"}</span></div>
  <svg viewBox="0 0 500 190" role="img" aria-label="Route plan and elevation for ${course.name}, ${course.reverse ? "reverse" : "forward"}">
    <g stroke="#ffffff22" stroke-dasharray="3 5">${[131, 250, 369].map((x) => `<path d="M${x} 4V180"/>`).join("")}</g>
    <path d="${path(plan)}" stroke="#f8fbff" stroke-width="2.7"/>
    ${pins.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#ff714d" stroke="none"/>`).join("")}
    <circle cx="${first[0]}" cy="${first[1]}" r="6" fill="#ff5435" stroke="none"/>
    <rect x="${last[0] - 5}" y="${last[1] - 5}" width="10" height="10" fill="white" stroke="none"/>
    <text x="10" y="118">ELEVATION</text><text x="490" y="118" text-anchor="end">${Math.round(alt.span)} M RANGE</text>
    <path d="${path(grade)} V180H12Z" fill="#ff563635" stroke="none"/>
    <path d="${path(grade)}" stroke="#ff5636" stroke-width="2"/>
  </svg></div>`;
}

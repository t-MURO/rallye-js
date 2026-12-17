import { format } from "./timing.js";

export function sectors(samples, length, times) {
  const rows = times.map((time, i) => ({
    time,
    dist: length / 4,
    peak: 0,
    braking: 0,
    sliding: 0,
    shifts: 0,
    brakeTemp: 0,
    index: i + 1,
  }));
  let sector = 0,
    end = times[0] ?? 0;
  for (let i = 1; i < samples.length; i++) {
    const p = samples[i - 1],
      s = samples[i];
    while (sector < rows.length - 1 && s.time > end + 0.0001)
      end += times[++sector];
    const row = rows[sector];
    if (!row) break;
    const dt = s.time - p.time;
    row.peak = Math.max(row.peak, Math.abs(s.v) * 3.6);
    row.brakeTemp = Math.max(row.brakeTemp, s.brakeTemp ?? 0);
    if (dt > 0.4) continue;
    if (s.brake > 0.1) row.braking += dt;
    if (Math.abs(s.slip) > 0.15) row.sliding += dt;
    if (p.gear !== s.gear) row.shifts++;
  }
  return rows;
}

export function analysisReport(samples, length, times) {
  if (samples.length < 2 || times.length < 4) return "";
  const rows = sectors(samples, length, times);
  const max = Math.max(1, ...rows.map((r) => r.peak));
  const graph = (field, scale, color) => {
    const points = [];
    for (
      let i = 0;
      i < samples.length;
      i += Math.max(1, Math.floor(samples.length / 480))
    ) {
      const s = samples[i];
      points.push(
        ((s.time / samples.at(-1).time) * 460).toFixed(1) +
          "," +
          (93 - 85 * Math.min(1, Math.abs(s[field] ?? 0) / scale)).toFixed(1),
      );
    }
    return `<polyline fill="none" stroke="${color}" stroke-width="1.5" points="${points.join(" ")}"/>`;
  };
  return `<details class="analysisReport"><summary>Stage analysis · ${Math.round(max)} km/h peak</summary>
  <svg viewBox="0 0 460 100" role="img" aria-label="Speed and braking over elapsed time">${graph("v", max / 3.6, "#91e4f6")}${graph("brake", 1, "#ff7959")}</svg>
  <div class="traceKey"><span style="color:#91e4f6">Speed</span> · <span style="color:#ff7959">Brake input</span> · Elapsed time →</div>
  <table><thead><tr><th>Split</th><th>Avg.</th><th>Peak</th><th>Braking</th><th>Slide</th></tr></thead>
  <tbody>${rows.map((r) => `<tr><th>S${r.index}</th><td>${Math.round((r.dist / r.time) * 3.6)}</td><td>${Math.round(r.peak)}</td><td>${r.braking.toFixed(1)} s</td><td>${r.sliding.toFixed(1)} s</td></tr>`).join("")}</tbody></table>
  <small>Speed in km/h · ${rows.reduce((n, r) => n + r.shifts, 0)} shifts · Hottest brake ${Math.round(Math.max(...rows.map((r) => r.brakeTemp)))} °C</small></details>`;
}

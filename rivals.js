import { stageInfo } from "./locations.js";
import { points } from "./seasons.js";

// Median seconds from the dynamic-weather driving pilot across all 15 cars.
// Pairs are forward, reverse for each of the three routes in country order.
const benchmarks = [
  [174.5, 173.7, 250.6, 251.9, 717.8, 718],
  [224.1, 223.3, 305, 308.4, 618, 619.7],
  [206, 205.7, 297, 297.4, 726.9, 726.8],
  [245.5, 245.5, 302.3, 302.4, 836.8, 839.1],
  [269.9, 267.9, 386.4, 393.6, 867.8, 865.8],
  [231.2, 231.4, 349.6, 352, 766.1, 767.6],
  [216.9, 215.4, 302.8, 305, 695.6, 697.6],
  [205.8, 205, 316.2, 318.4, 794.9, 795.2],
  [239.8, 238.9, 327.4, 330.1, 756.7, 757.4],
  [214, 213.4, 251.4, 252.9, 743.4, 743.4],
];
// Single-car reference runs for the mapped roads in dynamic weather.
const worldBenchmarks = [
  [258.85, 260.03],
  [548.84, 548.16],
  [445.33, 445.69],
  [244.39, 245.55],
  [326.12, 323.72],
  [220.52, 221.07],
  [195.7, 194.19],
  [288.73, 288.81],
  [299.15, 294.22],
  [364.6, 364.4],
];
const carPace = [
  1.004, 1, 1.001, 0.997, 1.014, 1.016, 1, 1.004, 0.998, 0.999, 1.001, 1.008,
  0.999, 0.998, 0.996,
];
const speed = { Easy: 1.41, Club: 1.13, Expert: 0.97 };
const visibility = { Day: 1, Dusk: 1.015, Night: 1.05 };
const weather = { Clear: 0.96, Rain: 1.05, Dynamic: 1, Snow: 1.015, Fog: 1.03 };

// Names are fictional. Each column in a roster is the same driver throughout
// the season, including after a reload or a service stop.
const rosters = {
  group4: [
    "Enzo Barone",
    "Tapio Järvi",
    "Lena Berg",
    "Ken Morris",
    "Sabine Roux",
    "Jorge Silva",
    "Aldo Rosati",
  ],
  groupb: [
    "Luc Delmas",
    "Ari Koskela",
    "Erik Wiklund",
    "Mia Price",
    "Claudia Bassi",
    "Musa Kariuki",
    "Nico Varga",
  ],
  groupa: [
    "Paul Renard",
    "Janne Saari",
    "Liv Holm",
    "Gethin Evans",
    "Rita Moreira",
    "Sho Kondo",
    "Luis Soto",
  ],
  wrc: [
    "Leo Marchand",
    "Juha Laine",
    "Sven Lind",
    "Carys Owen",
    "Marta Riva",
    "Kenji Aoki",
    "Tomás Nunes",
  ],
};
const styles = [
  { pace: 1, surface: "Tarmac", risk: 0.08 },
  { pace: 1.009, surface: "Gravel", risk: 0.11 },
  { pace: 1.018, surface: "Snow", risk: 0.05 },
  { pace: 1.027, surface: "Gravel", risk: 0.07, rain: true },
  { pace: 1.05, surface: "Tarmac", risk: 0.04, rain: true },
  { pace: 1.077, surface: "Gravel", risk: 0.115 },
  { pace: 1.11, surface: "Tarmac", risk: 0.085 },
];
const incidents = [
  { name: "Spin", min: 4, max: 11 },
  { name: "Overshoot", min: 5, max: 17 },
  { name: "Puncture", min: 16, max: 36 },
];

export function validRival(result) {
  if (
    !Number.isFinite(result?.elapsed) ||
    result.elapsed <= 0 ||
    result.elapsed > 10000
  )
    return false;
  if (result.issue === -1) return result.loss === 0;
  const issue = incidents[result.issue];
  return (
    Number.isInteger(result.issue) &&
    issue &&
    Number.isFinite(result.loss) &&
    result.loss >= issue.min &&
    result.loss <= issue.max &&
    result.loss < result.elapsed
  );
}

function generator(seed) {
  // Start a separate sequence per round. Reading the target or replaying a
  // stage cannot consume randomness and change the results of a later round.
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

export function simulateRivals(season, index, difficulty, seed) {
  const { stage, variant, reverse, conditions, daylight } =
    season.rounds[index];
  const { surface, km } = stageInfo(stage, variant);
  const reference =
    variant === 3
      ? worldBenchmarks[stage][Number(reverse)]
      : benchmarks[stage][variant * 2 + Number(reverse)];
  const pace =
    reference * speed[difficulty] * weather[conditions] * visibility[daylight];
  const random = generator(seed ^ Math.imul(index + 1, 0x9e3779b9));
  return styles.map(({ pace: skill, surface: preferred, risk, rain }, i) => {
    const vehicle = season.vehicles[i % season.vehicles.length];
    const form = (random() + random() + random() - 1.5) * 0.027;
    const bonus =
      (preferred === surface ? 0.035 : 0) +
      (rain && conditions === "Rain" ? 0.029 : 0);
    const time = pace * carPace[vehicle] * (skill + form - bonus);
    const chance =
      risk * (km >= 10 ? 2 : 1) * (conditions === "Rain" ? 1.25 : 1);
    const issue =
      random() < chance ? Math.floor(random() * incidents.length) : -1;
    const { min, max } = incidents[issue] ?? { min: 0, max: 0 };
    const loss = Math.round((min + random() * (max - min)) * 10) / 10;
    return { elapsed: Math.round((time + loss) * 1000) / 1000, issue, loss };
  });
}

function grid(season, vehicle) {
  return [
    { id: "player", name: "You", player: true, vehicle },
    ...rosters[season.id].map((name, i) => ({
      id: season.id + "-" + i,
      name,
      player: false,
      vehicle: season.vehicles[i % season.vehicles.length],
    })),
  ].map((driver) => ({
    ...driver,
    elapsed: 0,
    points: 0,
    wins: 0,
    incident: "",
  }));
}

export function stageOrder(season, vehicle, result) {
  const rows = grid(season, vehicle);
  rows[0].elapsed = result.elapsed;
  result.rivals.forEach(({ elapsed, issue, loss }, i) => {
    rows[i + 1].elapsed = elapsed;
    if (issue !== -1)
      rows[i + 1].incident =
        incidents[issue].name + " +" + loss.toFixed(1) + " s";
  });
  rows.sort((a, b) => a.elapsed - b.elapsed);
  return rows.map((row, i) => ({
    ...row,
    rank: i + 1,
    points: points[i],
    wins: Number(i === 0),
  }));
}

export function championship(season, vehicle, results) {
  const entries = grid(season, vehicle);
  const byId = new Map(entries.map((row) => [row.id, row]));
  for (const { order } of results) {
    for (const row of order) {
      const total = byId.get(row.id);
      total.elapsed = Math.round((total.elapsed + row.elapsed) * 1000) / 1000;
      total.points += row.points;
      total.wins += row.wins;
    }
  }
  entries.sort(
    (a, b) => b.points - a.points || b.wins - a.wins || a.elapsed - b.elapsed,
  );
  return entries.map((row, i) => ({ ...row, rank: i + 1 }));
}

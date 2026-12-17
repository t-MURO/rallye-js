// Feed a clean, dynamic-weather matrix log to print the tuning inputs.
// Without a log, report the speed and incident bands of the current rosters.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { stages, stageChoices } from "../locations.js";
import { cars } from "../garage.js";
import { seasons, difficulties } from "../seasons.js";
import { simulateRivals } from "../rivals.js";

if (process.argv[2]) {
  const lines = (await readFile(process.argv[2], "utf8")).split("\n");
  const runs = lines
    .filter((line) => line.startsWith('{"id":'))
    .map((line) => JSON.parse(line));
  const weights = cars.map(() => []);
  const benchmarks = stages.map((_, stage) =>
    stageChoices(stage).flatMap((_, variant) =>
      ["f", "r"].map((direction) => {
        const id = [stage, variant, direction].join("-");
        const group = runs
          .filter((r) => r.id === id)
          .sort((a, b) => a.seconds - b.seconds);
        assert.equal(group.length, cars.length, id);
        assert.equal(new Set(group.map((row) => row.car)).size, cars.length);
        const median = group[Math.floor(group.length / 2)].seconds;
        for (const row of group) {
          assert.equal(row.daylight, "Day");
          assert.ok(
            row.weather.includes("Fog") && row.weather.includes("Clear"),
          );
          assert.equal(row.d, row.length);
          weights[row.car].push(row.seconds / median);
        }
        return Number(median.toFixed(1));
      }),
    ),
  );
  const carPace = weights.map((w) =>
    Number((w.reduce((a, b) => a + b) / w.length).toFixed(3)),
  );
  console.log(JSON.stringify({ benchmarks, carPace }));
} else {
  for (const s of seasons) {
    for (const level of difficulties) {
      let speed = 0,
        runs = 0,
        delays = 0;
      const drivers = 1000;
      for (let seed = 0; seed < drivers; seed++) {
        let time = 0;
        for (let i = 0; i < s.rounds.length; i++) {
          const field = simulateRivals(s, i, level, seed);
          time += Math.min(...field.map((r) => r.elapsed));
          delays += field.filter((r) => r.issue !== -1).length;
          runs += field.length;
        }
        speed += (s.km * 3600) / time;
      }
      console.log(
        s.name,
        level,
        (speed / drivers).toFixed(2),
        "km/h",
        ((delays * 100) / runs).toFixed(2) + "% delayed",
      );
    }
  }
}

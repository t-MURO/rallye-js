import { chromium } from "playwright";
import { createServer } from "vite";
import { stages, stageChoices } from "./locations.js";
import { cars } from "./garage.js";
import assert from "node:assert/strict";

const server = await createServer({
  server: { host: "127.0.0.1", hmr: false, watch: null, port: 5240 },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const url = server.resolvedUrls.local[0];
  await page.goto(url + "style.css");
  const courses = stages.flatMap((_, i) =>
    stageChoices(i).flatMap(([, km], j) =>
      ["f", "r"].map((direction) => ({
        id: [i, j, direction].join("-"),
        len: Math.round(km * 1000),
      })),
    ),
  );
  const fleet = cars.length;
  const report = await page.evaluate(
    async ({ courses, fleet }) => {
      const { saveGhost, loadGhost } = await import("/ghost-store.js");
      const { encode, decode } = await import("/trace.js");
      const check = (ok, message) => {
        if (!ok) throw new Error(message);
      };
      const get = async (key, signature) => {
        let result;
        await loadGhost(key, signature, decode, (trace) => {
          result = trace.at(-1);
        });
        return result;
      };
      let bytes = 0,
        count = 0;
      for (const { id, len } of courses) {
        // A 72 km/h run, sampled at the game's 20 Hz replay frequency.
        const trace = encode(
          Array.from({ length: len + 1 }, (_, d) => ({
            time: d / 20,
            d,
            X: Math.sin(d / 12),
            height: Math.sin(d / 45) * 3,
            pitch: 0,
            roll: 0,
            angle: Math.cos(d / 20),
          })),
        );
        const entry = { signature: id, time: len / 20, trace };
        const jobs = [];
        for (let car = 0; car < fleet; car++) {
          jobs.push(saveGhost("rallye-ghost-" + id + "-" + car, entry));
          bytes += trace.length;
          count++;
        }
        await Promise.all(jobs);
      }
      check(!localStorage.length, "unexpected fallback to synchronous storage");
      for (const { id, len } of courses) {
        const first = await get("rallye-ghost-" + id + "-0", id);
        check(first?.d === len && first.time === len / 20, "missing " + id);
      }
      const key = "old-format",
        signature = "v2";
      const run = (time) => ({
        signature,
        time,
        trace: encode(
          [0, time / 2, time].map((t) => ({
            time: t,
            d: t * 20,
            X: 0,
            height: 0,
            pitch: 0,
            roll: 0,
            angle: 0,
          })),
        ),
      });
      localStorage.setItem(
        key,
        JSON.stringify({ signature, trace: run(55).trace }),
      );
      check((await get(key, signature))?.time === 55, "legacy load");
      check(localStorage.getItem(key) === null, "old copy not retired");
      check((await get(key, signature))?.time === 55, "migration");
      await Promise.all([saveGhost(key, run(42)), saveGhost(key, run(44))]);
      localStorage.setItem(key, JSON.stringify(run(58)));
      check(
        (await get(key, signature))?.time === 42,
        "slower time replaced best",
      );
      check((await get(key, "new-road")) === undefined, "stale road");
      return { count, bytes };
    },
    { courses, fleet },
  );
  assert.equal(report.count, courses.length * fleet);
  console.log(
    "Stored",
    report.count,
    "ghosts in IndexedDB,",
    report.bytes,
    "encoded bytes. Legacy migration and simultaneous bests passed.",
  );
  await page.reload();
  const retrieved = await page.evaluate(
    async ({ courses, fleet }) => {
      const { loadGhost } = await import("/ghost-store.js");
      const { decode } = await import("/trace.js");
      let count = 0;
      for (const { id, len } of courses) {
        await Promise.all(
          Array.from({ length: fleet }, (_, car) =>
            loadGhost("rallye-ghost-" + id + "-" + car, id, decode, (trace) => {
              if (trace.at(-1)?.d === len) count++;
            }),
          ),
        );
      }
      return count;
    },
    { courses, fleet },
  );
  assert.equal(retrieved, report.count);
  console.log("Retrieved all", retrieved, "ghosts after a reload");
} finally {
  await browser.close();
  await server.close();
}

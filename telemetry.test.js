import { test } from "node:test";
import assert from "node:assert/strict";
import { sectors, analysisReport } from "./telemetry.js";

test("sector telemetry separates braking and sliding from a reset penalty", () => {
  const samples = [
    { time: 0, v: 0, gear: 1 },
    { time: 0.1, v: 10, gear: 2, brake: 1, brakeTemp: 97 },
    { time: 3.1, v: 0, gear: 1, brake: 1, slip: 0.9 },
    { time: 3.2, v: -5, gear: 1, slip: -0.3 },
  ];
  const rows = sectors(samples, 400, [0.1, 3.1, 1, 1]);
  assert.equal(rows[0].peak, 36);
  assert.equal(rows[0].braking, 0.1);
  assert.equal(rows[0].shifts, 1);
  assert.equal(rows[1].braking, 0);
  assert.equal(rows[1].peak, 18);
  assert.ok(Math.abs(rows[1].sliding - 0.1) < 1e-8);
  assert.equal(rows[1].shifts, 0);
  assert.equal(rows[2].dist, 100);
  assert.match(
    analysisReport(samples, 400, [0.1, 3.1, 1, 1]),
    /Hottest brake 97/,
  );
  assert.equal(analysisReport(samples, 400, [0.1]), "");
});

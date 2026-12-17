import { test } from "node:test";
import assert from "node:assert/strict";
import { createTiming } from "./timing.js";

test("countdown locks driving for three seconds and charges no time", () => {
  const clock = createTiming(0, 0, 100);
  for (const n of ["3", "2", "1"]) {
    assert.equal(clock.signal, n);
    assert.equal(clock.advance(0.9), 0);
    assert.ok(clock.advance(0.1) < 1e-10);
  }
  assert.equal(clock.elapsed, 0);
  assert.ok(Math.abs(clock.advance(0.1) - 0.1) < 1e-10);
  assert.equal(clock.signal, "GO!");
});
test("only a completed fastest run sets the benchmark and resets cannot duplicate a split", () => {
  const store = new Map();
  const storage = {
    localStorage: {
      getItem: (k) => store.get(k),
      setItem: (k, v) => store.set(k, v),
    },
  };
  const run = createTiming(1, 1, 100, storage);
  run.advance(3);
  assert.equal(run.update(10, 25).delta, null);
  assert.equal(run.update(1, 22), undefined);
  assert.equal(run.update(1, 25), undefined);
  run.penalty();
  assert.equal(run.update(5, 50).duration, 10);
  run.update(10, 75);
  assert.equal(store.size, 0);
  run.update(10, 100);
  assert.equal(run.best, 40);
  const again = createTiming(1, 1, 100, storage);
  assert.equal(again.update(9, 25).delta, -1);
  assert.equal(again.update(13, 50).delta, 2);
  again.update(10, 75);
  again.update(11, 100);
  assert.equal(again.best, 40);
  assert.equal(createTiming(1, 2, 100, storage).best, undefined);
});

import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createLeaderboard, apiPath } from "./leaderboard.js";
import { boardId, challenge, fileLimit } from "./competition.js";
import { recording } from "./example-run.mjs";

const now = Date.UTC(2026, 11, 17, 9);
const daily = challenge("daily", now);
const board = "/boards/" + boardId(daily);
async function start(t, file = ":memory:") {
  const api = createLeaderboard({ file, clock: () => now });
  const server = createServer((req, res) =>
    api.handle(req, res, () => res.writeHead(404).end()),
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + apiPath;
  t.after(() => {
    server.close();
    api.close();
  });
  return async function call(
    path,
    { key, method = "GET", entry, headers = {} } = {},
    expected = 200,
  ) {
    const res = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(key ? { "X-Rallye-Key": key } : {}),
        ...headers,
      },
      body:
        entry === undefined
          ? undefined
          : typeof entry === "string"
            ? entry
            : JSON.stringify(entry),
    });
    const data = await res.json();
    assert.equal(res.status, expected, data.error);
    return data;
  };
}

test("two browsers race, improve and download ghosts without sharing driver keys", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rallye-db-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "scores.sqlite");
  const request = await start(t, file);
  const a = randomUUID(),
    b = randomUUID();
  assert.equal((await request(board)).total, 0);
  const original = recording(daily, 65);
  const submit = (key, entry) => request(board, { key, method: "POST", entry });
  const first = await submit(a, original);
  assert.ok(first.improved && first.rows[0].mine);
  const better = await submit(b, { ...recording(daily, 80), name: "Quattro" });
  assert.equal(better.rows[0].name, "Quattro");
  assert.equal(better.rows[1].mine, false);
  const duplicate = await submit(a, recording(daily, 60));
  assert.equal(duplicate.improved, false);
  assert.equal(duplicate.personal.rank, 2);
  assert.equal(duplicate.personal.timeMs, original.timeMs);
  const publicView = await request(board);
  assert.equal(publicView.personal, null);
  assert.ok(
    publicView.rows.every((r) => !r.mine && !Object.hasOwn(r, "owner")),
  );
  assert.ok(!JSON.stringify(publicView).includes(a));
  const ghostPath = "/ghosts/" + first.rows[0].id;
  const downloaded = await request(ghostPath);
  assert.equal(downloaded.trace, original.trace);
  assert.ok(!JSON.stringify(downloaded).includes(a));
  await request(ghostPath, { key: b, method: "DELETE" }, 404);
  const faster = await submit(a, recording(daily, 90));
  assert.equal(faster.personal.rank, 1);
  assert.equal(faster.total, 2);
  await request(ghostPath, {}, 404);
  const second = await start(t, file);
  const own = await second(board, { key: a });
  assert.equal(own.personal.rank, 1);
  await second("/ghosts/" + own.personal.id, { key: a, method: "DELETE" });
  assert.equal((await request(board)).total, 1);
});

test("malformed scores, closed challenges and cross-site writes are rejected", async (t) => {
  const request = await start(t);
  const key = randomUUID();
  const post = (entry, status, headers = {}, url = board) =>
    request(url, { entry, key, method: "POST", headers }, status);
  const run = recording(daily);
  await request(board, { entry: run, method: "POST" }, 401);
  await post("!", 400);
  await post("x".repeat(fileLimit + 1), 413);
  await post({ ...run, name: "<script>" }, 422);
  await post(run, 403, { origin: "https://another.invalid" });
  await post(run, 415, { "content-type": "text/plain" });
  await post({ ...run, stage: 3 }, 422);
  await post({ ...run, trace: "too short" }, 422);
  await post({ ...run, penalties: -3 }, 422);
  const old = challenge("daily", now - 86_400_000);
  await post(recording(old), 422, {}, "/boards/" + old.event);
  await request("/boards/open-wrong", {}, 404);
  assert.equal((await request(board)).total, 0);
});

test("open stages and weekly events keep separate rankings, equal times share a rank", async (t) => {
  const request = await start(t);
  const weekly = challenge("weekly", now);
  const run = recording(weekly);
  const path = "/boards/" + weekly.event;
  const post = (url, entry) =>
    request(url, { entry, key: randomUUID(), method: "POST" });
  await post(path, run);
  await post(path, { ...run, name: "Another driver" });
  const third = await post(path, recording(weekly, 60));
  assert.deepEqual(
    third.rows.map((r) => r.rank),
    [1, 1, 3],
  );
  const open = { ...run, event: "open", tires: "Gravel" };
  const single = await post("/boards/" + boardId(open), open);
  assert.equal(single.total, 1);
  assert.equal((await request(board)).total, 0);
});

test("the private results list includes only this browser's posts and supports deletion across pages", async (t) => {
  const request = await start(t);
  const a = randomUUID(),
    b = randomUUID();
  await request("/entries/0", {}, 401);
  await request("/entries/-1", { key: a }, 404);
  await request("/entries/0", { method: "POST", key: a }, 405);
  const run = recording(daily);
  for (let i = 0; i < 11; i++) {
    const entry = { ...run, event: "open", vehicle: i };
    await request("/boards/" + boardId(entry), {
      key: a,
      method: "POST",
      entry,
    });
  }
  await request(board, { key: b, method: "POST", entry: run });
  const first = await request("/entries/0", { key: a });
  const last = await request("/entries/1", { key: a });
  assert.equal(first.rows.length, 10);
  assert.equal(first.more, true);
  assert.equal(last.more, false);
  assert.equal(last.rows.length, 1);
  assert.equal(
    new Set([...first.rows, ...last.rows].map((r) => r.id)).size,
    11,
  );
  const other = await request("/entries/0", { key: b });
  assert.equal(other.rows.length, 1);
  assert.equal(other.rows[0].board, daily.event);
  assert.equal(other.rows[0].rank, 1);
  assert.ok(!JSON.stringify(first).includes(a));
  assert.ok(!JSON.stringify(first).includes("trace"));
  await request("/ghosts/" + last.rows[0].id, { method: "DELETE", key: a });
  assert.equal((await request("/entries/0", { key: a })).more, false);
});

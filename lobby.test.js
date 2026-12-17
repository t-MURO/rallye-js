import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { createLobbies } from "./lobby-server.js";
const setup = {
  stage: 0,
  variant: 0,
  reverse: false,
  conditions: "Dynamic",
  daylight: "Night",
  vehicle: 1,
  tires: "Gravel",
  manual: true,
};
const host = { op: "host", name: "Anna", setup, interval: 10 };
async function server(t) {
  let now = Date.UTC(2026, 11, 17, 14);
  const api = createLobbies(() => now);
  const server = createServer((req, res) => api.handle(req, res));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const endpoint =
    "http://127.0.0.1:" + server.address().port + "/api/rallye/v1/lobby";
  async function post(data, expected = 200) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    assert.equal(res.status, expected, result.error);
    return result;
  }
  async function enter(input) {
    const { code, token } = await post(input);
    return {
      code,
      token,
      send: (op, details = {}, status) =>
        post({ op, code, token, ...details }, status),
    };
  }
  return { post, enter, advance: (ms) => (now += ms) };
}
test("two live drivers get staggered slots, see progress and keep the first finish after retries", async (t) => {
  const { post, enter, advance } = await server(t);
  const a = await enter(host);
  const b = await enter({ op: "join", code: a.code, name: "Emil" });
  const view = await b.send("sync");
  assert.equal(view.members.length, 2);
  assert.equal(view.setup.tires, "Auto");
  assert.equal(view.setup.vehicle, 1);
  assert.ok(!JSON.stringify(view).includes(a.token));
  assert.ok(!JSON.stringify(view).includes(b.token));
  assert.ok(!view.members[0].mine && view.members[1].mine);
  await a.send("ready", { ready: true });
  await a.send("start", {}, 409);
  await b.send("ready", { ready: true });
  await b.send("start", {}, 403);
  const room = await a.send("start");
  assert.equal(room.members[0].start, room.now + 8000);
  assert.equal(room.members[1].start, room.now + 18000);
  await a.send("start", {}, 409);
  await b.send("ready", { ready: false }, 409);
  await post({ op: "join", code: a.code, name: "Late" }, 409);
  await b.send("finish", { penalties: 0 }, 409);
  advance(12000);
  assert.equal(
    (await b.send("sync", { distance: 1600 })).members[1].progress,
    0,
  );
  await a.send("sync", { distance: 810 });
  assert.equal((await b.send("sync")).members[0].progress, 25);
  for (let i = 0; i < 5; i++) {
    advance(30000);
    await a.send("sync");
    await b.send("sync");
  }
  const first = await a.send("finish", { penalties: 3 });
  assert.equal(first.members[0].timeMs, 157000);
  advance(5000);
  await b.send("finish", { penalties: -3 }, 400);
  const second = await b.send("finish", { penalties: 0 });
  assert.equal(second.members[1].timeMs, 149000);
  assert.equal(
    (await a.send("finish", { penalties: 0 })).members[0].timeMs,
    157000,
  );
  await a.send("leave");
  const after = await b.send("sync");
  assert.equal(after.members[0].timeMs, 157000);
  assert.equal(after.members[0].retired, false);
  await b.send("leave");
  await b.send("sync", {}, 404);
});
test("private rooms validate setups, names, credentials, size and message limits", async (t) => {
  const { post, enter } = await server(t);
  await post({ ...host, name: "<img>" }, 400);
  await post({ ...host, setup: { ...setup, vehicle: 15 } }, 400);
  await post({ ...host, interval: -5 }, 400);
  await post({ ...host, padding: "x".repeat(3000) }, 413);
  const a = await enter(host);
  await post({ op: "sync", code: a.code, token: "bad" }, 403);
  await post({ op: "join", code: a.code, name: "ANNA" }, 409);
  for (let i = 1; i < 8; i++)
    await enter({ op: "join", code: a.code, name: "Guest " + i });
  await post({ op: "join", code: a.code, name: "Ninth" }, 409);
  const view = await a.send("sync");
  assert.equal(view.members.length, 8);
});
test("lobby host changes before the start and a disconnected driver retires during the stage", async (t) => {
  const { advance, enter } = await server(t);
  const a = await enter(host);
  const b = await enter({ op: "join", name: "B", code: a.code });
  advance(20000);
  await b.send("sync");
  advance(16000);
  const view = await b.send("sync");
  assert.ok(
    view.members.length === 1 && view.members[0].host && view.members[0].mine,
  );
  const c = await enter({ op: "join", name: "C", code: b.code });
  await b.send("ready", { ready: true });
  await c.send("ready", { ready: true });
  await b.send("start");
  advance(22000);
  await c.send("sync");
  advance(14000);
  const current = await c.send("sync");
  assert.ok(current.members[0].retired && !current.members[1].retired);
  await b.send("sync", {}, 403);
  advance(36000);
  await c.send("sync", {}, 404);
});

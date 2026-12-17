import { randomInt, randomUUID } from "node:crypto";
import { driverName, validSetup } from "./competition.js";
import { stageInfo } from "./locations.js";

// Rooms are transient and private. A room code admits a driver. The secret
// token returned once during admission authorizes only that driver's actions.
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomCode = () =>
  Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );
const idle = 35000;
const lifetime = 90 * 60 * 1000;
const maxBody = 2048;
class LobbyError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireValue(value, message, status = 400) {
  if (!value) throw new LobbyError(status, message);
}
async function request(req) {
  requireValue(req.method === "POST", "Use POST.", 405);
  requireValue(
    /^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""),
    "Use JSON.",
    415,
  );
  requireValue(
    !(Number(req.headers["content-length"]) > maxBody),
    "Message too large.",
    413,
  );
  const bytes = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    requireValue(size <= maxBody, "Message too large.", 413);
    bytes.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(bytes).toString());
  } catch {
    throw new LobbyError(400, "Unreadable JSON.");
  }
}
function send(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  res.end(JSON.stringify(value));
}

function newRoom(input, now) {
  requireValue(validSetup(input.setup), "Select a valid car and stage.");
  requireValue(
    [5, 10, 15, 30].includes(input.interval),
    "Invalid start interval.",
  );
  const { stage, variant, reverse, vehicle, conditions, daylight } =
    input.setup;
  return {
    created: now,
    members: [],
    interval: input.interval,
    started: false,
    setup: {
      stage,
      variant,
      reverse,
      vehicle,
      conditions,
      daylight,
      event: "open",
      tires: "Auto",
    },
    length: stageInfo(stage, variant).len,
  };
}

function view(code, room, me, now) {
  return {
    code,
    now,
    interval: room.interval,
    setup: room.setup,
    started: room.started,
    members: room.members.map((p) => ({
      name: p.name,
      mine: p === me,
      ready: p.ready,
      host: p === room.members[0],
      start: p.start,
      progress: p.progress,
      timeMs: p.timeMs,
      penalties: p.penalties,
      retired: p.retired,
    })),
  };
}

export function createLobbies(clock = Date.now) {
  const rooms = new Map(),
    rates = new Map();
  function prune(now) {
    for (const [code, room] of rooms) {
      if (!room.started)
        room.members = room.members.filter((p) => now - p.seen < idle);
      else
        for (const p of room.members)
          if (!p.timeMs && now - p.seen >= idle) p.retired = true;
      if (
        now - room.created > lifetime ||
        !room.members.some((p) => !p.left && now - p.seen < idle)
      )
        rooms.delete(code);
    }
  }
  function apply(input, now) {
    prune(now);
    const op = input?.op;
    let code = input?.code,
      room = rooms.get(code);
    if (op === "host" || op === "join") {
      const name = driverName(input.name);
      requireValue(
        name,
        "Enter a driver name with 1–20 letters, numbers or spaces.",
      );
      if (op === "host") {
        requireValue(
          rooms.size < 128,
          "All rooms are occupied. Try again later.",
          503,
        );
        room = newRoom(input, now);
        do {
          code = roomCode();
        } while (rooms.has(code));
        rooms.set(code, room);
      } else {
        requireValue(room, "Room unavailable. Check the code and server.", 404);
        requireValue(!room.started, "This stage has already started.", 409);
        requireValue(
          room.members.length < 8,
          "Room full. Up to eight drivers can race.",
          409,
        );
        requireValue(
          !room.members.some(
            (p) => p.name.toLowerCase() === name.toLowerCase(),
          ),
          "That driver name is taken.",
          409,
        );
      }
      const me = {
        name,
        token: randomUUID(),
        seen: now,
        start: 0,
        ready: false,
        retired: false,
        left: false,
        progress: 0,
        timeMs: 0,
        penalties: 0,
      };
      room.members.push(me);
      return { ...view(code, room, me, now), token: me.token };
    }
    requireValue(room, "Room closed or expired.", 404);
    const me = room.members.find((p) => p.token === input.token && !p.left);
    requireValue(
      me && !me.retired,
      "Driver disconnected. Leave this room.",
      403,
    );
    me.seen = now;
    if (op === "leave") {
      if (room.started) {
        me.left = true;
        if (!me.timeMs) me.retired = true;
      } else room.members.splice(room.members.indexOf(me), 1);
      prune(now);
      return { left: true };
    }
    if (op === "ready") {
      requireValue(
        !room.started && typeof input.ready === "boolean",
        "Unable to change readiness.",
        409,
      );
      me.ready = input.ready;
    } else if (op === "start") {
      requireValue(
        me === room.members[0],
        "Only the host can start the stage.",
        403,
      );
      requireValue(
        !room.started &&
          room.members.length >= 2 &&
          room.members.every((p) => p.ready),
        "Wait for every driver to be ready.",
        409,
      );
      room.started = true;
      room.members.forEach((p, i) => {
        p.start = now + 8000 + i * room.interval * 1000;
      });
    } else if (op === "finish") {
      requireValue(
        room.started && now - me.start >= (room.length / 85) * 1000,
        "Finish is too early.",
        409,
      );
      const n = input.penalties;
      requireValue(
        Number.isSafeInteger(n) && n >= 0 && n <= 3600 && n % 3 === 0,
        "Invalid reset penalties.",
      );
      // First receipt wins, including after a lost response and retry.
      if (!me.timeMs) {
        me.progress = 100;
        me.penalties = n;
        me.timeMs = now - me.start + n * 1000;
      }
    } else if (op === "sync") {
      if (
        input.distance !== undefined &&
        room.started &&
        !me.timeMs &&
        now >= me.start
      ) {
        requireValue(Number.isFinite(input.distance), "Invalid progress.");
        me.progress = Math.max(
          0,
          Math.min(99, Math.floor((100 * input.distance) / room.length)),
        );
      }
    } else throw new LobbyError(400, "Unknown room action.");
    return view(code, room, me, now);
  }
  return {
    async handle(req, res) {
      try {
        const ip = req.socket.remoteAddress,
          now = clock();
        let rate = rates.get(ip);
        if (!rate || now >= rate.until) {
          if (rates.size >= 2048) rates.delete(rates.keys().next().value);
          rate = { requests: 0, admissions: 0, until: now + 60000 };
          rates.set(ip, rate);
        }
        // A single LAN or localhost can have all eight seats polling.
        requireValue(
          ++rate.requests <= 1200,
          "Too many requests. Try again in a minute.",
          429,
        );
        const input = await request(req);
        if (input?.op === "host" || input?.op === "join")
          requireValue(
            ++rate.admissions <= 45,
            "Too many room entries. Try again in a minute.",
            429,
          );
        send(res, 200, apply(input, clock()));
      } catch (error) {
        req.resume();
        if (!(error instanceof LobbyError)) throw error;
        send(res, error.status, { error: error.message });
      }
    },
  };
}

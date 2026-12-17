import { createLobbies } from "./lobby-server.js";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { boardSetup, fileLimit } from "./competition.js";
import { courseFor, RunError, verifyRun } from "./verify-run.js";

export const apiPath = "/api/rallye/v1";
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const homeDB = join(homedir(), ".rallye-js", "leaderboard.sqlite");

function openScores(file) {
  if (file !== ":memory:")
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA busy_timeout=2000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS scores (
      id TEXT PRIMARY KEY, board TEXT NOT NULL, owner TEXT NOT NULL,
      name TEXT NOT NULL, timeMs INTEGER NOT NULL, penalties INTEGER NOT NULL,
      posted INTEGER NOT NULL, ghost BLOB NOT NULL,
      UNIQUE(board,owner)
    );
    CREATE INDEX IF NOT EXISTS results ON scores(board,timeMs,posted);
    CREATE INDEX IF NOT EXISTS history ON scores(owner,posted DESC);
  `);
  const summary = "id,name,timeMs,penalties,posted,owner=? AS mine";
  const leaders = db.prepare(
    `SELECT ${summary} FROM scores WHERE board=? ORDER BY timeMs,posted,id LIMIT 30`,
  );
  const own = db.prepare(
    "SELECT id,name,timeMs,penalties,posted FROM scores WHERE board=? AND owner=?",
  );
  const count = db.prepare("SELECT count(*) AS n FROM scores WHERE board=?");
  const rank = db.prepare(
    "SELECT count(*)+1 AS place FROM scores WHERE board=? AND timeMs<?",
  );
  const history = db.prepare(`SELECT id,board,name,timeMs,posted FROM scores
     WHERE owner=? ORDER BY posted DESC,id LIMIT 11 OFFSET ?`);
  const upsert =
    db.prepare(`INSERT INTO scores(id,board,owner,name,timeMs,penalties,posted,ghost)
    VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(board,owner) DO UPDATE SET id=excluded.id,name=excluded.name,
    timeMs=excluded.timeMs,penalties=excluded.penalties,posted=excluded.posted,
    ghost=excluded.ghost WHERE excluded.timeMs<scores.timeMs`);
  const read = db.prepare("SELECT ghost FROM scores WHERE id=?");
  const remove = db.prepare("DELETE FROM scores WHERE id=? AND owner=?");
  return {
    close: () => db.close(),
    submit(board, owner, run, now) {
      const ghost = deflateRawSync(JSON.stringify(run), { level: 3 });
      const result = upsert.run(
        randomUUID(),
        board,
        owner,
        run.name,
        run.timeMs,
        run.penalties,
        now,
        ghost,
      );
      return result.changes === 1;
    },
    results(board, owner) {
      let lastTime, position;
      const rows = leaders.all(owner, board).map((r, i) => {
        if (lastTime !== r.timeMs) position = i + 1;
        lastTime = r.timeMs;
        return { ...r, mine: !!r.mine, rank: position };
      });
      const me = owner ? own.get(board, owner) : null;
      const personal = me
        ? { ...me, mine: true, rank: rank.get(board, me.timeMs).place }
        : null;
      return { total: count.get(board).n, rows, personal };
    },
    entries(owner, page) {
      const entries = history.all(owner, page * 10);
      return {
        more: entries.length > 10,
        rows: entries.slice(0, 10).map(({ board, ...entry }) => ({
          ...entry,
          board: board.split("@")[0],
          rank: rank.get(board, entry.timeMs).place,
        })),
      };
    },
    get(id) {
      const row = read.get(id);
      return row
        ? JSON.parse(
            inflateRawSync(row.ghost, { maxOutputLength: fileLimit + 1024 }),
          )
        : null;
    },
    remove: (id, owner) => remove.run(id, owner).changes === 1,
  };
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function reply(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  res.end(JSON.stringify(data));
}

async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""))
    throw new RequestError(415, "Expected a JSON ghost.");
  const parts = [];
  let size = 0;
  if (Number(req.headers["content-length"]) > fileLimit)
    throw new RequestError(413, "Ghost file too large.");
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > fileLimit) throw new RequestError(413, "Ghost file too large.");
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw new RequestError(400, "Unreadable JSON.");
  }
}

function clientKey(req) {
  const key = req.headers["x-rallye-key"];
  if (key === undefined && req.method === "GET") return "";
  if (typeof key !== "string" || !uuid.test(key))
    throw new RequestError(401, "A driver key is required.");
  return createHash("sha256").update(key).digest("hex");
}

function sameOrigin(req) {
  const source = req.headers.origin;
  if (!source) return;
  try {
    const url = new URL(source);
    if (
      url.host === req.headers.host &&
      (url.protocol === "https:" || url.protocol === "http:")
    )
      return;
  } catch {}
  throw new RequestError(403, "Cross-origin request rejected.");
}

export function createLeaderboard({
  file = process.env.RALLYE_DATABASE || homeDB,
  clock = Date.now,
} = {}) {
  const rooms = createLobbies(clock);
  let scores;
  const limits = new Map();
  function limit(req) {
    const ip = req.socket.remoteAddress,
      now = clock();
    let state = limits.get(ip);
    if (!state || now >= state.reset) {
      if (limits.size > 4096) limits.delete(limits.keys().next().value);
      state = { read: 0, write: 0, reset: now + 60_000 };
      limits.set(ip, state);
    }
    const over = req.method === "GET" ? ++state.read > 180 : ++state.write > 25;
    if (over) throw new RequestError(429, "Slow down and retry in a minute.");
  }
  async function handle(req, res, next) {
    const path = req.url.split("?", 1)[0];
    if (!path.startsWith(apiPath + "/")) return next();
    try {
      sameOrigin(req);
      if (path === apiPath + "/lobby") return await rooms.handle(req, res);
      limit(req);
      const owner = clientKey(req);
      const [, type, key, extra] = path.slice(apiPath.length).split("/");
      if (extra !== undefined) throw new RequestError(404, "Unknown route.");
      const method = req.method;
      if (type === "entries") {
        if (method !== "GET") throw new RequestError(405, "Use GET.");
        if (!owner) throw new RequestError(401, "A driver key is required.");
        if (!/^(?:0|[1-9]\d{0,5})$/.test(key))
          throw new RequestError(404, "Unknown page.");
        scores ??= openScores(file);
        return reply(res, 200, scores.entries(owner, Number(key)));
      }
      if (type === "boards") {
        const descriptor = boardSetup(key);
        if (!descriptor) throw new RequestError(404, "Unknown board.");
        if (method !== "GET" && method !== "POST")
          throw new RequestError(405, "Use GET or POST.");
        const payload = method === "POST" ? await body(req) : null;
        const now = clock();
        const run =
          method === "POST" ? verifyRun(payload, { now, board: key }) : null;
        const signature = courseFor(descriptor).signature;
        const board = key + "@" + signature;
        scores ??= openScores(file);
        const improved = run
          ? scores.submit(board, owner, run, now)
          : undefined;
        return reply(res, 200, {
          board: key,
          signature,
          now,
          improved,
          ...scores.results(board, owner),
        });
      }
      if (type === "ghosts" && uuid.test(key)) {
        scores ??= openScores(file);
        if (method === "GET") {
          const ghost = scores.get(key);
          if (ghost) return reply(res, 200, ghost);
        } else if (method === "DELETE") {
          if (scores.remove(key, owner))
            return reply(res, 200, { removed: true });
        } else throw new RequestError(405, "Use GET or DELETE.");
        throw new RequestError(404, "This ghost is no longer available.");
      }
      throw new RequestError(404, "Unknown route.");
    } catch (error) {
      req.resume();
      const status =
        error instanceof RunError
          ? 422
          : error instanceof RequestError
            ? error.status
            : 500;
      if (status === 500) console.error("Leaderboard error:", error.message);
      if (!res.headersSent)
        reply(res, status, {
          error:
            status === 500
              ? "Could not access the leaderboard."
              : error.message,
        });
    }
  }
  return {
    handle,
    close() {
      scores?.close();
      scores = undefined;
    },
  };
}

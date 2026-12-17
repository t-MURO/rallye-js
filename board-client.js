import { boardRecording } from "./ghost-store.js";
import { boardId, driverName, fileLimit } from "./competition.js";
import { verifyRun } from "./verify-run.js";
const api = "/api/rallye/v1";
const profileKey = "rallye-player-1";
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const hosted =
  location.protocol === "http:" || location.protocol === "https:";
// Re-read before posting in case a second tab posted first. Reusing the
// existing key keeps prior entries removable from either tab.
function readProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey));
    if (uuid.test(saved?.key))
      return { key: saved.key, name: driverName(saved.name) };
  } catch {}
  return {};
}
export const previousName = () => readProfile().name ?? "";
export const hasDriverKey = () => hosted && !!readProfile().key;
export const postedEntries = (page) => request("/entries/" + page);

function createKey() {
  // LAN games can run without a secure context, where randomUUID is unavailable.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

async function request(path, method = "GET", entry) {
  if (!hosted) throw new Error("Open the served game for shared times.");
  const headers = { Accept: "application/json" };
  const { key } = readProfile();
  if (key) headers["X-Rallye-Key"] = key;
  if (entry) headers["Content-Type"] = "application/json";
  let data, res;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    res = await fetch(api + path, {
      method,
      headers,
      redirect: "error",
      credentials: "omit",
      signal: controller.signal,
      body: entry ? JSON.stringify(entry) : undefined,
    });
    if (!res.headers.get("content-type")?.includes("application/json"))
      throw new Error();
    data = await res.json();
  } catch {
    throw new Error(
      "Timing service unavailable. You can still race and exchange ghost files.",
    );
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok)
    throw new Error(
      typeof data?.error === "string" ? data.error : "Timing service error.",
    );
  return data;
}

export const rememberRun = (run) => boardRecording(boardId(run), run);
export async function localBest(setup) {
  const board = boardId(setup);
  const entry = await boardRecording(board);
  if (!entry) return null;
  try {
    return verifyRun(entry, { board });
  } catch {
    return null;
  }
}

export async function scores(setup) {
  const data = await request("/boards/" + boardId(setup));
  if (!Array.isArray(data?.rows) || data.board !== boardId(setup))
    throw new Error("Wrong timing data.");
  return data;
}
export async function submitResult(run, alias) {
  const name = driverName(alias);
  if (!name)
    throw new Error(
      "Use 1–20 letters, numbers or spaces, starting with a letter or number.",
    );
  const entry = verifyRun({ ...run, name });
  const player = { key: readProfile().key ?? createKey(), name };
  try {
    localStorage.setItem(profileKey, JSON.stringify(player));
  } catch {
    throw new Error(
      "Enable local storage to keep control of your posted time.",
    );
  }
  return request("/boards/" + boardId(entry), "POST", entry);
}
export function removeResult(id) {
  if (!uuid.test(id) || !hasDriverKey()) throw new Error("Unknown result.");
  return request("/ghosts/" + id, "DELETE");
}
export async function fetchRecording(id, setup) {
  if (!uuid.test(id)) throw new Error("Unknown ghost.");
  return verifyRun(await request("/ghosts/" + id), { board: boardId(setup) });
}
export async function openRecording(file) {
  if (!file || file.size > fileLimit)
    throw new Error("Select a Rallye JS ghost under 1.1 MB.");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("Unreadable ghost file.");
  }
  return verifyRun(data);
}
export function download(run) {
  const file = verifyRun(run);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(file)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "rallye-" + boardId(file) + "-" + file.timeMs + ".rallye.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

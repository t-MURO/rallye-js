import { translate } from "./language.js";
import { driverName } from "./competition.js";
import { hosted, previousName } from "./board-client.js";
import { escapeText, raceStrip, statusLine, status } from "./event-panel.js";
import { format } from "./timing.js";
import "./lobby.css";

async function request(data) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  let response, body;
  try {
    response = await fetch("/api/rallye/v1/lobby", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
      body: JSON.stringify(data),
      keepalive: data.op === "leave",
    });
    body = await response.json();
  } catch {
    throw Error("Room server unavailable. Check your connection.");
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok)
    throw Object.assign(Error(body.error || "Cannot join room."), {
      status: response.status,
    });
  return body;
}

const mine = (room) => room.members.find((p) => p.mine);
const remaining = (p, now) => Math.max(0, Math.ceil((p.start - now) / 1000));
function statusText(p, now) {
  if (p.timeMs) return format(p.timeMs / 1000);
  if (p.retired) return "Retired";
  if (!p.start) return p.ready ? "Ready" : "Not ready";
  const wait = remaining(p, now);
  return wait ? "Starts in " + wait + " s" : p.progress + "%";
}
function standings(room, now, results = false) {
  const ordered = [...room.members];
  if (results)
    ordered.sort(
      (a, b) =>
        (a.timeMs || Infinity) - (b.timeMs || Infinity) ||
        b.progress - a.progress,
    );
  const best = ordered[0].timeMs;
  return ordered
    .map((p, i) => {
      const detail =
        results && p.timeMs
          ? (p.timeMs === best
              ? "Fastest"
              : "+" + ((p.timeMs - best) / 1000).toFixed(3) + " s") +
            (p.penalties ? " · +" + p.penalties + " s penalty" : "")
          : p.host
            ? "Host"
            : "Driver " + (room.members.indexOf(p) + 1);
      return `<div class="lobbyEntry ${p.mine ? "lobbyMine" : ""}"><small>${String(i + 1).padStart(2, "0")}</small>
      <div><strong><bdi translate="no">${escapeText(p.name)}</bdi>${p.mine ? " · You" : ""}</strong><span>${detail}</span></div>
      <progress max="100" value="${p.progress}" aria-label="Stage progress" ${!room.started ? "hidden" : ""}></progress>
      <strong>${statusText(p, now)}</strong></div>`;
    })
    .join("");
}

// One connection follows the same driver from the service park into the
// stage and results. Neither the room code nor the name authorizes a result.
function connect(initial, initialSent, launch, manual) {
  let room = initial,
    stopped = false,
    launched = false,
    result = null,
    distance = 0;
  let received = performance.now(),
    serverAtReceipt = room.now + (received - initialSent) / 2;
  let sequence = 0,
    applied = 0,
    error = "",
    fatal = false,
    draw = () => {},
    busy = false;
  const credentials = { code: room.code, token: room.token };
  const now = () => serverAtReceipt + performance.now() - received;
  function refresh() {
    if (stopped) return;
    const me = mine(room);
    if (!launched && room.started && !fatal && remaining(me, now()) <= 6) {
      launched = true;
      draw = () => {};
      launch({ ...room.setup, manual }, null, session);
    }
    draw(room, error, now(), fatal);
  }
  async function send(op, detail = {}) {
    if (stopped || fatal) return;
    const id = ++sequence,
      sent = performance.now();
    try {
      const data = await request({ ...credentials, op, ...detail });
      if (stopped || id < applied) return;
      applied = id;
      room = data;
      received = performance.now();
      serverAtReceipt = room.now + (received - sent) / 2;
      error = "";
    } catch (e) {
      if (stopped || id < applied) return;
      fatal = e.status === 403 || e.status === 404;
      error = e.message;
    }
    refresh();
  }
  async function poll() {
    if (stopped || busy || fatal) return;
    busy = true;
    if (result && !mine(room).timeMs) await send("finish", result);
    else await send("sync", launched ? { distance } : {});
    busy = false;
  }
  const timer = setInterval(poll, 1000);
  const ticker = setInterval(refresh, 250);
  function leave() {
    if (stopped) return;
    stopped = true;
    window.removeEventListener("pagehide", leave);
    clearInterval(timer);
    clearInterval(ticker);
    request({ ...credentials, op: "leave" }).catch(() => {});
  }
  window.addEventListener("pagehide", leave);
  let consumed = 0;
  const session = {
    lobby: true,
    leave,
    caption() {
      if (error)
        return translate(fatal ? "Room closed · Local run" : "Reconnecting…");
      const others = room.members.filter((p) => !p.mine && !p.retired);
      const ahead = others.sort((a, b) => b.progress - a.progress)[0];
      const wait = remaining(mine(room), now());
      if (wait > 3) return translate("Start in " + wait + " s");
      if (!ahead) return translate("Solo") + " · " + room.code;
      return ahead.name + " · " + translate(statusText(ahead, now()));
    },
    advance(clock, elapsed, d) {
      distance = d;
      const caption = document.getElementById("round");
      const label = session.caption();
      if (caption.textContent !== label) caption.textContent = label;
      if (!clock.waiting) return clock.advance(elapsed);
      // Keep the car on the grid until its own slot. Time spent loading the
      // stage counts towards the wait, including after a slow model decode.
      const offset = (now() - mine(room).start) / 1000;
      const target = Math.min(3, Math.max(consumed, 3 + offset));
      clock.advance(target - consumed);
      consumed = target;
      if (offset < 0) return 0;
      if (clock.waiting) clock.advance(3);
      return Math.min(elapsed, offset);
    },
    finish(elapsed, penalties) {
      if (result) return;
      result = { penalties };
      session.local = elapsed;
      send("finish", result);
    },
    room: () => room,
    observe(fn) {
      draw = fn;
      refresh();
    },
    ready: () => send("ready", { ready: !mine(room).ready }),
    start: () => send("start"),
  };
  return session;
}

export function createLobbyUI({ show, select, launch, hub, home, watch }) {
  function open() {
    if (!hosted) {
      show(
        "LIVE RALLY",
        "<p>Live rooms need a shared server. Open the served game in a browser and have every driver use the same address.</p>",
        [["Events", hub]],
        hub,
      );
      return;
    }
    const setup = select();
    let pending = false;
    const p = show(
      "LIVE RALLY",
      raceStrip(setup, "Host this stage") +
        `<p class="quiet">Invite up to seven other drivers on this server. Everyone runs the host’s car, weather and stage with factory tuning, automatic tires and damage enabled.</p>
       <div class="lobbyForm">
       <label>Driver name<input id="lobbyName" type="text" autocomplete="off" maxlength="20" value="${escapeText(previousName())}" placeholder="Your name"></label>
       <label>Start interval<select id="lobbyInterval">${[5, 10, 15, 30].map((n) => `<option value="${n}">${n} seconds</option>`).join("")}</select></label>
       </div>
       <div class="lobbyJoin"><label>Room code<input type="text" id="lobbyCode" autocapitalize="characters" maxlength="6" autocomplete="off" placeholder="ABC234"></label>
       <button id="lobbyJoin">Join room</button></div>
       <p class="quiet">Your name, progress and time are visible in this room. No time is posted to the public leaderboard.</p>${statusLine}`,
      [
        ["Create room", () => enter(true)],
        ["Events", hub],
      ],
      hub,
      "lobbyPanel",
    );
    p.querySelector("#lobbyJoin").onclick = () => enter(false);
    async function enter(host) {
      if (pending) return;
      const name = driverName(p.querySelector("#lobbyName").value);
      const code = p.querySelector("#lobbyCode").value.trim().toUpperCase();
      if (!name)
        return status(
          p,
          "Enter a driver name with 1–20 letters, numbers or spaces.",
        );
      if (!host && !/^[A-Z2-9]{6}$/.test(code))
        return status(p, "Enter the six-character room code.");
      const interval = Number(p.querySelector("#lobbyInterval").value);
      pending = true;
      status(p, host ? "Creating room…" : "Joining room…");
      const sent = performance.now();
      try {
        const data = await request(
          host
            ? { op: "host", name, setup, interval }
            : { op: "join", name, code },
        );
        const session = connect(data, sent, launch, !!setup.manual);
        if (!p.isConnected || !p.closest("dialog[open]"))
          return session.leave();
        wait(session);
      } catch (e) {
        status(p, e.message);
      } finally {
        pending = false;
      }
    }
  }

  function drawRows(panel, room, now, results = false) {
    const rows = panel.querySelector(".lobbyRows");
    const html = standings(room, now, results);
    if (rows.innerHTML !== html) rows.innerHTML = html;
  }

  function wait(session) {
    const room = session.room();
    const back = () => {
      session.leave();
      open();
    };
    const p = show(
      "START LIST",
      `<div class="lobbyCode"><small>Invite code</small><strong id="inviteCode" translate="no">${room.code}</strong><span>${room.interval} s apart</span></div>
      ${raceStrip(room.setup, "Shared stage")}
      <div class="lobbyRows"></div>
      <p class="quiet">Everyone must be ready before the host starts. The server clock keeps running during pauses. Leaving a live stage retires your entry.</p>${statusLine}`,
      [
        ["Ready", session.ready],
        ["Start rally", session.start],
        ["Leave room", back],
      ],
      back,
      "lobbyPanel",
    );
    const ready = p.querySelector('[data-action="0"]'),
      start = p.querySelector('[data-action="1"]');
    session.observe((data, error, now, fatal) => {
      const me = mine(data);
      ready.textContent = me.ready ? "Cancel ready" : "Ready";
      ready.setAttribute("aria-pressed", String(me.ready));
      ready.disabled = fatal || data.started;
      start.hidden = !me.host;
      start.disabled =
        fatal ||
        data.started ||
        data.members.length < 2 ||
        !data.members.every((p) => p.ready);
      drawRows(p, data, now);
      status(
        p,
        error ||
          (data.started
            ? "Your start in " + remaining(me, now) + " s"
            : data.members.length < 2
              ? "Share the invite code with another driver."
              : ""),
      );
    });
  }

  function results(session) {
    const p = show(
      "LIVE RESULTS",
      raceStrip(session.room().setup, "Staggered starts") +
        `<div class="lobbyRows"></div>
      <p class="quiet">Official times run from each assigned start until the server receives the finish, including pauses and reset penalties. Local driving time ${format(session.local)}.</p>${statusLine}`,
      [
        ["Leave room", home],
        ["Watch replay", watch],
      ],
      home,
      "lobbyPanel",
    );
    session.observe((data, error, now) => {
      if (!p.isConnected) return;
      drawRows(p, data, now, true);
      const live = data.members.filter((m) => !m.timeMs && !m.retired);
      status(
        p,
        error ||
          (live.length
            ? live.length + " still on stage"
            : "All drivers accounted for."),
      );
    });
  }
  return { open, results };
}

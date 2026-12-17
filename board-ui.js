import { boardId, boardSetup, describeRace } from "./competition.js";
import {
  download,
  fetchRecording,
  hosted,
  localBest,
  openRecording,
  previousName,
  postedEntries,
  removeResult,
  scores,
  submitResult,
} from "./board-client.js";
import {
  escapeText,
  ghostTime,
  raceStrip,
  rowNumber,
  status,
  statusLine,
} from "./event-panel.js";

function entryLabel(event) {
  if (event?.startsWith("daily-")) return "Daily challenge";
  if (event?.startsWith("weekly-")) return "Weekly challenge";
  return "Time trial";
}

function details(run) {
  return `<span>${run.manual ? "Manual gearbox" : "Auto gearbox"} · ${run.tires === "Auto" ? "Recommended tires" : run.tires + " tires"} · +${run.penalties}s penalties</span>`;
}

function onlineRows(data) {
  const list = [...data.rows];
  if (data.personal && !list.some((row) => row.mine)) list.push(data.personal);
  if (!list.length)
    return '<p class="quiet">No times posted for this event yet.</p>';
  return `<div class="scoreRows">${list
    .map(
      (row, i) => `<div class="scoreRow ${row.mine ? "isPlayer" : ""}">
      <span class="rankNum">${rowNumber(Number(row.rank))}</span>
      <b><bdi translate="no">${escapeText(row.name)}</bdi>${row.mine ? " · You" : ""}</b>
      <strong>${ghostTime(row)}</strong>
      <div class="scoreActions">
        <button data-ghost="${i}">Race</button>
        <button data-save="${i}">Save file</button>
        ${row.mine ? `<button data-remove="${i}">Remove</button>` : ""}
      </div>
    </div>`,
    )
    .join("")}</div>`;
}

export function createBoards({ show, launch }) {
  function confirmGhost(run, back) {
    const setup = boardSetup(boardId(run));
    const closed = setup.until && setup.until <= Date.now();
    const label = closed ? "Practice against ghost" : "Race ghost";
    show(
      "GHOST RACE",
      raceStrip(run, entryLabel(run.event)) +
        `<div class="personalTime"><div><b><bdi translate="no">${escapeText(run.name)}</bdi></b>${details(run)}</div><strong>${ghostTime(run)}</strong></div>
        <p class="quiet">${closed ? "This challenge has closed. Practice in the original conditions." : "Race the recorded line with your gearbox preference in the same car and conditions."} Your personal ghost stays separate.</p>`,
      [
        [label, () => launch({ ...run, manual: undefined }, run)],
        ["Back", back],
      ],
      back,
    );
  }

  function importPicker(panel, back) {
    const input = panel.querySelector("[data-import]");
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = "";
      try {
        const run = await openRecording(file);
        if (panel.isConnected) confirmGhost(run, back);
      } catch (error) {
        status(panel, error.message);
      }
    };
    return () => input.click();
  }

  function submit(run, back, success) {
    const panel = show(
      "POST TIME",
      raceStrip(run, entryLabel(run.event)) +
        `<div class="personalTime"><div><b>Stage time</b>${details(run)}</div><strong>${ghostTime(run)}</strong></div>
      <label class="alias">Driver name<input type="text" autocomplete="off" maxlength="20" placeholder="Choose an alias" id="driverAlias"></label>
      <p class="quiet">Your alias, time, setup and downloadable ghost will be public on this server. Only your fastest run stays on this board. Use the same browser to remove it.</p>${statusLine}`,
      [
        ["Post time", post],
        ["Cancel", back],
      ],
      back,
    );
    const input = panel.querySelector("input");
    input.value = previousName();
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.repeat) {
        e.preventDefault();
        panel.querySelector("button").click();
      }
    };
    input.focus();
    async function post() {
      const button = panel.querySelector("button");
      button.disabled = true;
      status(panel, "Posting time…");
      try {
        const data = await submitResult(run, input.value);
        if (panel.isConnected)
          success(
            data.improved
              ? "Time posted."
              : "Your existing time is faster or tied.",
          );
      } catch (error) {
        status(panel, error.message);
        button.disabled = false;
      }
    }
  }

  function confirmRemoval(row, refresh) {
    const back = () => refresh();
    const confirm = show(
      "REMOVE TIME",
      `<p>Remove your ${ghostTime(row)} result and public ghost from this leaderboard? Your local record stays on this device.</p>${statusLine}`,
      [
        [
          "Remove time",
          async () => {
            const button = confirm.querySelector("button");
            button.disabled = true;
            try {
              await removeResult(row.id);
              if (confirm.isConnected) refresh("Time removed.");
            } catch (e) {
              status(confirm, e.message);
              button.disabled = false;
            }
          },
        ],
        ["Cancel", back],
      ],
      back,
    );
  }

  // Include expired events here so the driver can always remove a time
  // without finding its exact setup or waiting for the challenge to repeat.
  function history(back, page = 0, message = "") {
    const refresh = (msg) => history(back, page, msg);
    const panel = show(
      "MY POSTED TIMES",
      `<p class="quiet">Public times and ghosts posted from this browser to this server, most recent first.</p>${statusLine}
      <div class="historyRows">Loading times…</div>`,
      [["Back", back]],
      back,
    );
    status(panel, message);
    const list = panel.querySelector(".historyRows");
    postedEntries(page)
      .then(({ rows, more }) => {
        if (!panel.isConnected) return;
        if (!rows.length && page > 0) return history(back, page - 1, message);
        list.replaceChildren();
        if (!rows.length) list.textContent = "No posted times.";
        for (const row of rows) {
          const setup = boardSetup(row.board);
          if (!setup) continue;
          const { country, route, car, weather } = describeRace(setup);
          const item = document.createElement("div");
          item.className = "postedRun";
          const event =
            setup.event === "open"
              ? "Time trial"
              : entryLabel(setup.event) + " · " + setup.event.slice(-10);
          item.innerHTML = `<div><small>${event}</small><b>${country} · ${route}</b><span>${car} · ${weather}</span></div>
        <div><small>P${Number(row.rank)} · <bdi translate="no">${escapeText(row.name)}</bdi></small><strong>${ghostTime(row)}</strong></div>
        <div class="scoreActions"><button data-board>Board</button><button data-remove>Remove</button></div>`;
          item.querySelector("[data-board]").onclick = () =>
            board(setup, () => refresh());
          item.querySelector("[data-remove]").onclick = () =>
            confirmRemoval(row, refresh);
          list.append(item);
        }
        const buttons = panel.querySelector(".eventActions");
        function pager(label, n) {
          const button = document.createElement("button");
          button.textContent = label;
          button.onclick = () => history(back, n);
          buttons.append(button);
        }
        if (page > 0) pager("Newer", page - 1);
        if (more) pager("Older", page + 1);
        if (buttons.contains(document.activeElement))
          list.querySelector("button")?.focus({ preventScroll: true });
      })
      .catch((error) => {
        list.textContent = error.message;
      });
  }

  function board(setup, back, run, message = "") {
    const id = boardId(setup);
    const refresh = (msg) => board(setup, back, run, msg);
    const panel = show(
      "LEADERBOARD",
      raceStrip(setup, entryLabel(setup.event)) +
        `<div class="personalRecord"></div>
       <div class="scoreHeading"><h3>Server times</h3><span></span></div>
       <div class="onlineTimes"><p class="quiet">${hosted ? "Loading times…" : "Open the served game to compare times online. Ghost files work offline."}</p></div>
       ${statusLine}<input hidden type="file" accept=".json,application/json" data-import>`,
      [
        ["Load ghost file", () => pick()],
        ["Back", back],
      ],
      back,
      "boardPanel",
    );
    const pick = importPicker(panel, () => refresh());
    status(panel, message);
    const mine = panel.querySelector(".personalRecord");
    function current(entry, title) {
      if (!entry) {
        mine.innerHTML =
          '<p class="quiet">Finish this event to save a personal ghost.</p>';
        return;
      }
      const expired = Date.now() >= boardSetup(id).until;
      mine.innerHTML = `<div class="personalTime"><div><b>${title}</b>${details(entry)}</div><strong>${ghostTime(entry)}</strong></div>
        <div class="scoreActions">
        ${hosted && !expired ? "<button data-share>Post time</button>" : ""}
        <button data-export>Save ghost file</button><button data-race>Race ghost</button>
        </div>`;
      const share = mine.querySelector("[data-share]");
      if (share) share.onclick = () => submit(entry, () => refresh(), refresh);
      mine.querySelector("[data-export]").onclick = () => {
        try {
          download(entry);
        } catch (e) {
          status(panel, e.message);
        }
      };
      mine.querySelector("[data-race]").onclick = () =>
        confirmGhost(entry, () => refresh());
    }
    if (run) current(run, "Your run");
    else localBest(setup).then((entry) => current(entry, "Personal best"));
    if (!hosted) return;
    const target = panel.querySelector(".onlineTimes");
    scores(setup)
      .then((data) => {
        if (!panel.isConnected) return;
        panel.querySelector(".scoreHeading span").textContent =
          data.total + (data.total === 1 ? " driver" : " drivers");
        target.innerHTML = onlineRows(data);
        const rows = [...data.rows];
        if (data.personal && !rows.some((r) => r.mine))
          rows.push(data.personal);
        for (const button of target.querySelectorAll("button")) {
          const [action, index] = Object.entries(button.dataset)[0];
          const row = rows[index];
          button.onclick = async () => {
            if (action === "remove") {
              confirmRemoval(row, refresh);
              return;
            }
            button.disabled = true;
            status(panel, "Loading ghost…");
            try {
              const ghost = await fetchRecording(row.id, setup);
              if (!panel.isConnected) return;
              status(panel, "");
              if (action === "save") download(ghost);
              else confirmGhost(ghost, () => refresh());
            } catch (e) {
              status(panel, e.message);
            } finally {
              button.disabled = false;
            }
          };
        }
      })
      .catch((e) => {
        target.textContent = e.message;
        target.classList.add("quiet");
      });
  }

  function challengePage(setup, back) {
    const refresh = () => challengePage(setup, back);
    const end = new Date(setup.until).toISOString().slice(0, 10);
    const { country } = describeRace(setup);
    const panel = show(
      entryLabel(setup.event).toUpperCase(),
      raceStrip(setup, country) +
        `<div class="eventMetrics"><div><small>Personal best</small><strong data-best>—</strong></div>
      <div><small>Closes at midnight UTC</small><strong>${end}</strong></div></div>
      <p class="quiet">Everyone runs the same car, route, weather and light on automatic tire selection. Choose your usual gearbox and camera. Each event has a separate leaderboard.</p>${statusLine}`,
      [
        [
          "Start challenge",
          () => {
            if (Date.now() >= setup.until) {
              status(
                panel,
                "This event has closed. Go back to load the next challenge.",
              );
              return;
            }
            launch(setup);
          },
        ],
        ["Leaderboard", () => board(setup, refresh)],
        ["Back", back],
      ],
      back,
    );
    localBest(setup).then((best) => {
      if (best)
        panel.querySelector("[data-best]").textContent = ghostTime(best);
    });
  }
  return { board, challengePage, importPicker, history };
}

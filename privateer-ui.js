import {
  createTeam,
  series,
  unlocked,
  price,
  crew,
  kitPrice,
  stockLimit,
  nextStage,
  estimateRepair,
  carCondition,
  finishes,
  podiums,
  sponsorOffers,
  makesAvailable,
  factorySupport,
  makeOf,
} from "./privateer.js";
import { previewImage } from "./gallery.js";
import { cars } from "./garage.js";
import { jobs } from "./service.js";
import { stageInfo } from "./locations.js";
import { format } from "./timing.js";
import { sectorGrid } from "./event-ui.js";
import { raceStrip, escapeText } from "./event-panel.js";
import "./privateer.css";

const money = (amount) => "€" + amount.toLocaleString("en-GB");
const pct = (n) => Math.round(n * 100) + "%";
const disabled = (yes) => (yes ? "disabled" : "");
const name = (vehicle) => cars[vehicle][0];
const heading = (label, value) =>
  `<div><small>${label}</small><strong>${value}</strong></div>`;
const line = (label, value) =>
  `<div class="pvRow"><span>${label}</span><strong>${value}</strong></div>`;

function teamStrip(team) {
  return `<div class="eventMetrics pvMetrics">
    ${heading("Team funds", money(team.cash))}
    ${heading("Spare kits", team.spares + " / " + stockLimit)}
    ${heading("Podiums", podiums(team) + " / " + finishes(team))}
  </div>`;
}

function carCard(vehicle, subtitle) {
  const [, year, hp, weight, , , group] = cars[vehicle];
  return `<div class="pvCar">
    <img alt="" src="${previewImage("vehicle", vehicle)}">
    <div><small>${year} · ${group} · ${hp} hp · ${weight} kg</small>
    <b>${name(vehicle)}</b><span>${subtitle}</span></div>
  </div>`;
}

function logbook(team) {
  return `<details><summary>Accounts · Recent transactions</summary>${team.ledger
    .map(({ note, amount }) =>
      line(
        escapeText(note),
        (amount < 0 ? "−" : "+") + money(Math.abs(amount)),
      ),
    )
    .join("")}</details>`;
}

const trophy = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" aria-hidden="true">
  <path d="M17 14H6q0 17 17 17m24-17h11q0 17-17 17M32 37v11m-10 2h20m-25 6h30"/>
  <path d="M16 8h32c0 20-6 31-16 31S16 28 16 8Z" fill="currentColor"/>
  <path d="m32 12 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z" stroke="none" fill="#192a39"/></svg>`;

export function createPrivateerUI({ show, select, launch, hub, home, watch }) {
  const store = createTeam();
  const panel = (title, body, actions, back, theme = "") =>
    show(
      title,
      body + (store.warning ? `<p class="notice">${store.warning}</p>` : ""),
      actions,
      back,
      "privateer " + theme,
    );
  function open() {
    const team = store.state;
    const vehicle = team.vehicle;
    if (vehicle === null) return showroom(series[0].vehicles[0], hub);
    const car = team.garage[vehicle],
      stage = nextStage(team);
    const { index, cup, round, returning, era } = stage;
    const next = series[era + 1];
    const hint = returning
      ? next
        ? `${next.name} is unlocked. Buy a car in that class to advance, or rerun this series to earn more.`
        : "All four eras are open. Rerun stages to improve your trophies and build your collection."
      : next
        ? `Complete all three stages to unlock ${next.name}.`
        : "Finish this series to earn the final trophy.";
    const settings = select();
    const p = panel(
      "PRIVATEER CAREER",
      teamStrip(team) +
        carCard(
          vehicle,
          `${pct(carCondition(car.wear))} condition · ${car.starts} ${car.starts === 1 ? "finish" : "finishes"}${car.restored ? " · Restored" : ""}`,
        ) +
        `<div class="eventLinks">
        <button id="pvGarage">Garage<span>${Object.keys(team.garage).length} of ${cars.length} cars</span></button>
        <button id="pvWorkshop">Workshop<span>${jobs.filter((j) => car.wear[j.key] > 0).length} worn parts</span></button>
        <button id="pvTeam">Crew &amp; contracts<span>${Number(team.mechanic) + Number(team.navigator)} hires</span></button>
        <button id="pvTrophies">Trophy room<span>${team.records.filter((r) => r.starts >= 3).length} of 4 cups</span></button>
      </div>
      <h3>${returning ? "Exhibition · " : ""}${cup.name} · SS ${index + 1} / 3</h3>` +
        raceStrip({ ...round, vehicle }, "Target " + format(stage.target)) +
        `<p class="quiet">${hint} Wear carries over. Stage setup · ${settings.tires} tires · ${settings.manual ? "manual" : "automatic"} gears.</p>` +
        logbook(team),
      [
        [
          "Start stage",
          () =>
            launch(
              {
                ...round,
                vehicle,
                manual: settings.manual,
                tires: settings.tires,
              },
              null,
              store.entry(),
            ),
        ],
        ["Events", hub],
      ],
      hub,
      "briefPanel",
    );
    p.querySelector("#pvGarage").onclick = garage;
    p.querySelector("#pvWorkshop").onclick = () => workshop();
    p.querySelector("#pvTeam").onclick = teamOffice;
    p.querySelector("#pvTrophies").onclick = trophies;
  }

  function showroom(vehicle, back) {
    const team = store.state;
    const first = team.vehicle === null;
    const offer = (
      prepared,
      label,
      detail,
    ) => `<button data-buy="${Number(prepared)}" ${disabled(team.cash < price(vehicle, prepared))}>
      <small>${label}</small><b>${money(price(vehicle, prepared))}</b>
      <span>${detail}</span></button>`;
    const p = panel(
      first ? "START A TEAM" : "BUY A CAR",
      `<div class="pvKicker"><small>${first ? "1975 · First entry" : "Team funds"}</small><strong>${money(team.cash)}</strong></div>` +
        carCard(vehicle, "Choose a project or a race-ready car.") +
        `<p class="quiet">${first ? "Start as a privateer with two spare kits. Race three stages per era to unlock the next class. Your team saves separately from Historic career." : "Your garage keeps every car you buy. Switching cars changes the series you enter."}</p>
      <div class="pvOffers">
      ${offer(false, "Buy project", "Worn but driveable. Restore five assemblies in the workshop.")}
      ${offer(true, "Buy race-ready", "Fresh tires and rebuilt running gear. Start in perfect condition.")}
      </div>
      <p class="quiet">Prices are in game currency. Purchases save immediately.</p>`,
      [["Back", back]],
      back,
    );
    for (const button of p.querySelectorAll("[data-buy]"))
      button.onclick = () => {
        store.buy(vehicle, button.dataset.buy === "1");
        open();
      };
  }

  function garage() {
    const team = store.state;
    const entries = series
      .map((cup, i) => {
        const locked = i > unlocked(team);
        return (
          `<h3>${cup.name} · ${cup.era}</h3>` +
          (locked
            ? `<p class="quiet">Finish ${series[i - 1].name} to unlock ${cup.vehicles.length} cars.</p>`
            : `<div class="pvCars">${cup.vehicles
                .map((v) => {
                  const car = team.garage[v],
                    active = team.vehicle === v;
                  return `<button data-vehicle="${v}" id="pvCar${v}" aria-pressed="${active}" ${disabled(active)}>
          <img alt="" src="${previewImage("vehicle", v)}">
          <strong>${name(v)}</strong><span>${car ? (active ? "Selected" : "Drive") + " · " + pct(carCondition(car.wear)) : "From " + money(price(v, false))}</span></button>`;
                })
                .join("")}</div>`)
        );
      })
      .join("");
    const p = panel(
      "TEAM GARAGE",
      teamStrip(team) + entries,
      [["Team base", open]],
      open,
    );
    for (const button of p.querySelectorAll("[data-vehicle]")) {
      button.onclick = () => {
        const v = Number(button.dataset.vehicle);
        if (!team.garage[v]) return showroom(v, garage);
        store.select(v);
        open();
      };
    }
  }

  function workshop(selected = [], notice = "") {
    const team = store.state;
    const car = team.garage[team.vehicle];
    const wanted = new Set(selected);
    const p = panel(
      "WORKSHOP",
      teamStrip(team) +
        `<h3>${name(team.vehicle)} · ${pct(carCondition(car.wear))} condition</h3>
      <p class="quiet">Choose repairs. Each uses one kit. Missing kits cost ${money(kitPrice + 200)} each on site.${team.mechanic ? " Mechanic saves 40% on labor." : ""}${factorySupport(team) ? " Factory saves 20% on labor." : ""}</p>
      <div class="pvStock"><strong>Order spares</strong>
        <button data-kits="1" ${disabled(team.spares >= stockLimit || team.cash < kitPrice)}>+1 · ${money(kitPrice)}</button>
        <button data-kits="3" ${disabled(team.spares > stockLimit - 3 || team.cash < kitPrice * 3)}>+3 · ${money(3 * kitPrice)}</button>
      </div>
      <div class="pvParts">${jobs
        .map((job) => {
          const wear = car.wear[job.key];
          return `<button data-part="${job.key}" ${disabled(!wear)} aria-pressed="${wanted.has(job.key)}">
          <strong>${job.key === "damage" ? "Body &amp; glass" : job.label}</strong>
          <span>${wear ? Math.ceil(wear * 100) + "% worn" : "Fresh"}</span>
          <span>${wear ? money(estimateRepair(team, [job.key]).wages) : "—"}</span></button>`;
        })
        .join("")}</div>
      <div class="pvQuote" aria-live="polite"></div>
      <p class="success" role="status">${notice}</p>`,
      [
        ["Repair", fix],
        ["Select all", all],
        ["Team base", open],
      ],
      open,
    );
    const repair = p.querySelector('[data-action="0"]');
    const parts = [...p.querySelectorAll("[data-part]")];
    function refresh() {
      const q = estimateRepair(team, [...wanted]);
      const low = q.total > team.cash;
      repair.disabled = !q.total || low;
      repair.textContent = "Repair · " + money(q.total);
      for (const b of parts)
        b.setAttribute("aria-pressed", String(wanted.has(b.dataset.part)));
      p.querySelector(".pvQuote").innerHTML =
        line(
          `${q.chosen.length} jobs · ${q.chosen.length - q.parts} kits from stock · ${q.parts} on site`,
          money(q.total),
        ) +
        (low
          ? `<p class="notice">Short by ${money(q.total - team.cash)}. Choose fewer jobs or race to earn funds.</p>`
          : "");
    }
    function fix() {
      store.repair([...wanted]);
      const restored =
        !car.restored && store.state.garage[team.vehicle].restored;
      workshop(
        [],
        restored
          ? "Restoration complete. Check your trophy room."
          : "Repairs complete.",
      );
    }
    function all() {
      const worn = parts.filter((b) => !b.disabled);
      const clear = wanted.size === worn.length;
      wanted.clear();
      if (!clear) for (const b of worn) wanted.add(b.dataset.part);
      refresh();
    }
    for (const b of parts)
      b.onclick = () => {
        const k = b.dataset.part;
        if (wanted.has(k)) wanted.delete(k);
        else wanted.add(k);
        refresh();
      };
    for (const b of p.querySelectorAll("[data-kits]"))
      b.onclick = () => {
        store.stock(Number(b.dataset.kits));
        workshop([...wanted], "Spare kits added to stock.");
      };
    refresh();
  }

  function teamOffice() {
    const team = store.state;
    const nextMake = makeOf(team.vehicle);
    const makes = makesAvailable(team);
    const offer = (
      title,
      detail,
      action,
      attr,
      locked,
    ) => `<div class="pvDeal"><div><strong>${title}</strong><span>${detail}</span></div>
      <button ${attr} ${disabled(locked)}>${action}</button></div>`;
    const p = panel(
      "CREW &amp; CONTRACTS",
      teamStrip(team) +
        `<h3>Staff · One-time fee</h3>` +
        Object.entries(crew)
          .map(([id, c]) =>
            offer(
              `${c.name} · ${c.role}`,
              id === "mechanic"
                ? "40% off labor and one spare kit per finish while space remains."
                : "Calls arrive up to 0.6 s earlier. Earn €950 for each stage without a reset.",
              team[id] ? "Hired" : "Hire · " + money(c.cost),
              `data-hire="${id}"`,
              team[id] || team.cash < c.cost,
            ),
          )
          .join("") +
        "<h3>Title sponsor · Choose one</h3>" +
        sponsorOffers
          .map((s) =>
            offer(
              s.name,
              s.terms,
              s.id === team.sponsor
                ? "Signed"
                : s.eligible(team)
                  ? "Sign"
                  : s.id === "local"
                    ? "Finish a stage"
                    : "Earn a podium",
              `data-sponsor="${s.id}"`,
              s.id === team.sponsor || !s.eligible(team),
            ),
          )
          .join("") +
        "<h3>Manufacturer · Choose one</h3>" +
        `<p class="quiet">Finish two stages in one make for an offer. Drive that make for €1,200 per finish and 20% off labor. Other cars pause the deal.</p>` +
        [...new Set([...makes, nextMake])]
          .map((make) => {
            const count = Object.entries(team.garage)
              .filter(([v]) => makeOf(v) === make)
              .reduce((n, [, c]) => n + c.starts, 0);
            return offer(
              make + " Motorsport",
              count + (count === 1 ? " finish" : " finishes"),
              team.factory === make
                ? make === nextMake
                  ? "Active"
                  : "Paused"
                : count >= 2
                  ? "Sign"
                  : "Locked",
              `data-factory="${make}"`,
              team.factory === make || count < 2,
            );
          })
          .join(""),
      [["Team base", open]],
      open,
    );
    for (const b of p.querySelectorAll(
      "[data-hire], [data-sponsor], [data-factory]",
    ))
      b.onclick = () => {
        if (b.dataset.hire) store.hire(b.dataset.hire);
        else if (b.dataset.sponsor) store.signSponsor(b.dataset.sponsor);
        else store.signFactory(b.dataset.factory);
        teamOffice();
      };
  }

  function trophies() {
    const team = store.state;
    const carsOwned = Object.values(team.garage);
    const wins = team.records.reduce((n, r) => n + r.wins, 0);
    const cups = team.records
      .map((r, i) => {
        const cup = series[i],
          complete = r.starts >= 3;
        const rank = complete
          ? Math.max(...r.best.map((run) => run.rank))
          : null;
        const medal = !complete
          ? "pending"
          : rank === 1
            ? "gold"
            : rank <= 3
              ? "silver"
              : "bronze";
        return `<div class="pvCup ${medal}">${trophy}<div><small>${complete ? medal : r.starts + " of 3"}</small>
        <b>${cup.name}</b><span>${cup.era}</span></div></div>`;
      })
      .join("");
    const records = team.records
      .map((r, i) =>
        !r.starts
          ? ""
          : `<h3>${series[i].name}</h3>` +
            r.best
              .map((run, j) => {
                if (!run) return "";
                const round = series[i].rounds[j];
                const info = stageInfo(round.stage, round.variant);
                return line(
                  `SS ${j + 1} · ${info.name} · ${name(run.vehicle)}`,
                  "P" + run.rank + " · " + format(run.elapsed),
                );
              })
              .join(""),
      )
      .join("");
    panel(
      "TROPHY ROOM",
      `<div class="eventMetrics">${heading("Stage wins", wins)}${heading("Restored", carsOwned.filter((c) => c.restored).length)}${heading("Cars", carsOwned.length + " / " + cars.length)}</div>
       <div class="pvCups">${cups}</div>
       <p class="quiet">Finish all three stages for bronze. Place on the podium on every stage for silver, or win all three for gold. Reruns can improve your best results.</p>` +
        records,
      [["Team base", open]],
      open,
    );
  }

  function results(session) {
    const {
      rank,
      vehicle,
      elapsed,
      penalties,
      earnings,
      income,
      stage,
      firstCup,
      splits,
      personalBest,
    } = session.last;
    const back = async () => {
      await home();
      open();
    };
    const next = series[stage.era + 1];
    panel(
      "PRIVATEER FINISH",
      raceStrip(
        { ...stage.round, vehicle },
        stage.cup.name + " · SS " + (stage.index + 1),
      ) +
        `<div class="eventMetrics pvMetrics">${heading("Stage · P" + rank, format(elapsed))}${heading("Earned", "+" + money(income))}${heading("Balance", money(store.state.cash))}</div>
      ${firstCup ? `<p class="success">Trophy earned. ${next ? next.name + " is now open in your garage." : "You completed all four eras!"}</p>` : ""}
      <p class="quiet">${personalBest ? "Personal best in this series. " : ""}${penalties ? "Includes " + penalties + " s in reset penalties." : "No reset penalties."} Target ${format(stage.target)}.</p>
      <h3>Stage income</h3>${earnings.map(([label, amount]) => line(label, money(amount))).join("")}
      ${splits?.targets ? `<details><summary>Sectors vs fastest rival</summary>${sectorGrid(splits.sectors, splits.targets)}</details>` : ""}`,
      [
        ["Team base", back],
        ["Watch replay", watch],
        ["Save & exit", home],
      ],
      back,
    );
  }
  return { open, results };
}

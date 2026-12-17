import { careerFileLimit, previewBackup } from "./career.js";
import { cars } from "./garage.js";
import { status, statusLine } from "./event-panel.js";

export function careerFiles({ store, show, profile, hub }) {
  let input;
  const actions = [["Back", hub]];
  if (store.profile.starts) actions.push(["Save backup", download]);
  actions.push(["Restore backup", () => input.click()]);
  function download() {
    const file = store.backup();
    if (!file) return;
    const url = URL.createObjectURL(
      new Blob([file], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      "rallye-career-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  function confirm(text, preview) {
    const summary = preview.season
      ? `<p>${preview.season} · ${cars[preview.vehicle][0]} · ${preview.completed} stages complete</p>`
      : "";
    const panel = show(
      "RESTORE CAREER?",
      `<div class="eventMetrics"><div><small>Stages in backup</small><strong>${preview.stages}</strong></div><div><small>Distance</small><strong>${preview.distanceKm.toFixed(1)} km</strong></div></div>
      ${summary}<p>This will replace this browser’s current career and driver record. ${store.profile.starts ? "Cancel to save a backup of your current progress first." : ""}</p>${statusLine}`,
      [
        [
          "Restore career",
          () => {
            try {
              store.restore(text);
            } catch {
              status(
                panel,
                "Could not save this career. Check browser storage and close other game tabs before reloading. Your current progress is unchanged.",
              );
              return;
            }
            hub();
          },
        ],
        ["Cancel", profile],
      ],
      profile,
    );
  }
  function bind(panel) {
    input = panel.querySelector("[data-career-file]");
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = "";
      try {
        if (file.size > careerFileLimit) throw Error();
        const text = await file.text();
        if (panel.isConnected) confirm(text, previewBackup(text));
      } catch {
        status(
          panel,
          "Choose a valid Rallye JS career backup. Your progress is unchanged.",
        );
      }
    };
  }
  return { bind, actions };
}

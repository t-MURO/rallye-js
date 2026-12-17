// Skip disabled jobs, file pickers, closed details and filtered garage tiles.
export function dialogControls(dialog) {
  return [
    ...dialog.querySelectorAll(
      "button:enabled, select:enabled, input:enabled, summary",
    ),
  ].filter(
    (field) =>
      !field.closest("[hidden], [inert]") && field.getClientRects().length,
  );
}

// Native Tab scrolling only accounts for the dialog edge. The sticky action
// bar can still cover the focused field on a short phone.
export function revealEventControl(dialog, field) {
  if (!dialog.contains(field)) return;
  const actions = dialog.querySelector(".eventActions");
  const frame = dialog.getBoundingClientRect();
  const rect = field.getBoundingClientRect();
  const limit =
    actions &&
    !actions.contains(field) &&
    getComputedStyle(actions).position === "sticky"
      ? actions.getBoundingClientRect().top
      : frame.bottom;
  if (rect.top < frame.top + 6) dialog.scrollTop -= frame.top + 6 - rect.top;
  else if (rect.bottom > limit - 6) dialog.scrollTop += rect.bottom - limit + 6;
}

// Events has two columns of tiles followed by a variable number of rows of
// links. Work in screen coordinates so the same D-pad works after reflow.
function neighbor(items, current, vertical, step) {
  const box = current.getBoundingClientRect();
  const center = (r) => [r.x + r.width / 2, r.y + r.height / 2];
  const [x, y] = center(box);
  let nearest,
    best = Infinity;
  for (const item of items) {
    const rect = item.getBoundingClientRect();
    const [a, b] = center(rect);
    const sameRow = b >= box.top && b <= box.bottom;
    if (vertical === sameRow) continue;
    const distance = step * (vertical ? b - y : a - x);
    if (distance <= 0) continue;
    const score = distance + (vertical ? Math.abs(a - x) * 0.35 : 0);
    if (score < best) {
      nearest = item;
      best = score;
    }
  }
  return nearest;
}

export function moveEventFocus(dialog, key, controller = false) {
  if (!key?.startsWith("Arrow")) return false;
  const panel = dialog.querySelector(".eventPanel");
  if (!panel) return false;
  const current = document.activeElement;
  const vertical = key === "ArrowUp" || key === "ArrowDown";
  // Arrow presses edit native selects, ranges and aliases. The pad uses
  // left/right to adjust a field and up/down to move to another control.
  if (current.matches("input, select") && (!controller || !vertical))
    return false;
  const items = dialogControls(panel);
  const i = items.indexOf(current);
  const step = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
  let target;
  if (i < 0) target = items[0];
  else if (panel.classList.contains("eventHome") || !vertical) {
    target = neighbor(items, current, vertical, step);
  } else {
    // When the only controls are pinned to the bottom, let the D-pad
    // scroll the record, calendar or times above them before wrapping.
    const next = items[i + step];
    const footer = current.closest(".eventActions");
    if (
      footer &&
      getComputedStyle(footer).position === "sticky" &&
      (step > 0
        ? dialog.scrollTop + dialog.clientHeight < dialog.scrollHeight - 1
        : dialog.scrollTop > 1)
    ) {
      dialog.scrollTop +=
        step * Math.max(50, dialog.clientHeight - footer.offsetHeight - 36);
      return true;
    }
    target = next ?? (step > 0 ? items[0] : items.at(-1));
  }
  if (target) {
    target.focus({ preventScroll: true });
    revealEventControl(dialog, target);
    if (!vertical && current.closest(".standTabs")?.contains(target))
      target.click();
  }
  return true;
}

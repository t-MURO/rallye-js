import { dialogControls, moveEventFocus } from "./event-navigation.js";

function rescale(value, deadZone) {
  const magnitude = Math.max(0, Math.min(1, Math.abs(value)) - deadZone);
  return magnitude ? (Math.sign(value) * magnitude) / (1 - deadZone) : 0;
}

// Standard Gamepad API layout. Positive steering means left in vehicle space.
export function samplePad(pad, previous, steeringZone, pedalZone) {
  const buttons = pad.buttons.map((button) => button.pressed);
  const pressed = (i) => buttons[i] && !previous[i];
  const pedal = (i) => rescale(pad.buttons[i]?.value ?? 0, pedalZone);
  return {
    buttons,
    pressed,
    axis: rescale(-(pad.axes[0] ?? 0), steeringZone),
    throttle: pedal(7),
    brake: pedal(6),
    hand: buttons[0],
  };
}

export function startController(onPad, wheel, preview) {
  if (!navigator.getGamepads) return;
  // Chromium suppresses :focus-visible after a tap, even if a controller
  // subsequently moves focus. Restore the ring until the next pointer input.
  const dialog = document.getElementById("modal");
  document.addEventListener(
    "pointerdown",
    () => dialog?.removeAttribute("data-gamepad"),
    true,
  );
  let index,
    wasWheel,
    previous = [];
  function poll() {
    let devices;
    try {
      devices = navigator.getGamepads();
    } catch {
      // Embedding pages can disable gamepad access.
      devices = [];
    }
    requestAnimationFrame(poll);
    const connected = Array.from(devices).filter((p) => p?.connected);
    if (dialog?.open) preview?.(connected);
    const selected = wheel?.id && connected.find((p) => p.id === wheel.id);
    const pad = selected || connected.find((p) => p.mapping === "standard");
    if (!pad && index === undefined) return;
    if (index !== pad?.index || !!selected !== wasWheel) previous = [];
    wasWheel = !!selected;
    index = pad?.index;
    if (
      dialog &&
      !dialog.hasAttribute("data-gamepad") &&
      pad?.buttons.some((button, i) => button.pressed && !previous[i])
    ) {
      dialog.setAttribute("data-gamepad", "");
    }
    previous = onPad(pad, previous, wasWheel);
  }
  requestAnimationFrame(poll);
}

// Keyboard and D-pad share the same focus order. Up/down moves between
// fields and left/right edits a value without opening a native picker.
export function moveDialogFocus(dialog, direction) {
  const current = document.activeElement;
  const horizontal = direction === "ArrowLeft" || direction === "ArrowRight";
  const step = direction === "ArrowUp" || direction === "ArrowLeft" ? -1 : 1;
  if (horizontal && current.tagName === "SELECT") {
    const n = current.options.length;
    if (n > 1) {
      current.selectedIndex = (current.selectedIndex + step + n) % n;
      current.dispatchEvent(new Event("input", { bubbles: true }));
      current.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return;
  }
  if (horizontal && current.type === "range") {
    current.stepUp(step);
    current.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (moveEventFocus(dialog, direction)) return;
  const items = dialogControls(dialog);
  const i = items.indexOf(current);
  const start = i < 0 && step < 0 ? 0 : i;
  const target = items[(start + items.length + step) % items.length];
  target?.focus();
  target?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function navigateDialog(
  dialog,
  pressed,
  direction = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].find(
    (_, index) => pressed(index + 12),
  ),
) {
  if (direction) return moveDialogFocus(dialog, direction);
  if (pressed(0) && dialogControls(dialog).includes(document.activeElement))
    document.activeElement.click();
  else if (pressed(1) || pressed(9))
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
}

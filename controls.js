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

export function navigateDialog(
  dialog,
  pressed,
  direction = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].find(
    (_, index) => pressed(index + 12),
  ),
) {
  if (!direction && !pressed(0) && !pressed(1) && !pressed(9)) return;
  if (moveEventFocus(dialog, direction, true)) return;
  const items = dialogControls(dialog);
  const current = document.activeElement;
  const i = items.indexOf(current);
  if (pressed(12) || pressed(13)) {
    const start = i < 0 && pressed(12) ? 0 : i;
    items[
      (start + items.length + (pressed(12) ? -1 : 1)) % items.length
    ]?.focus();
  } else if (pressed(14) || pressed(15)) {
    const dir = pressed(14) ? -1 : 1;
    if (current.tagName === "SELECT") {
      current.selectedIndex =
        (current.selectedIndex + dir + current.options.length) %
        current.options.length;
      current.dispatchEvent(new Event("change"));
    } else if (current.type === "range") {
      current.stepUp(dir);
      current.dispatchEvent(new Event("input"));
    }
  } else if (pressed(0) && i >= 0) current.click();
  else if (pressed(1) || pressed(9))
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
}

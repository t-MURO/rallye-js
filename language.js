import messages from "./translations.json" with { type: "json" };

const storageKey = "rallye-language";
const locales = ["en", "de", "es"];
let language = "en";
try {
  const saved =
    typeof window !== "undefined" && window.localStorage.getItem(storageKey);
  if (locales.includes(saved)) language = saved;
} catch {
  // Private windows can still change the language for this session.
}

const lookup = new Map();
const templates = [];
for (const [source, translations] of Object.entries(messages)) {
  if (source.includes("{0}")) {
    const pattern = source
      .split(/\{\d+\}/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("(.+?)");
    templates.push([new RegExp("^" + pattern + "$"), translations]);
  } else {
    lookup.set(source, translations);
    lookup.set(
      source.toUpperCase(),
      translations.map((s) => s.toUpperCase()),
    );
  }
}

function label(text, index) {
  const exact = lookup.get(text);
  if (exact) return exact[index];
  if (!/[a-zA-Z]/.test(text)) return text;
  if (text.startsWith("✓ ")) return "✓ " + label(text.slice(2), index);
  // Composite captions keep distances, car names and times intact.
  for (const delimiter of [" · ", " / ", ". "]) {
    if (!text.includes(delimiter)) continue;
    const parts = text.split(delimiter);
    return parts
      .map((part, i) => {
        const stop = delimiter === ". " && i < parts.length - 1;
        return label(part + (stop ? "." : ""), index);
      })
      .join(delimiter === ". " ? " " : delimiter);
  }
  if (text.endsWith(" ·")) return label(text.slice(0, -2), index) + " ·";
  if (text.startsWith("· ")) return "· " + label(text.slice(2), index);
  for (const [pattern, translations] of templates) {
    const match = pattern.exec(text);
    if (match)
      return translations[index].replace(/\{(\d+)\}/g, (_, n) =>
        label(match[Number(n) + 1], index),
      );
  }
  return text;
}

export function translate(text, locale = language) {
  const index = locales.indexOf(locale) - 1;
  if (index < 0 || !text) return text;
  const source = text.trim();
  const result = label(source.replace(/\s+/g, " "), index)
    .replace(/(\d+)\.(\d+)(?= (?:km|s)\b)/g, "$1,$2")
    .replace(/(\d+),(\d{3})(?= kg\b)/g, "$1 $2")
    .replace(
      /€(\d+(?:,\d{3})*)/g,
      (_, amount) => amount.replaceAll(",", " ") + " €",
    );
  return result === source ? text : text.replace(source, () => result);
}

// Keep the original display strings so a language change never needs to
// rebuild the menu, reload a stage or discard an in-progress settings edit.
const originals = new WeakMap();
const attributes = ["aria-label", "title", "placeholder", "label"];
export function localize(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.data.trim() || node.parentElement?.closest('[translate="no"]'))
      return;
    if (!originals.has(node)) originals.set(node, node.data);
    const value = translate(originals.get(node));
    if (node.data !== value) node.data = value;
    return;
  }
  if (
    node.nodeType !== Node.ELEMENT_NODE ||
    node.getAttribute("translate") === "no"
  )
    return;
  // Option labels without explicit values also act as game identifiers.
  if (node.tagName === "OPTION" && !node.hasAttribute("value"))
    node.setAttribute("value", node.value);
  for (const name of attributes) {
    const attribute = node.getAttributeNode(name);
    if (!attribute) continue;
    if (!originals.has(attribute)) originals.set(attribute, attribute.value);
    const value = translate(originals.get(attribute));
    if (attribute.value !== value) attribute.value = value;
  }
  for (const child of node.childNodes) localize(child);
}

const roots = ["menu", "hud", "loading", "fullscreenNotice", "modal", "cinema"];
function refresh() {
  document.documentElement.lang = language;
  document.title = translate("Rallye JS — Main Menu");
  for (const id of roots) localize(document.getElementById(id));
}

export function initLanguage() {
  refresh();
  // Watch only UI panels whose templates can be replaced asynchronously.
  // The race HUD updates directly, outside the observer, at frame rate.
  const observer = new MutationObserver((changes) => {
    if (language === "en") return;
    for (const change of changes) {
      for (const child of change.addedNodes) {
        if (child.isConnected) localize(child);
      }
    }
  });
  for (const id of ["menu", "loading", "modal", "cinema"])
    observer.observe(document.getElementById(id), {
      childList: true,
      subtree: true,
    });
}

export function bindLanguage(onChange) {
  const picker = document.getElementById("language");
  picker.value = language;
  picker.onchange = () => {
    language = picker.value;
    try {
      localStorage.setItem(storageKey, language);
    } catch {}
    refresh();
    onChange();
  };
}

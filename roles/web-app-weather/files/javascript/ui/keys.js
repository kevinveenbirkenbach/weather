// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const HOTKEY = "alt+shift+w";
const FORM_FIELDS = ["INPUT", "TEXTAREA", "SELECT"];

export function parseHotkey(text) {
  const parts = String(text || HOTKEY).toLowerCase().split("+").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) {
    return parseHotkey(HOTKEY);
  }
  const key = parts.pop();
  return {key, alt: parts.includes("alt"), shift: parts.includes("shift"), ctrl: parts.includes("ctrl"), meta: parts.includes("meta")};
}

export function pressed(hotkey, event) {
  const code = event.code || "";
  const key = code.startsWith("Key") ? code.slice(3).toLowerCase() : code.startsWith("Digit") ? code.slice(5) : String(event.key || "").toLowerCase();
  return key === hotkey.key && event.altKey === hotkey.alt && event.shiftKey === hotkey.shift && event.ctrlKey === hotkey.ctrl && event.metaKey === hotkey.meta;
}

export function typing(target) {
  return Boolean(target && (target.isContentEditable || FORM_FIELDS.includes(target.tagName)));
}

export function keysLabel(hotkey) {
  return String(hotkey).split("+").map((part) => part.trim()).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("+");
}

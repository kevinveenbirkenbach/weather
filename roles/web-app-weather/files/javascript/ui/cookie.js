// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const COOKIE = "weather";
export const MODES = ["full", "still", "values", "off"];
export const PREFS = {mode: MODES};

export function readPrefs(cookie) {
  const raw = String(cookie || "").split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`));
  const params = new URLSearchParams(raw ? raw.slice(COOKIE.length + 1) : "");
  return Object.fromEntries(Object.entries(PREFS).filter(([name, allowed]) => allowed.includes(params.get(name))).map(([name]) => [name, params.get(name)]));
}

export function prefsCookie(prefs, domain, secure) {
  const params = new URLSearchParams(Object.entries(PREFS).filter(([name, allowed]) => allowed.includes(prefs[name])).map(([name]) => [name, prefs[name]]));
  return [`${COOKIE}=${params}`, "Path=/", "Max-Age=31536000", "SameSite=Lax", ...(domain ? [`Domain=${domain}`] : []), ...(secure ? ["Secure"] : [])].join("; ");
}

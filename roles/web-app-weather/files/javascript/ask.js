// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {requestUrl} from "./place.js";
import {adapt} from "./providers/index.js";

export const PROVIDER_HEADER = "X-Weather-Provider";

export async function ask(source, cell, {fetcher, signal}) {
  try {
    const response = await fetcher(requestUrl(source, cell), {credentials: "omit", referrerPolicy: "no-referrer", signal});
    if (!response.ok) {
      return null;
    }
    const provider = String(response.headers.get(PROVIDER_HEADER) ?? "").trim().toLowerCase();
    const state = adapt(provider, await response.json());
    return state && {...state, cell: cell.key};
  } catch {
    return null;
  }
}

// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
export const LAYER_CSS = `
:host { position: fixed; inset: 0; z-index: -1; display: block; pointer-events: none; contain: strict; transition: opacity 600ms ease; }
canvas { display: block; width: 100%; height: 100%; }
:host([data-covered]) canvas { display: none; }
:host([data-scheme="light"]) { --base: #ffffff; }
:host([data-scheme="dark"]) { --base: #000000; }
.panel { pointer-events: auto; position: fixed; inset: 1rem 1rem auto auto; margin: 0; width: min(20rem, calc(100vw - 2rem)); box-sizing: border-box;
  padding: 0.9rem; border: 1px solid color-mix(in srgb, var(--cosmos-text, CanvasText) 22%, transparent); border-radius: 1rem;
  color: var(--cosmos-text, CanvasText); background: color-mix(in srgb, var(--cosmos-sky-top, Canvas) 20%, var(--base, Canvas));
  backdrop-filter: blur(14px) saturate(1.2); box-shadow: 0 18px 48px rgb(0 0 0 / 35%); font: 14px/1.4 system-ui, sans-serif; }
.panel::backdrop { background: transparent; }
header { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
header strong { font-size: 1rem; }
header .refresh { margin-inline-start: auto; }
.condition { display: inline-grid; place-items: center; }
.condition svg { inline-size: 1.6rem; block-size: 1.6rem; }
.note { margin: 0 0 0.7rem; font-size: 0.85rem; opacity: 0.85; }
.row { display: flex; gap: 0.4rem; margin-bottom: 0.5rem; }
.credit { margin: 0 0 0.3rem; font-size: 0.72rem; opacity: 0.75; }
.credit[hidden] { display: none; }
.credit a { color: inherit; }
.hint { margin: 0; font-size: 0.78rem; opacity: 0.75; }
button { display: inline-grid; place-items: center; inline-size: 2.4rem; block-size: 2.4rem; padding: 0; border-radius: 0.7rem; cursor: pointer;
  color: inherit; background: color-mix(in srgb, currentColor 8%, transparent); border: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
button[aria-pressed="true"] { background: color-mix(in srgb, currentColor 22%, transparent); border-color: currentColor; }
button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
svg { inline-size: 1.15rem; block-size: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
@media (prefers-reduced-motion: reduce) { :host { transition: none; } }
@media (prefers-reduced-transparency: reduce) { .panel { backdrop-filter: none; background: var(--base, Canvas); } }
`;

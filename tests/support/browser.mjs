import {FakeContext} from "./canvas.mjs";
import {FakeObserver, clock, network, registry, styles, tell} from "./platform.mjs";

let page = null;

const SELECTOR = /^([a-z][a-z0-9-]*)?(?:\.([a-z-]+))?(?:\[([a-z-]+)\])?$/;

function matchesSelector(node, selector) {
  const match = SELECTOR.exec(selector);
  if (!match) {
    return node.localName === selector;
  }
  const [, tag, name, attribute] = match;
  return (!tag || node.localName === tag) && (!name || (node.getAttribute("class") ?? "").split(" ").includes(name)) && (!attribute || node.hasAttribute(attribute));
}

function each(node, visit, shadow) {
  for (const child of node.children) {
    visit(child);
    each(child, visit, shadow);
  }
  if (shadow && node.shadowRoot) {
    visit(node.shadowRoot);
    each(node.shadowRoot, visit, shadow);
  }
}

function lifecycle(node, name, ...args) {
  const callback = node[name];
  if (typeof callback === "function" && page.registry.has(node.localName)) {
    try {
      callback.call(node, ...args);
    } catch (error) {
      page.errors.push(error);
    }
  }
}

function connect(node) {
  lifecycle(node, "connectedCallback");
  each(node, (child) => lifecycle(child, "connectedCallback"), true);
}

function disconnect(node) {
  lifecycle(node, "disconnectedCallback");
  each(node, (child) => lifecycle(child, "disconnectedCallback"), true);
}

function registeredName(Constructor) {
  const entry = [...(page?.registry ?? [])].find(([, Defined]) => Defined === Constructor);
  return entry ? entry[0] : "";
}

function up(node) {
  return node.parentNode ? node.parentNode : node.host;
}

export class FakeNode extends EventTarget {
  constructor(localName) {
    super();
    this.localName = localName === undefined ? registeredName(new.target) : localName;
    this.attributes = new Map();
    this.children = [];
    this.parentNode = null;
    this.host = null;
    this.shadowRoot = null;
    this.mutations = [];
    this.styleWrites = [];
    this.popoverOpen = false;
    this.text = "";
    this.frames = [];
    this.calls = {};
    this.drawn = [];
    this.context = null;
    this.width = 300;
    this.height = 150;
    const self = this;
    this.style = new Proxy({}, {set(target, name, value) {
      self.styleWrites.push(String(name));
      target[name] = value;
      return true;
    }});
    this.dataset = new Proxy({}, {
      get: (target, name) => self.getAttribute(`data-${String(name).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`) ?? undefined,
      set: (target, name, value) => {
        self.setAttribute(`data-${String(name).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, value);
        return true;
      },
    });
  }

  get tagName() {
    return this.localName.toUpperCase();
  }

  get isConnected() {
    let node = this;
    while (node) {
      if (node === page?.document.documentElement) {
        return true;
      }
      node = up(node);
    }
    return false;
  }

  get hidden() {
    return this.hasAttribute("hidden");
  }

  set hidden(value) {
    this.toggleAttribute("hidden", Boolean(value));
  }

  get textContent() {
    return this.localName === "#text" ? this.text : this.children.map((child) => child.textContent).join("");
  }

  set textContent(value) {
    this.replaceChildren(String(value));
  }

  setAttribute(name, value) {
    const old = this.getAttribute(name);
    this.mutations.push(name);
    this.attributes.set(name, String(value));
    tell(page?.observers ?? [], {type: "attributes", attributeName: name, oldValue: old, target: this, addedNodes: [], removedNodes: []});
    if (this.constructor.observedAttributes?.includes(name)) {
      lifecycle(this, "attributeChangedCallback", name, old, String(value));
    }
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  removeAttribute(name) {
    if (!this.attributes.has(name)) {
      return;
    }
    const old = this.getAttribute(name);
    this.mutations.push(name);
    this.attributes.delete(name);
    if (this.constructor.observedAttributes?.includes(name)) {
      lifecycle(this, "attributeChangedCallback", name, old, null);
    }
  }

  toggleAttribute(name, force) {
    const on = force === undefined ? !this.hasAttribute(name) : force;
    if (on && !this.hasAttribute(name)) {
      this.setAttribute(name, "");
    } else if (!on) {
      this.removeAttribute(name);
    }
    return on;
  }

  attachShadow() {
    this.shadowRoot = new FakeNode("#shadow-root");
    this.shadowRoot.host = this;
    this.shadowRoot.adoptedStyleSheets = [];
    return this.shadowRoot;
  }

  insert(node, index) {
    const child = typeof node === "string" ? Object.assign(new FakeNode("#text"), {text: node}) : node;
    child.remove();
    child.parentNode = this;
    this.children.splice(index, 0, child);
    if (child.isConnected) {
      connect(child);
    }
    tell(page?.observers ?? [], {target: this, addedNodes: [child], removedNodes: []});
  }

  append(...nodes) {
    for (const node of nodes) {
      this.insert(node, this.children.length);
    }
  }

  appendChild(node) {
    this.append(node);
    return node;
  }

  prepend(...nodes) {
    [...nodes].reverse().forEach((node) => this.insert(node, 0));
  }

  after(...nodes) {
    const parent = this.parentNode;
    let index = parent.children.indexOf(this) + 1;
    for (const node of nodes) {
      parent.insert(node, index);
      index += 1;
    }
  }

  remove() {
    const parent = this.parentNode;
    if (!parent) {
      return;
    }
    const connected = this.isConnected;
    parent.children.splice(parent.children.indexOf(this), 1);
    this.parentNode = null;
    if (connected) {
      disconnect(this);
    }
    tell(page?.observers ?? [], {target: parent, addedNodes: [], removedNodes: [this]});
  }

  replaceChildren(...nodes) {
    [...this.children].forEach((child) => child.remove());
    this.append(...nodes);
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector) {
    const found = [];
    each(this, (node) => matchesSelector(node, selector) && found.push(node), false);
    return found;
  }

  find(selector) {
    const found = [];
    each(this, (node) => matchesSelector(node, selector) && found.push(node), true);
    return found;
  }

  matches(selector) {
    return selector === ":popover-open" ? this.popoverOpen : matchesSelector(this, selector);
  }

  showPopover() {
    this.popoverOpen = true;
    this.dispatchEvent(Object.assign(new Event("toggle"), {newState: "open"}));
  }

  hidePopover() {
    this.popoverOpen = false;
    this.dispatchEvent(Object.assign(new Event("toggle"), {newState: "closed"}));
  }

  focus() {
    page.document.activeElement = this;
  }

  click() {
    const path = [];
    for (let node = this; node; node = up(node)) {
      path.push(node);
    }
    const event = Object.assign(new Event("click", {cancelable: true}), {composedPath: () => path});
    this.dispatchEvent(event);
    page.document.dispatchEvent(event);
  }

  getContext() {
    this.context ??= new FakeContext(this);
    return this.context;
  }
}

class FakeDocument extends EventTarget {
  constructor() {
    super();
    this.documentElement = new FakeNode("html");
    this.documentElement.append(new FakeNode("head"), new FakeNode("body"));
    this.adoptedStyleSheets = [];
    this.visibilityState = "visible";
    this.activeElement = null;
    this.jar = new Map();
    this.cookieWrites = [];
  }

  get body() {
    return this.documentElement.children.find((node) => node.localName === "body") ?? null;
  }

  get head() {
    return this.documentElement.children.find((node) => node.localName === "head") ?? null;
  }

  get cookie() {
    return [...this.jar].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  set cookie(text) {
    this.cookieWrites.push(text);
    const [pair] = text.split(";");
    const cut = pair.indexOf("=");
    this.jar.set(pair.slice(0, cut).trim(), pair.slice(cut + 1));
  }

  createElement(tag) {
    const Defined = page.registry.get(tag);
    page.made.push(tag);
    return Defined ? new Defined() : new FakeNode(tag);
  }

  createElementNS(namespace, tag) {
    return new FakeNode(tag);
  }

  querySelector(selector) {
    return this.documentElement.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.documentElement.querySelectorAll(selector);
  }
}

class FakeSheet {
  text = "";

  replaceSync(text) {
    this.text = text;
  }
}

function storage(name) {
  const touch = (action) => (...args) => {
    page.storage.push([name, action, ...args]);
    return null;
  };
  return {getItem: touch("getItem"), setItem: touch("setItem"), removeItem: touch("removeItem"), clear: touch("clear"), key: touch("key"), length: 0};
}

const PLAIN_PAGE = Object.freeze({
  framed: false, reduced: false, hidden: false, cookie: "", config: null, cosmos: null, sky: false, covered: false, look: {}, respond: () => new Error("offline"),
  prepare: () => {},
});

function dress(document, {cookie, config: settings, sky}) {
  if (cookie) {
    document.cookie = cookie;
    document.cookieWrites.length = 0;
  }
  if (settings) {
    const script = new FakeNode("script");
    script.setAttribute("data-weather", JSON.stringify(settings));
    document.head.append(script);
  }
  if (sky) {
    document.body.append(new FakeNode("cosmos-sky"), new FakeNode("main"));
  }
  for (const name of ["weather:change", "weather:open", "weather:close"]) {
    document.addEventListener(name, (event) => page.events.push([name, event.detail]));
  }
}

function takeOver(cosmos) {
  const {document, window, observers} = page;
  Object.assign(globalThis, {
    HTMLElement: FakeNode, CSSStyleSheet: FakeSheet, document, window, cosmos, customElements: registry(page), fetch: network(page), ...styles(page),
    MutationObserver: class extends FakeObserver {
      constructor(callback) {
        super(callback, observers);
      }
    },
    location: {protocol: "https:", hash: "", hostname: "app.example.org"},
  });
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(globalThis, name, {value: storage(name), configurable: true, writable: true});
  }
  Object.defineProperty(globalThis, "indexedDB", {value: {open: (...args) => page.storage.push(["indexedDB", "open", ...args])}, configurable: true, writable: true});
}

/**
 * Args:
 *   options: the page facts that differ from PLAIN_PAGE (framed, reduced, hidden, cookie, config, cosmos, sky, covered, look, respond, prepare).
 * Returns:
 *   the fake page the library runs in.
 */
export function install(options) {
  const unknown = Object.keys(options).filter((name) => !Object.hasOwn(PLAIN_PAGE, name));
  if (unknown.length > 0) {
    throw new TypeError(`install: unknown page option ${unknown.join(", ")}; known are ${Object.keys(PLAIN_PAGE).join(", ")}`);
  }
  const {framed, reduced, hidden, cookie, config, cosmos, sky, covered, look, respond, prepare} = {...PLAIN_PAGE, ...options};
  const document = new FakeDocument();
  const timers = new Map();
  const window = Object.assign(new EventTarget(), clock(timers, () => page.frameMs), {innerWidth: 320, innerHeight: 180});
  window.top = framed ? {} : window;
  page = {
    document, window, timers, registry: new Map(), errors: [], observers: [], requests: [], storage: [], events: [], respond,
    media: {"(prefers-reduced-motion: reduce)": reduced, "(prefers-color-scheme: dark)": false}, motion: new EventTarget(),
    surfaces: {html: {backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "none"}, body: {backgroundColor: covered ? "rgb(255, 255, 255)" : "rgba(0, 0, 0, 0)", backgroundImage: "none"}},
    look, frameMs: 16, made: [],
    colorScheme: "normal",
  };
  document.visibilityState = hidden ? "hidden" : "visible";
  dress(document, {cookie, config, sky});
  takeOver(cosmos);
  page.mutate = () => page.observers.forEach((observer) => observer.watches.length && observer.callback([], observer));
  page.layer = () => document.querySelector("weather-layer");
  page.canvas = () => page.layer()?.shadowRoot.find("canvas")[0] ?? null;
  page.key = (props, target) => {
    const event = Object.assign(new Event("keydown", {cancelable: true}), {repeat: false, altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, ...props, composedPath: () => [target]});
    document.dispatchEvent(event);
    return event;
  };
  page.press = (props) => page.key(props, document.body);
  prepare(page);
  return page;
}

export const settle = () => new Promise((resolve) => setImmediate(resolve));
export const NOON = Date.parse("2026-12-09T12:00:00Z");
export const MINUTE = 60000;

let loads = 0;

export async function load(entry) {
  loads += 1;
  return import(`${entry}?load-${loads}`);
}

export async function pass(t, ms) {
  const end = Date.now() + ms;
  for (;;) {
    t.mock.timers.tick(0);
    await settle();
    const now = Date.now();
    const next = Math.min(end, ...[...(page?.timers.values() ?? [])].filter((due) => due > now));
    if (next <= now) {
      return;
    }
    t.mock.timers.tick(next - now);
    await settle();
  }
}

export async function open(t, entry, options = {}) {
  t.mock.timers.enable({apis: ["setTimeout", "Date"], now: NOON});
  const current = install(options);
  await load(entry);
  await pass(t, 0);
  return current;
}

export function maxPerWindow(times, windowMs) {
  return times.reduce((most, start, index) => Math.max(most, times.slice(index).filter((time) => time - start < windowMs).length), 0);
}

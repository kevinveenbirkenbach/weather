function holds(target, node) {
  let current = node;
  while (current) {
    if (current === target) {
      return true;
    }
    current = current.parentNode;
  }
  return false;
}

export class FakeObserver {
  watches = [];
  records = [];

  constructor(callback, observers) {
    this.callback = callback;
    observers.push(this);
  }

  observe(target, options) {
    this.watches.push({target, ...options});
  }

  disconnect() {
    this.watches = [];
    this.records = [];
  }

  note(record) {
    const wanted = ({childList, attributeFilter}) => (record.type === "attributes" ? attributeFilter?.includes(record.attributeName) : childList);
    if (!this.watches.some((watch) => wanted(watch) && (watch.target === record.target || (watch.subtree && holds(watch.target, record.target))))) {
      return;
    }
    this.records.push(record);
    if (this.records.length === 1) {
      queueMicrotask(() => {
        const records = this.records;
        this.records = [];
        if (records.length > 0) {
          this.callback(records, this);
        }
      });
    }
  }
}

export const tell = (observers, record) => observers.forEach((observer) => observer.note(record));

const timerDelay = (delay) => (Number.isFinite(Number(delay)) ? Math.max(0, Number(delay)) : 0);

export function clock(timers, frameMs) {
  const later = (callback, delay, ...args) => {
    const wait = timerDelay(delay);
    const timer = globalThis.setTimeout((...values) => {
      timers.delete(timer);
      callback(...values);
    }, wait, ...args);
    timers.set(timer, Date.now() + wait);
    return timer;
  };
  return {
    setTimeout: later,
    clearTimeout: (timer) => {
      if (timer) {
        timers.delete(timer);
        globalThis.clearTimeout(timer);
      }
    },
    requestAnimationFrame: (callback) => later(callback, frameMs()),
  };
}

export function registry(page) {
  const waiting = new Map();
  return {
    define: (name, Defined) => {
      page.registry.set(name, Defined);
      waiting.get(name)?.resolve(Defined);
    },
    get: (name) => page.registry.get(name),
    whenDefined: (name) => {
      if (!waiting.has(name)) {
        waiting.set(name, Promise.withResolvers());
      }
      return waiting.get(name).promise;
    },
  };
}

export const network = (page) => async (url, init) => {
  page.requests.push({url, at: Date.now(), init});
  const reply = page.respond(url);
  if (reply instanceof Error) {
    throw reply;
  }
  return {
    ok: reply.status >= 200 && reply.status < 300,
    status: reply.status,
    headers: {get: (name) => (name.toLowerCase() === "x-weather-provider" ? reply.provider : null)},
    json: async () => (typeof reply.body === "string" ? JSON.parse(reply.body) : structuredClone(reply.body)),
  };
};

export function styles(page) {
  const {document} = page;
  const heard = page.motion;
  return {
    getComputedStyle: (node) => {
      const surface = node === document.body ? page.surfaces.body : node === document.documentElement ? page.surfaces.html : {};
      return {...surface, colorScheme: page.colorScheme, getPropertyValue: (name) => (node === document.documentElement ? page.look[name] ?? "" : "")};
    },
    matchMedia: (query) => ({
      get matches() {
        return Boolean(page.media[query]);
      },
      addEventListener: heard.addEventListener.bind(heard),
      removeEventListener: heard.removeEventListener.bind(heard),
    }),
  };
}

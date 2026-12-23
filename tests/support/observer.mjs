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
    if (!this.watches.some(({target, childList, subtree}) => childList && (target === record.target || (subtree && holds(target, record.target))))) {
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

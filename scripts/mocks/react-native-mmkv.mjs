const inMemoryStore = new Map();

export class MockMMKV {
  constructor(config = {}) {
    this.id = config.id || 'default';
  }

  getString(key) {
    const v = inMemoryStore.get(`${this.id}:${key}`);
    return typeof v === 'string' ? v : undefined;
  }

  set(key, value) {
    inMemoryStore.set(`${this.id}:${key}`, value);
  }

  getNumber(key) {
    const v = inMemoryStore.get(`${this.id}:${key}`);
    return typeof v === 'number' ? v : undefined;
  }

  getBoolean(key) {
    const v = inMemoryStore.get(`${this.id}:${key}`);
    return typeof v === 'boolean' ? v : undefined;
  }

  remove(key) {
    inMemoryStore.delete(`${this.id}:${key}`);
  }

  clearAll() {
    for (const k of inMemoryStore.keys()) {
      if (k.startsWith(`${this.id}:`)) {
        inMemoryStore.delete(k);
      }
    }
  }

  getAllKeys() {
    const prefix = `${this.id}:`;
    const keys = [];
    for (const k of inMemoryStore.keys()) {
      if (k.startsWith(prefix)) {
        keys.push(k.substring(prefix.length));
      }
    }
    return keys;
  }

  contains(key) {
    return inMemoryStore.has(`${this.id}:${key}`);
  }
}

export function createMMKV(config) {
  return new MockMMKV(config);
}

export default {
  createMMKV,
  MockMMKV,
};

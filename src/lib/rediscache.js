// MOCKED — in-memory, data lost on container sleep
const store = new Map();
const redis = {
  get: async (k) => store.get(k) ?? null,
  set: async (k, v) => {
    store.set(k, v);
    return "OK";
  },
  setex: async (k, _ttl, v) => {
    store.set(k, v);
    return "OK";
  },
  del: async (k) => store.delete(k),
  incr: async (k) => {
    const n = (store.get(k) || 0) + 1;
    store.set(k, n);
    return n;
  },
  keys: async (pattern) => {
    const regex = new RegExp("^" + String(pattern).replace(/\*/g, ".*") + "$");
    return Array.from(store.keys()).filter((k) => regex.test(k));
  },
  on: () => redis,
};

export { redis };
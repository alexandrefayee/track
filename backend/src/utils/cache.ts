const TTL_MS = 2 * 60 * 1000; // 2 minutes

const store = new Map<string, { v: unknown; t: number }>();

export function get<T>(key: string): T | undefined {
  const e = store.get(key);
  if (!e || Date.now() - e.t > TTL_MS) {
    if (e) store.delete(key);
    return undefined;
  }
  return e.v as T;
}

export function set<T>(key: string, value: T): void {
  store.set(key, { v: value, t: Date.now() });
}

export function invalidate(key: string): void {
  store.delete(key);
}

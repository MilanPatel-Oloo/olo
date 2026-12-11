// Last-loaded copies of screen data, so a screen can show something straight away
// and refresh from the server behind it. Kept in memory for instant reads while the
// app runs and in AsyncStorage for the next launch.
//
// Keys must include the user id, because this can hold private data (messages,
// phone number). clearCache() runs on every sign-out. Failures only cost speed,
// so they're never thrown: a missed read just means loading from the server.

import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "oloo.cache.v1.";
const memory = new Map<string, unknown>();

export function peekCache<T>(key: string): T | undefined {
  return memory.get(key) as T | undefined;
}

export async function readCache<T>(key: string): Promise<T | undefined> {
  if (memory.has(key)) return memory.get(key) as T;
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (raw === null) return undefined;
    const value = JSON.parse(raw) as T;
    memory.set(key, value);
    return value;
  } catch (e) {
    console.warn("[cache] read failed", key, e);
    return undefined;
  }
}

export function writeCache<T>(key: string, value: T) {
  memory.set(key, value);
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(value))
    .catch((e) => console.warn("[cache] write failed", key, e));
}

export async function clearCache() {
  memory.clear();
  queries.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(PREFIX)));
  } catch (e) {
    console.warn("[cache] clear failed", e);
  }
}

// ---------- query cache ----------
// In-memory results of shared read queries (Home pages, banners, categories),
// so revisiting a page within `ttlMs` reuses the result instead of querying
// the database again. Concurrent calls for the same key share one request,
// and a failed request is dropped so the next call retries. Writes that change
// the data call invalidateQueries() (see liveApi.ts); pull-to-refresh passes
// force. Not persisted: a cold start always fetches fresh data.

type QueryEntry = { at: number; promise: Promise<unknown>; value?: unknown; done: boolean };
const queries = new Map<string, QueryEntry>();

export const QUERY_TTL_MS = 5 * 60 * 1000;

function isFresh(e: QueryEntry | undefined, ttlMs: number): e is QueryEntry {
  return !!e && Date.now() - e.at < ttlMs;
}

export function cachedQuery<T>(
  key: string, fetcher: () => Promise<T>, opts: { ttlMs?: number; force?: boolean } = {},
): Promise<T> {
  const ttlMs = opts.ttlMs ?? QUERY_TTL_MS;
  const hit = queries.get(key);
  if (!opts.force && isFresh(hit, ttlMs)) return hit.promise as Promise<T>;
  const entry: QueryEntry = { at: Date.now(), promise: Promise.resolve(), done: false };
  entry.promise = fetcher().then(
    (value) => { entry.value = value; entry.done = true; return value; },
    (e) => { if (queries.get(key) === entry) queries.delete(key); throw e; },
  );
  queries.set(key, entry);
  return entry.promise as Promise<T>;
}

// The cached result, if it's loaded and still fresh (for a first render without a spinner).
export function peekQuery<T>(key: string, ttlMs = QUERY_TTL_MS): T | undefined {
  const hit = queries.get(key);
  return isFresh(hit, ttlMs) && hit.done ? (hit.value as T) : undefined;
}

// Drops every cached query whose key starts with one of the prefixes.
export function invalidateQueries(...prefixes: string[]) {
  for (const key of [...queries.keys()]) {
    if (prefixes.some((p) => key.startsWith(p))) queries.delete(key);
  }
}

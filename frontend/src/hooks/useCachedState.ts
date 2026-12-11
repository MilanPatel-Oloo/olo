// useState whose value is remembered between visits (see src/lib/cache.ts): it starts
// from the last saved copy, and every set saves a new one. `ready` turns true once
// there's real data to show, from the cache or from the server, so a screen can show
// a spinner rather than a false "nothing here" while the first load runs.
// `toSaved` picks what gets saved, for values with parts that shouldn't be kept.
// Usage: const [rows, setRows, ready] = useCachedState(`inbox:${user.id}`, []);

import { useCallback, useEffect, useRef, useState } from "react";
import { peekCache, readCache, writeCache } from "@/src/lib/cache";

export function useCachedState<T>(key: string | null, initial: T, toSaved?: (value: T) => T) {
  const initialRef = useRef(initial);
  const toSavedRef = useRef(toSaved);
  const [state, setState] = useState(() => {
    const cached = key ? peekCache<T>(key) : undefined;
    return { value: cached ?? initial, ready: cached !== undefined };
  });
  const latest = useRef(state.value);
  // Fresh data has arrived, so a slower cache read must not overwrite it.
  const fresh = useRef(false);

  useEffect(() => {
    if (!key) return;
    let active = true;
    fresh.current = false;
    readCache<T>(key).then((cached) => {
      if (!active || fresh.current) return;
      latest.current = cached ?? initialRef.current;
      setState({ value: latest.current, ready: cached !== undefined });
    });
    return () => { active = false; };
  }, [key]);

  const setValue = useCallback((next: T | ((prev: T) => T)) => {
    const value = typeof next === "function" ? (next as (prev: T) => T)(latest.current) : next;
    fresh.current = true;
    latest.current = value;
    setState({ value, ready: true });
    if (key) writeCache(key, toSavedRef.current ? toSavedRef.current(value) : value);
  }, [key]);

  return [state.value, setValue, state.ready] as const;
}

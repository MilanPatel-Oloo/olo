// Wraps a screen's load() so a failed request (offline, server error) never
// becomes an unhandled promise rejection. The error is kept in state so the
// screen can show <LoadError onRetry={reload} />.
// `loading` is true until a load has finished (or failed) for the current `key`,
// so a screen can show <Loader /> instead of a false "nothing here" while data
// arrives. Pass a key built from the screen's tab/filters to show the loader
// again when they change; plain reloads (focus, pull-to-refresh) keep the old
// data on screen.
// Usage: const { reload, loadError, loading } = useLoad(load, `${tab}`);  then call reload() everywhere.

import { useCallback, useState } from "react";

export function useLoad(load: () => Promise<unknown>, key = "") {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      await load();
      setLoadError(null);
    } catch (e: any) {
      if (__DEV__) console.warn("[load] failed", e?.message ?? e);
      setLoadError(e?.message || "Could not load");
    } finally {
      // A slower load for an older key leaves `loading` on until the current one lands.
      setLoadedKey(key);
    }
  }, [load, key]);

  return { reload, loadError, loading: loadedKey !== key };
}

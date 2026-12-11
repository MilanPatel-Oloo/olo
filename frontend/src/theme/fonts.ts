// Loads the display / body / mono fonts bundled in assets/fonts. Release builds
// also embed them natively (see the expo-font plugin in app.json), so text is
// measured with the right font from the first render; loading here covers Expo Go.
// Falls through on error so the app still boots (system font tofu-safe).

import * as Font from "expo-font";
import { useEffect, useState } from "react";

const FONT_SOURCES = {
  ArchivoBlack: require("@/assets/fonts/ArchivoBlack.ttf"),
  Inter: require("@/assets/fonts/Inter.ttf"),
  InterMed: require("@/assets/fonts/InterMed.ttf"),
  InterBold: require("@/assets/fonts/InterBold.ttf"),
  JetBrainsMono: require("@/assets/fonts/JetBrainsMono.ttf"),
  JetBrainsMonoBold: require("@/assets/fonts/JetBrainsMonoBold.ttf"),
};

export function useAppFonts() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await Font.loadAsync(FONT_SOURCES);
        if (mounted) setLoaded(true);
      } catch (e) {
        console.warn("[fonts] failed to load, falling back to system", e);
        if (mounted) setError(e as Error);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return { loaded, error, ready: loaded || !!error };
}

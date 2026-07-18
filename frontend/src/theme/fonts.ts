// Loads the display / body / mono fonts remotely via expo-font.
// Falls through on error so the app still boots (system font tofu-safe).

import * as Font from "expo-font";
import { useEffect, useState } from "react";

// Fontsource jsdelivr CDN — stable and CORS-friendly for RN Web.
const FONT_SOURCES: Record<string, string> = {
  ArchivoBlack: "https://cdn.jsdelivr.net/fontsource/fonts/archivo-black@latest/latin-400-normal.ttf",
  Inter: "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.ttf",
  InterMed: "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-500-normal.ttf",
  InterBold: "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-700-normal.ttf",
  JetBrainsMono: "https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-400-normal.ttf",
  JetBrainsMonoBold: "https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-700-normal.ttf",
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

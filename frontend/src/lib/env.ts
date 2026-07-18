// Env + mock-mode detection.
// When Supabase keys are missing / placeholder, we activate the on-device mock adapter
// so every screen still works end-to-end. Swap in real keys in .env to switch to Supabase.

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isMockMode = (() => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return true;
  if (SUPABASE_URL.includes("your-project")) return true;
  if (SUPABASE_ANON_KEY.startsWith("placeholder")) return true;
  return false;
})();

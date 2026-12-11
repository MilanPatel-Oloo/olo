// Shared bits of the email/mobile + password auth flow (used by liveApi.ts).

export type SignUpPayload = {
  name: string; // username from signup step 2 (stored as profiles.name)
  email: string;
  phone: string;
  password: string;
  city: string;
  photoUrl: string; // signup avatar (data URI from the image picker)
};

export type SignupAvailability = { emailTaken: boolean; phoneTaken: boolean };

export const INVALID_LOGIN_MESSAGE = "Incorrect email/mobile number or password.";
export const BANNED_LOGIN_MESSAGE = "This account has been banned or suspended by Olo. You can't log in with it right now.";

// Banned, or suspended until a date that hasn't passed yet. Used by AuthGate to
// lock the app; the server enforces the same rule (supabase/ban-enforcement.sql).
export type AccountRestriction = { kind: "banned" } | { kind: "suspended"; until: string };

export function accountRestriction(
  profile: { isBanned: boolean; isSuspendedUntil: string | null } | null | undefined,
): AccountRestriction | null {
  if (!profile) return null;
  if (profile.isBanned) return { kind: "banned" };
  if (profile.isSuspendedUntil && new Date(profile.isSuspendedUntil).getTime() > Date.now()) {
    return { kind: "suspended", until: profile.isSuspendedUntil };
  }
  return null;
}

// "98765 43210" / "+91 98765 43210" / "919876543210" → "+919876543210".
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

// Indian mobile: 10 digits starting 6–9 (after stripping +91 / 0).
export function isValidIndianMobile(raw: string): boolean {
  const digits = raw.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

// Fallback name when signup sends none: start from the email handle
// ("rahul.patel@…" → "Rahul Patel"). Editable later in profile edit.
// Keep in sync with supabase/functions/create-account.
export function nameFromEmail(email: string): string {
  const name = email.split("@")[0]
    .split(/[._\-+]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .slice(0, 40)
    .trim();
  return name || "Olo User";
}

// "+919876543210" → "+91 98765 43210"
// Also accepts "919876543210" (how Supabase Auth stores phones) or 10 digits.
export function formatPhone(raw: string): string {
  const m = normalizePhone(raw).match(/^\+91(\d{5})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : raw;
}

// Signup (email + mobile + password). Runs with the service role so the
// account, avatar and profile rows are created together — if any step fails
// the auth user and uploaded photo are removed again.
//
// Deploy: supabase functions deploy create-account --no-verify-jwt

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Fallback when no username is sent (older app builds).
// Same rule as nameFromEmail() in frontend/src/lib/authShared.ts.
function nameFromEmail(email: string): string {
  const name = email.split("@")[0]
    .split(/[._\-+]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .slice(0, 40)
    .trim();
  return name || "Olo User";
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  let body: {
    name?: string; email?: string; phone?: string; password?: string; city?: string;
    photoBase64?: string; photoMimeType?: string;
  };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid request." });
  }

  const username = body.name?.trim().replace(/\s+/g, " ") ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const phone = body.phone?.replace(/[^\d+]/g, "") ?? "";
  const password = body.password ?? "";
  const city = body.city?.trim() ?? "";
  const photoBase64 = body.photoBase64 ?? "";
  const photoMimeType = body.photoMimeType?.toLowerCase() ?? "";

  if (username && (username.length < 2 || username.length > 40)) {
    return json(400, { error: "Username must be 2–40 characters." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "Enter a valid email address." });
  if (!/^\+91[6-9]\d{9}$/.test(phone)) return json(400, { error: "Enter a valid 10-digit mobile number." });
  if (password.length < 8 || password.length > 72) return json(400, { error: "Password must be 8–72 characters." });
  if (!city || city.length > 100) return json(400, { error: "Choose your area." });
  if (!EXTENSIONS[photoMimeType] || !photoBase64) {
    return json(400, { error: "Upload a JPG, PNG or WebP profile photo." });
  }

  let photo: Uint8Array;
  try {
    const binary = atob(photoBase64);
    if (binary.length > 2_000_000) return json(413, { error: "Profile photo must be smaller than 2 MB." });
    photo = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return json(400, { error: "The profile photo could not be read." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("create-account needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    return json(500, { error: "Signup is not configured on the server." });
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const name = username || nameFromEmail(email);
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    phone,
    password,
    email_confirm: true,
    phone_confirm: true,
    user_metadata: { name, city }, // read by the handle_new_user trigger
  });
  if (createError || !created.user) {
    const msg = `${createError?.code ?? ""} ${createError?.message ?? ""}`;
    if (/email_exists|email.*already/i.test(msg)) return json(409, { error: "This email is already registered. Please log in." });
    if (/phone_exists|phone.*already/i.test(msg)) return json(409, { error: "This mobile number is already registered. Please log in." });
    console.error("createUser failed", createError);
    return json(500, { error: "Could not create your account. Please try again." });
  }

  const id = created.user.id;
  const photoPath = `${id}/${Date.now()}-0.${EXTENSIONS[photoMimeType]}`;

  // Undo everything if the profile can't be completed.
  const rollback = async (reason: string, detail: unknown) => {
    console.error(reason, detail);
    await admin.storage.from("avatars").remove([photoPath]);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error("rollback: could not delete auth user", id, error);
    return json(500, { error: "Could not finish creating your account. Please try again." });
  };

  const { error: uploadError } = await admin.storage
    .from("avatars")
    .upload(photoPath, photo, { contentType: photoMimeType, upsert: false });
  if (uploadError) return rollback("avatar upload failed", uploadError);
  const photoUrl = admin.storage.from("avatars").getPublicUrl(photoPath).data.publicUrl;

  // handle_new_user normally creates both rows; upsert so this also works if
  // it didn't, and to set the photo + email it doesn't know about.
  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id, name, city, photo_url: photoUrl }, { onConflict: "id" });
  if (profileError) return rollback("profiles upsert failed", profileError);

  const { error: privateError } = await admin
    .from("profile_private")
    .upsert({ id, phone: phone.replace(/^\+/, ""), email }, { onConflict: "id" });
  if (privateError) return rollback("profile_private upsert failed", privateError);

  return json(201, { created: true });
});

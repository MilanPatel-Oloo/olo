// Deletes the caller's account: database rows (delete_user_data in
// supabase/delete-account.sql), uploaded photos, then the login itself.
// Required by Google Play — the user can only ever delete their own account.
//
// Deploy: supabase functions deploy delete-account --no-verify-jwt
// The caller's JWT is checked below with auth.getUser, which works with both
// legacy and new signing keys.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const BUCKETS = ["avatars", "listing-photos", "verification-docs"];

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

// Every upload lives under "<userId>/…" in each bucket.
async function removeUserFiles(admin: SupabaseClient, userId: string) {
  for (const bucket of BUCKETS) {
    for (;;) {
      const { data, error } = await admin.storage.from(bucket).list(userId, { limit: 100 });
      if (error) { console.error("list failed", bucket, error); break; }
      if (!data?.length) break;
      const { error: rmError } = await admin.storage.from(bucket).remove(data.map((f) => `${userId}/${f.name}`));
      if (rmError) { console.error("remove failed", bucket, rmError); break; }
      if (data.length < 100) break;
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("delete-account needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    return json(500, { error: "Account deletion is not configured on the server." });
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: "Please log in again." });

  // 1. Database rows, in one transaction.
  const { error: dataError } = await admin.rpc("delete_user_data", { p_user: user.id });
  if (dataError) {
    console.error("delete_user_data failed", user.id, dataError);
    return json(500, { error: "Could not delete your account. Please try again." });
  }

  // 2. Photos and ID documents. A leftover file doesn't block deletion.
  await removeUserFiles(admin, user.id);

  // 3. The login. Safe to retry: step 1 has nothing left to delete.
  const { error: authError } = await admin.auth.admin.deleteUser(user.id);
  if (authError) {
    console.error("deleteUser failed", user.id, authError);
    return json(500, { error: "Could not delete your account. Please try again." });
  }

  return json(200, { deleted: true });
});

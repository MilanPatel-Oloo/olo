// Sends a phone notification for each new row in public.notifications, through
// Expo's push service (which uses Firebase on Android and APNs on iOS).
// Called by a Supabase Database Webhook, never by the app.
//
// Deploy: supabase functions deploy send-push --no-verify-jwt
// Secret: supabase secrets set PUSH_WEBHOOK_SECRET=<random string>
// The webhook sends the same value in an x-webhook-secret header (DEPLOY.md).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
// Must match the channel created in the app (frontend/src/lib/push.ts).
const ANDROID_CHANNEL = "default";

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const webhookSecret = Deno.env.get("PUSH_WEBHOOK_SECRET");
  if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
    console.error("send-push needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and PUSH_WEBHOOK_SECRET.");
    return json(500, { error: "Push is not configured on the server." });
  }
  if (req.headers.get("x-webhook-secret") !== webhookSecret) return json(401, { error: "Unauthorized." });

  const payload = await req.json().catch(() => null);
  const row = payload?.record;
  if (payload?.type !== "INSERT" || payload?.table !== "notifications" || !row?.user_id) {
    return json(200, { skipped: true });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: rows, error } = await admin.from("push_tokens").select("token").eq("user_id", row.user_id);
  if (error) {
    console.error("could not load push tokens", row.user_id, error);
    return json(500, { error: "Could not load push tokens." });
  }
  if (!rows?.length) return json(200, { sent: 0 });

  const tokens = rows.map((r) => r.token as string);
  // Chat messages: one notification per chat on the phone. The grouping
  // trigger (supabase/chat-notification-grouping.sql) puts the sender's name,
  // message count and last messages in this row; `tag` makes Android replace
  // the chat's earlier notification instead of adding another one.
  const chatTag = row.type === "message" && row.related_id ? `chat-${row.related_id}` : undefined;
  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(tokens.map((to) => ({
      to,
      title: row.title,
      body: row.body || undefined,
      sound: "default",
      priority: "high",
      channelId: ANDROID_CHANNEL,
      ...(chatTag ? { tag: chatTag, collapseId: chatTag } : {}),
      data: { type: row.type, relatedId: row.related_id },
    }))),
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(result?.data)) {
    console.error("Expo push request failed", res.status, result);
    return json(502, { error: "Expo push request failed." });
  }

  // Tickets come back in the same order as the tokens. An uninstalled app
  // reports DeviceNotRegistered, so that token is dropped.
  const expired: string[] = [];
  result.data.forEach((ticket: { status: string; message?: string; details?: { error?: string } }, i: number) => {
    if (ticket.status === "ok") return;
    console.error("push rejected", ticket.details?.error, ticket.message);
    if (ticket.details?.error === "DeviceNotRegistered") expired.push(tokens[i]);
  });
  if (expired.length) {
    const { error: deleteError } = await admin.from("push_tokens").delete().in("token", expired);
    if (deleteError) console.error("could not remove expired push tokens", deleteError);
  }

  return json(200, { sent: tokens.length - expired.length });
});

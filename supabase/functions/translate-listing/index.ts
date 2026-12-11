// Machine-translates a listing's title + description into the other app
// languages (en / hi / gu) and stores them in listings.translations.
// Uses the free MyMemory API (no key needed).
//
//   { listingId }     — the app calls this right after a listing is posted
//                       (seller or admin only).
//   { backfill: true } — admin only: translates a batch of older listings
//                       that have no translations yet.
//
// Deploy: supabase functions deploy translate-listing --no-verify-jwt
// The caller's JWT is still required — it is checked below with
// auth.getUser, which works with both legacy and new signing keys.
// Optional secret MYMEMORY_EMAIL raises the free limit from about 5,000 to
// about 50,000 characters a day.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const LANGS = ["en", "hi", "gu"] as const;
type Lang = typeof LANGS[number];

const BACKFILL_BATCH = 10;
const MAX_QUERY_BYTES = 450; // MyMemory rejects queries over 500 bytes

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

class QuotaError extends Error {}

// The seller's language, from the script they typed in. Hindi written in
// Latin letters ("Hinglish") counts as English.
function detectLang(text: string): Lang {
  const gu = (text.match(/[઀-૿]/g) ?? []).length;
  const hi = (text.match(/[ऀ-ॿ]/g) ?? []).length;
  if (gu === 0 && hi === 0) return "en";
  return gu >= hi ? "gu" : "hi";
}

const bytes = (s: string) => new TextEncoder().encode(s).length;

// Splits one line into pieces under the API limit: by sentence, then by word,
// then (for a single huge word) by character.
function chunkLine(line: string): string[] {
  const pieces: string[] = [];
  let cur = "";
  const push = (part: string) => {
    const next = cur ? `${cur} ${part}` : part;
    if (bytes(next) <= MAX_QUERY_BYTES) { cur = next; return; }
    if (cur) pieces.push(cur);
    cur = "";
    if (bytes(part) <= MAX_QUERY_BYTES) { cur = part; return; }
    const words = part.split(/\s+/);
    if (words.length > 1) { words.forEach(push); return; }
    for (const ch of Array.from(part)) {
      if (bytes(cur + ch) > MAX_QUERY_BYTES) { pieces.push(cur); cur = ""; }
      cur += ch;
    }
  };
  line.split(/(?<=[.!?।])\s+/).filter(Boolean).forEach(push);
  if (cur) pieces.push(cur);
  return pieces;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" };
const decodeEntities = (s: string) => s.replace(/&(amp|quot|#39|lt|gt);/g, (m) => ENTITIES[m]);

async function callMyMemory(q: string, from: Lang, to: Lang): Promise<string> {
  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", q);
  url.searchParams.set("langpair", `${from}|${to}`);
  const email = Deno.env.get("MYMEMORY_EMAIL");
  if (email) url.searchParams.set("de", email);

  const res = await fetch(url);
  if (res.status === 429) throw new QuotaError("Daily free translation limit reached.");
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const body = await res.json();
  const text = body?.responseData?.translatedText;
  if (body?.quotaFinished || Number(body?.responseStatus) === 429) {
    throw new QuotaError("Daily free translation limit reached.");
  }
  if (Number(body?.responseStatus) !== 200 || typeof text !== "string" || /^(MYMEMORY WARNING|QUERY LENGTH LIMIT)/i.test(text)) {
    throw new Error(`MyMemory: ${body?.responseDetails ?? text}`);
  }
  return decodeEntities(text);
}

// Keeps line breaks; blank lines stay blank.
async function translateText(text: string, from: Lang, to: Lang): Promise<string> {
  const out: string[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) { out.push(line); continue; }
    const parts: string[] = [];
    for (const piece of chunkLine(line.trim())) parts.push(await callMyMemory(piece, from, to));
    out.push(parts.join(" "));
  }
  return out.join("\n");
}

type ListingText = { id: string; title: string; description: string | null };

async function translateListing(admin: SupabaseClient, l: ListingText) {
  const description = l.description ?? "";
  const source = detectLang(`${l.title} ${description}`);
  const translations: Partial<Record<Lang, { title: string; description: string }>> = {};
  for (const to of LANGS) {
    if (to === source) continue;
    translations[to] = {
      title: await translateText(l.title, source, to),
      description: description.trim() ? await translateText(description, source, to) : "",
    };
  }
  const { error } = await admin.from("listings").update({ translations }).eq("id", l.id);
  if (error) throw new Error(`Could not save translations: ${error.message}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("translate-listing needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    return json(500, { error: "Translation is not configured on the server." });
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Logged-in users only.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json(401, { error: "Please log in again." });
  const { data: adminRow } = await admin.from("admins").select("id").eq("id", user.id).maybeSingle();
  const isAdmin = !!adminRow;

  let body: { listingId?: string; backfill?: boolean };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid request." });
  }

  try {
    if (body.backfill) {
      if (!isAdmin) return json(403, { error: "Admins only." });
      const { data: rows, error } = await admin.from("listings").select("id, title, description")
        .eq("translations", "{}").neq("status", "removed")
        .order("created_at", { ascending: false }).limit(BACKFILL_BATCH);
      if (error) throw new Error(error.message);

      let translated = 0;
      for (const row of rows ?? []) {
        try {
          await translateListing(admin, row as ListingText);
          translated++;
        } catch (e) {
          if (e instanceof QuotaError) {
            if (translated === 0) return json(429, { error: "Daily free translation limit reached. Try again tomorrow." });
            break;
          }
          console.error("backfill: listing", row.id, e);
        }
      }
      const { count } = await admin.from("listings").select("id", { count: "exact", head: true })
        .eq("translations", "{}").neq("status", "removed");
      return json(200, { translated, remaining: count ?? 0 });
    }

    if (!body.listingId) return json(400, { error: "listingId is required." });
    const { data: listing, error } = await admin.from("listings")
      .select("id, seller_id, title, description").eq("id", body.listingId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!listing) return json(404, { error: "Listing not found." });
    if (listing.seller_id !== user.id && !isAdmin) return json(403, { error: "Not your listing." });

    await translateListing(admin, listing as ListingText);
    return json(200, { translated: 1, remaining: 0 });
  } catch (e) {
    if (e instanceof QuotaError) return json(429, { error: "Daily free translation limit reached. Try again tomorrow." });
    console.error("translate-listing failed", e);
    return json(500, { error: "Could not translate the listing." });
  }
});

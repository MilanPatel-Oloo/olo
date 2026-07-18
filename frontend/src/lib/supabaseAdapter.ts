// Real Supabase adapter.
// This file mirrors the shape of `api.ts` but talks to a live Supabase project.
// It is IMPORTED CONDITIONALLY only when isMockMode === false, so mock builds
// don't have to touch the network. Wiring switch lives in api.ts (not applied
// today because preview runs with placeholder keys — swap in real .env values
// then set USE_SUPABASE_ADAPTER=true in api.ts to activate).
//
// Tables (Postgres/Supabase — align with the RLS SQL in the integration playbook):
//   profiles, listings, categories, chats, chat_participants, messages,
//   reports, verifications, notifications, saved_listings, blocked_users,
//   admins, reviews, boosts.

import { supabase } from "./supabase";
import type {
  BlockedUser, Boost, Category, Chat, Listing, Message, Notification,
  Profile, Report, Review, SavedListing, Verification,
} from "./types";

/* ---------------- AUTH ---------------- */
export const authSb = {
  async sendOtp(phoneOrEmail: string, isEmail = false) {
    if (isEmail) {
      return await supabase.auth.signInWithOtp({ email: phoneOrEmail });
    }
    return await supabase.auth.signInWithOtp({ phone: phoneOrEmail });
  },
  async verifyOtp(phone: string, token: string) {
    return await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  },
  async signOut() { return await supabase.auth.signOut(); },
  async getUser() { return (await supabase.auth.getUser()).data.user; },
};

/* ---------------- LISTINGS ---------------- */
export const listingsSb = {
  async list(filters: {
    categoryId?: string; subcategoryId?: string; q?: string; city?: string;
    minPrice?: number; maxPrice?: number; condition?: string; status?: string;
    sellerId?: string; sort?: string; page?: number; pageSize?: number;
  } = {}) {
    let query = supabase.from("listings").select("*").eq("status", filters.status ?? "active");
    if (filters.sellerId) query = query.eq("seller_id", filters.sellerId);
    if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
    if (filters.subcategoryId) query = query.eq("subcategory_id", filters.subcategoryId);
    if (filters.city) query = query.ilike("city", `%${filters.city}%`);
    if (filters.minPrice != null) query = query.gte("price", filters.minPrice);
    if (filters.maxPrice != null) query = query.lte("price", filters.maxPrice);
    if (filters.condition) query = query.eq("condition", filters.condition);
    if (filters.q) query = query.or(`title.ilike.%${filters.q}%,description.ilike.%${filters.q}%`);

    if (filters.sort === "price_asc") query = query.order("price", { ascending: true });
    else if (filters.sort === "price_desc") query = query.order("price", { ascending: false });
    else query = query.order("created_at", { ascending: false });

    const page = filters.page ?? 0;
    const size = filters.pageSize ?? 20;
    query = query.range(page * size, page * size + size - 1);

    const { data, error } = await query;
    if (error) throw error;
    return data as unknown as Listing[];
  },
  async get(id: string) {
    const { data, error } = await supabase.from("listings").select("*").eq("id", id).single();
    if (error) throw error;
    return data as unknown as Listing;
  },
  async create(input: Partial<Listing>) {
    const { data, error } = await supabase.from("listings").insert(input).select().single();
    if (error) throw error;
    return data as unknown as Listing;
  },
  async update(id: string, patch: Partial<Listing>) {
    const { data, error } = await supabase.from("listings").update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data as unknown as Listing;
  },
  async incrementView(id: string) {
    // Prefer an RPC in production: supabase.rpc("increment_view", { listing_id: id })
    const { data, error } = await supabase.from("listings").select("view_count").eq("id", id).single();
    if (error) return;
    await supabase.from("listings").update({ view_count: (data.view_count ?? 0) + 1 }).eq("id", id);
  },
};

/* ---------------- PROFILES ---------------- */
export const profilesSb = {
  async get(id: string) {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
    if (error) throw error;
    return data as unknown as Profile;
  },
  async update(id: string, patch: Partial<Profile>) {
    const { data, error } = await supabase.from("profiles").update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data as unknown as Profile;
  },
};

/* ---------------- CHATS + MESSAGES + REALTIME ---------------- */
export const chatsSb = {
  async listForUser(userId: string) {
    const { data, error } = await supabase
      .from("chats").select("*")
      .contains("participants", [userId])
      .order("last_message_at", { ascending: false });
    if (error) throw error;
    return data as unknown as Chat[];
  },
  async getOrCreate(listingId: string, buyerId: string, sellerId: string) {
    const { data: existing } = await supabase.from("chats").select("*")
      .eq("listing_id", listingId)
      .contains("participants", [buyerId, sellerId])
      .maybeSingle();
    if (existing) return existing as unknown as Chat;

    const { data, error } = await supabase.from("chats").insert({
      listing_id: listingId,
      participants: [buyerId, sellerId],
      unread: { [buyerId]: 0, [sellerId]: 0 },
      last_message: "",
      last_message_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    return data as unknown as Chat;
  },
  async markRead(chatId: string, userId: string) {
    const { data: chat } = await supabase.from("chats").select("unread").eq("id", chatId).single();
    if (!chat) return;
    const unread = { ...(chat.unread ?? {}), [userId]: 0 };
    await supabase.from("chats").update({ unread }).eq("id", chatId);
  },
};

export const messagesSb = {
  async listForChat(chatId: string) {
    const { data, error } = await supabase.from("messages")
      .select("*").eq("chat_id", chatId).order("sent_at", { ascending: true });
    if (error) throw error;
    return data as unknown as Message[];
  },
  async send(chatId: string, senderId: string, text: string, imageUrl?: string) {
    const { data, error } = await supabase.from("messages").insert({
      chat_id: chatId, sender_id: senderId, text, image_url: imageUrl,
      sent_at: new Date().toISOString(), is_read: false,
    }).select().single();
    if (error) throw error;
    return data as unknown as Message;
  },
  subscribeToChat(chatId: string, cb: (m: Message) => void) {
    const channel = supabase.channel(`chat:${chatId}`)
      .on("postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chatId}` },
          (payload) => cb(payload.new as unknown as Message))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  },
};

/* ---------------- SAVED / BLOCKED ---------------- */
export const savedSb = {
  async list(userId: string) {
    const { data } = await supabase.from("saved_listings").select("*").eq("user_id", userId);
    return (data ?? []) as unknown as SavedListing[];
  },
  async toggle(userId: string, listingId: string) {
    const { data: existing } = await supabase.from("saved_listings")
      .select("*").eq("user_id", userId).eq("listing_id", listingId).maybeSingle();
    if (existing) {
      await supabase.from("saved_listings").delete()
        .eq("user_id", userId).eq("listing_id", listingId);
      return false;
    }
    await supabase.from("saved_listings").insert({
      user_id: userId, listing_id: listingId, saved_at: new Date().toISOString(),
    });
    return true;
  },
};

export const blockedSb = {
  async list(userId: string) {
    const { data } = await supabase.from("blocked_users").select("*").eq("blocker_id", userId);
    return (data ?? []) as unknown as BlockedUser[];
  },
  async block(blockerId: string, blockedId: string) {
    await supabase.from("blocked_users").insert({
      blocker_id: blockerId, blocked_id: blockedId, blocked_at: new Date().toISOString(),
    });
  },
  async unblock(blockerId: string, blockedId: string) {
    await supabase.from("blocked_users").delete()
      .eq("blocker_id", blockerId).eq("blocked_id", blockedId);
  },
};

/* ---------------- REPORTS / VERIFICATIONS / NOTIFICATIONS ---------------- */
export const reportsSb = {
  async create(input: Partial<Report>) {
    const { data, error } = await supabase.from("reports").insert({
      ...input, status: "pending", created_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    return data as unknown as Report;
  },
  async list(status?: string) {
    let q = supabase.from("reports").select("*").order("created_at", { ascending: false });
    if (status) q = q.eq("status", status);
    const { data } = await q;
    return (data ?? []) as unknown as Report[];
  },
};

export const verificationsSb = {
  async submit(userId: string, idPhotoUrl: string, selfieUrl: string) {
    const { data, error } = await supabase.from("verifications").insert({
      user_id: userId, id_photo_url: idPhotoUrl, selfie_url: selfieUrl,
      status: "pending", submitted_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    await supabase.from("profiles").update({ verification_status: "pending" }).eq("id", userId);
    return data as unknown as Verification;
  },
  async list(status?: string) {
    let q = supabase.from("verifications").select("*").order("submitted_at", { ascending: false });
    if (status) q = q.eq("status", status);
    const { data } = await q;
    return (data ?? []) as unknown as Verification[];
  },
};

export const notificationsSb = {
  async list(userId: string) {
    const { data } = await supabase.from("notifications")
      .select("*").eq("user_id", userId).order("created_at", { ascending: false });
    return (data ?? []) as unknown as Notification[];
  },
};

/* ---------------- STORAGE (photo upload) ---------------- */
export async function uploadListingPhoto(userId: string, base64: string): Promise<string> {
  // Convert base64 → ArrayBuffer, upload to bucket "listing-photos".
  const { decode } = await import("base64-arraybuffer");
  const fileName = `${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from("listing-photos").upload(fileName, decode(base64), {
    contentType: "image/jpeg", upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("listing-photos").getPublicUrl(fileName);
  return data.publicUrl;
}

/* ---------------- REVIEWS + BOOSTS ---------------- */
export const reviewsSb = {
  async listForSeller(sellerId: string) {
    const { data } = await supabase.from("reviews")
      .select("*").eq("seller_id", sellerId).order("created_at", { ascending: false });
    return (data ?? []) as unknown as Review[];
  },
  async create(input: Partial<Review>) {
    const { data, error } = await supabase.from("reviews").insert({
      ...input, created_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    return data as unknown as Review;
  },
};

export const boostsSb = {
  async purchase(listingId: string, userId: string, plan: string, days: number, amountUsd: number) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + days * 86400000);
    const { data, error } = await supabase.from("boosts").insert({
      listing_id: listingId, user_id: userId, plan, amount_usd: amountUsd,
      status: "active", started_at: now.toISOString(), expires_at: expiresAt.toISOString(),
    }).select().single();
    if (error) throw error;
    await supabase.from("listings").update({ is_featured: true }).eq("id", listingId);
    return data as unknown as Boost;
  },
};

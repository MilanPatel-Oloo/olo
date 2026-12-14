// Supabase implementation of the api.ts surface (re-exported from api.ts).
// Schema reference: supabase/live-schema.csv. Server-side rules live in RLS,
// triggers (ratings, counters, notifications, chat last_message) and the
// admin_* RPCs, so this file stays a thin mapper.

import { decode } from "base64-arraybuffer";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type {
  Admin, BlockedUser, Boost, Category, Chat, Listing, Message, Notification, Profile,
  PromoBanner, Report, Review, SavedListing, TraderReport, Verification,
} from "./types";
import { makeSlug, matchesFieldFilters, validateCategory, applyCategoryRules } from "./categoryFields";
import {
  ALREADY_REPORTED_MESSAGE, normalizeGst, parseTraderQuery, type NewTraderReport,
} from "./traderReports";
import type { ListingFilters } from "./api";
import { TOP_SELLER_MIN_REVIEWS } from "./constants";
import { invalidateQueries } from "./cache";
import {
  BANNED_LOGIN_MESSAGE, INVALID_LOGIN_MESSAGE, normalizePhone, type SignUpPayload, type SignupAvailability,
} from "./authShared";

// ---------- helpers ----------
// Query-cache key prefixes (see cachedQuery in cache.ts). Writes below drop the
// matching cached reads so this device sees its own change straight away.
export const QK = { listings: "listings:", banners: "banners:", categories: "categories:", sellers: "sellers:" } as const;

function fail(error: { message: string } | null | undefined, context: string): never | void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

// RLS refused an insert (Postgres 42501). For ads that means is_active_user()
// was false: the account is banned or suspended.
function failRestricted(error: { message: string; code?: string } | null, context: string, restrictedMessage: string) {
  if (error?.code === "42501") throw new Error(restrictedMessage);
  fail(error, context);
}

async function sessionUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

async function requireUserId(): Promise<string> {
  const id = await sessionUserId();
  if (!id) throw new Error("Please log in again.");
  return id;
}

// Data URIs from the image picker are uploaded; http(s) URLs pass through.
async function uploadImage(bucket: string, path: string, uri: string): Promise<string> {
  const m = uri.match(/^data:(image\/[a-z+]+);base64,(.*)$/i);
  if (!m) return uri;
  const { error } = await supabase.storage.from(bucket).upload(path, decode(m[2]), {
    contentType: m[1], upsert: false,
  });
  fail(error, "Photo upload failed");
  return path;
}

// blob:/file:/content: URIs only exist on the device that picked the photo,
// so they must be uploaded too — read them into a data URI first.
async function toDataUri(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that photo. Please choose another."));
    reader.readAsDataURL(blob);
  });
}

async function uploadPublicImage(bucket: string, folder: string, uri: string, index = 0): Promise<string> {
  if (/^https?:/i.test(uri)) return uri;
  if (!uri.startsWith("data:")) uri = await toDataUri(uri);
  const path = `${folder}/${Date.now()}-${index}.jpg`;
  await uploadImage(bucket, path, uri);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// ---------- row mappers (snake_case → app types) ----------
const toProfile = (r: any, priv?: any): Profile => ({
  id: r.id,
  name: r.name,
  phone: priv?.phone ?? "",
  email: priv?.email ?? undefined,
  city: r.city ?? "",
  photoUrl: r.photo_url ?? undefined,
  isVerified: !!r.is_verified,
  verificationStatus: r.verification_status,
  rating: Number(r.rating ?? 0),
  ratingCount: r.rating_count ?? 0,
  createdAt: r.created_at,
  isBanned: !!r.is_banned,
  isSuspendedUntil: r.is_suspended_until ?? null,
  isFlagged: !!r.is_flagged,
});

const toCategory = (r: any): Category => applyCategoryRules({
  id: r.id,
  slug: r.slug,
  name: r.name,
  nameI18n: r.name_i18n ?? {},
  icon: r.icon ?? "grid",
  color: r.color ?? "#EEF1F7",
  order: r.order ?? 0,
  isActive: r.is_active,
  subcategories: r.subcategories ?? [],
  filterFields: r.filter_fields ?? [],
});

const toListing = (r: any): Listing => ({
  id: r.id,
  sellerId: r.seller_id,
  categoryId: r.category_id,
  subcategoryId: r.subcategory_id ?? undefined,
  title: r.title,
  description: r.description ?? "",
  translations: r.translations ?? {},
  price: Number(r.price ?? 0),
  currency: r.currency ?? "INR",
  condition: r.condition,
  photos: r.photos ?? [],
  city: r.city ?? "",
  lat: r.lat ?? undefined,
  lng: r.lng ?? undefined,
  status: r.status,
  viewCount: r.view_count ?? 0,
  favoriteCount: r.favorite_count ?? 0,
  chatCount: r.chat_count ?? 0,
  customFields: r.custom_fields ?? {},
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  // Boosted (is_featured) or admin-featured both show in the featured row.
  isFeatured: !!(r.is_featured || r.is_admin_featured),
  featuredOrder: r.featured_order ?? undefined,
});

const toChat = (r: any): Chat => ({
  id: r.id,
  listingId: r.listing_id,
  participants: r.participants,
  lastMessage: r.last_message ?? "",
  lastMessageAt: r.last_message_at,
  unread: r.unread ?? {},
});

const toMessage = (r: any): Message => ({
  id: r.id,
  chatId: r.chat_id,
  senderId: r.sender_id,
  text: r.text ?? "",
  imageUrl: r.image_url ?? undefined,
  sentAt: r.sent_at,
  isRead: !!r.is_read,
});

const toReport = (r: any): Report => ({
  id: r.id,
  reportedBy: r.reported_by,
  targetType: r.target_type,
  targetId: r.target_id,
  reason: r.reason,
  note: r.note ?? undefined,
  status: r.status,
  createdAt: r.created_at,
});

const toVerification = (r: any): Verification => ({
  id: r.id,
  userId: r.user_id,
  idPhotoUrl: r.id_photo_url,
  selfieUrl: r.selfie_url,
  status: r.status,
  submittedAt: r.submitted_at,
  reviewedBy: r.reviewed_by ?? undefined,
  reviewedAt: r.reviewed_at ?? undefined,
});

const toNotification = (r: any): Notification => ({
  id: r.id,
  userId: r.user_id,
  type: r.type,
  title: r.title,
  body: r.body ?? "",
  relatedId: r.related_id ?? undefined,
  isRead: !!r.is_read,
  createdAt: r.created_at,
  messageCount: r.message_count ?? undefined,
  imageUrl: r.image_url ?? undefined,
});

const toReview = (r: any): Review => ({
  id: r.id,
  sellerId: r.seller_id,
  buyerId: r.buyer_id,
  listingId: r.listing_id ?? undefined,
  rating: r.rating,
  comment: r.comment ?? "",
  createdAt: r.created_at,
  gstNumber: r.gst_number ?? undefined,
  paymentRating: r.payment_rating ?? undefined,
  behaviorRating: r.behavior_rating ?? undefined,
});

const toBanner = (r: any): PromoBanner => ({
  id: r.id,
  imageUrl: r.image_url,
  title: r.title ?? undefined,
  titleI18n: r.title_i18n ?? {},
  linkType: r.link_type,
  linkTarget: r.link_target ?? undefined,
  order: r.order ?? 0,
  isActive: !!r.is_active,
  createdAt: r.created_at,
  createdBy: r.created_by,
});

const toBoost = (r: any): Boost => ({
  id: r.id,
  listingId: r.listing_id,
  userId: r.user_id,
  plan: r.plan,
  amountUsd: Number(r.amount_inr ?? 0), // stored in INR server-side
  status: r.status,
  startedAt: r.started_at,
  expiresAt: r.expires_at,
  createdAt: r.created_at,
});

// Edge-function errors carry the server's JSON body ({ error }) in `context`.
async function functionErrorMessage(error: any, fallback: string): Promise<string> {
  try {
    const body = await error?.context?.json();
    if (typeof body?.error === "string") return body.error;
  } catch {}
  return fallback;
}

// ---------- AUTH (email/mobile + password via Supabase Auth) ----------
export const authLive = {
  async currentUserId(): Promise<string | null> {
    return sessionUserId();
  },

  // Checks the saved session with the auth server, not just local storage.
  // A rejected JWT (expired/revoked refresh token, deleted user) is dropped so
  // the app shows the login screen; network errors keep it, so offline users
  // stay signed in.
  async currentUser(): Promise<Profile | null> {
    const id = await sessionUserId();
    if (!id) return null;
    const { error } = await supabase.auth.getUser();
    if (error && !isAuthRetryableFetchError(error)) {
      await supabase.auth.signOut({ scope: "local" });
      return null;
    }
    return profilesLive.get(id);
  },

  // Called whenever the session ends: logout, a refresh token that can no
  // longer be used, or a 401 from the API (see supabase.ts).
  onSignedOut(callback: () => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") callback();
    });
    return () => data.subscription.unsubscribe();
  },

  // A session started — possibly for a different account, e.g. the admin
  // console signing in on the same device (it shares this one session).
  onSignedIn(callback: (userId: string) => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) callback(session.user.id);
    });
    return () => data.subscription.unsubscribe();
  },

  async signOut() {
    await supabase.auth.signOut();
  },

  // Permanently deletes the account and everything in it on the server
  // (delete-account edge function), then drops the local session.
  async deleteAccount() {
    const { error } = await supabase.functions.invoke("delete-account", { body: {} });
    if (error) throw new Error(await functionErrorMessage(error, "Could not delete your account. Please try again."));
    await supabase.auth.signOut({ scope: "local" });
  },

  // Signup step 1: report duplicates before the user fills in step 2.
  async checkSignupAvailability(email: string, phone: string): Promise<SignupAvailability> {
    const { data, error } = await supabase
      .rpc("check_signup_availability", { p_email: email.trim().toLowerCase(), p_phone: normalizePhone(phone) })
      .single<{ email_taken: boolean; phone_taken: boolean }>();
    if (error || !data) throw new Error("Could not check your email and mobile number. Please try again.");
    return { emailTaken: data.email_taken, phoneTaken: data.phone_taken };
  },

  // The create-account edge function makes the auth user (email + phone +
  // password), uploads the avatar and fills in profiles/profile_private with
  // the service role, so nothing is left half-created if a step fails.
  async signUp(payload: SignUpPayload): Promise<Profile> {
    const photo = payload.photoUrl.match(/^data:(image\/[a-z+]+);base64,(.*)$/i);
    if (!photo) throw new Error("Choose a profile photo.");
    const email = payload.email.trim().toLowerCase();

    const { error } = await supabase.functions.invoke("create-account", {
      body: {
        name: payload.name.trim(),
        email,
        phone: normalizePhone(payload.phone),
        password: payload.password,
        city: payload.city,
        photoBase64: photo[2],
        photoMimeType: photo[1],
      },
    });
    if (error) throw new Error(await functionErrorMessage(error, "Could not create your account. Please try again."));

    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password: payload.password });
    if (signInError || !data.user) throw new Error("Your account was created. Please log in.");
    const profile = await profilesLive.get(data.user.id);
    if (!profile) throw new Error("Logged in, but no profile row exists — check the handle_new_user trigger.");
    return profile;
  },

  // `identifier` is an email address or a mobile number.
  async signIn(identifier: string, password: string): Promise<Profile> {
    const value = identifier.trim();
    const { data, error } = await supabase.auth.signInWithPassword(
      value.includes("@")
        ? { email: value.toLowerCase(), password }
        : { phone: normalizePhone(value), password },
    );
    if (error || !data.user) {
      if (!error || error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message)) {
        throw new Error(INVALID_LOGIN_MESSAGE);
      }
      // auth.users.banned_until is set (supabase/ban-enforcement.sql).
      if (error.code === "user_banned" || /banned/i.test(error.message)) throw new Error(BANNED_LOGIN_MESSAGE);
      throw new Error(`Could not log in: ${error.message}`);
    }
    const profile = await profilesLive.get(data.user.id);
    if (!profile) throw new Error("Logged in, but no profile row exists — check the handle_new_user trigger.");
    return profile;
  },
};

// ---------- CATEGORIES ----------
export const categoriesLive = {
  async list(opts: { includeHidden?: boolean } = {}): Promise<Category[]> {
    let q = supabase.from("categories").select("*").order("order");
    if (!opts.includeHidden) q = q.eq("is_active", true);
    const { data, error } = await q;
    fail(error, "Could not load categories");
    return (data ?? []).map(toCategory);
  },
  async get(id: string): Promise<Category | null> {
    const { data, error } = await supabase.from("categories").select("*").eq("id", id).maybeSingle();
    fail(error, "Could not load category");
    return data ? toCategory(data) : null;
  },
};

// ---------- LISTINGS ----------
const LISTING_WRITABLE: Record<string, string> = {
  categoryId: "category_id", subcategoryId: "subcategory_id", title: "title", description: "description",
  price: "price", currency: "currency", condition: "condition", photos: "photos", city: "city",
  lat: "lat", lng: "lng", status: "status", customFields: "custom_fields",
};

function listingPatchToRow(patch: Partial<Listing>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (LISTING_WRITABLE[k] && v !== undefined) row[LISTING_WRITABLE[k]] = v;
  }
  if ("subcategoryId" in row && !row.subcategory_id) row.subcategory_id = null;
  return row;
}

async function uploadListingPhotos(userId: string, photos: string[]): Promise<string[]> {
  return Promise.all(photos.map((p, i) => uploadPublicImage("listing-photos", userId, p, i)));
}

export const listingsLive = {
  async list(filters: ListingFilters = {}): Promise<Listing[]> {
    let q = supabase.from("listings").select("*");
    if (!filters.status && !filters.sellerId) q = q.eq("status", "active");
    else if (filters.status) q = q.eq("status", filters.status);
    if (filters.sellerId) q = q.eq("seller_id", filters.sellerId);
    if (filters.categoryId) q = q.eq("category_id", filters.categoryId);
    if (filters.subcategoryId) q = q.eq("subcategory_id", filters.subcategoryId);
    if (filters.city) q = q.ilike("city", `%${filters.city}%`);
    if (filters.minPrice != null) q = q.gte("price", filters.minPrice);
    if (filters.maxPrice != null) q = q.lte("price", filters.maxPrice);
    if (filters.condition) q = q.eq("condition", filters.condition);
    if (filters.q) {
      // PostgREST or() uses , ( ) as syntax — strip them from user input.
      const s = filters.q.replace(/[,()%*]/g, " ").trim();
      if (s) q = q.or(`title.ilike.%${s}%,description.ilike.%${s}%`);
    }
    switch (filters.sort) {
      case "price_asc": q = q.order("price", { ascending: true }); break;
      case "price_desc": q = q.order("price", { ascending: false }); break;
      case "popular":
        q = q.order("view_count", { ascending: false }).order("favorite_count", { ascending: false });
        break;
      default: q = q.order("created_at", { ascending: false });
    }
    // With field filters the limit is applied after client-side filtering.
    if (filters.limit && !filters.fields) q = q.limit(filters.limit);
    const { data, error } = await q;
    fail(error, "Could not load listings");
    let out = (data ?? []).map(toListing);
    // Spec-field filters run client-side for now (custom_fields is jsonb and
    // number ranges need casts); move to an RPC when listing volume grows.
    if (filters.fields) out = out.filter((l) => matchesFieldFilters(l, filters.fields!));
    return filters.limit ? out.slice(0, filters.limit) : out;
  },

  // One page of active listings, newest first, plus the total for page numbers.
  // `page` starts at 1. id breaks created_at ties so pages never overlap.
  async page(page: number, pageSize: number): Promise<{ rows: Listing[]; total: number }> {
    const from = (Math.max(1, page) - 1) * pageSize;
    const { data, error, count } = await supabase.from("listings")
      .select("*", { count: "exact" })
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1);
    fail(error, "Could not load listings");
    return { rows: (data ?? []).map(toListing), total: count ?? 0 };
  },

  // Home "Featured" row: boosted or admin-featured, admin rank first
  // (lower featured_order first), then unranked ones newest first.
  async featured(limit: number): Promise<Listing[]> {
    const { data, error } = await supabase.from("listings").select("*")
      .eq("status", "active")
      .or("is_featured.eq.true,is_admin_featured.eq.true")
      .order("featured_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);
    fail(error, "Could not load featured listings");
    return (data ?? []).map(toListing);
  },

  async get(id: string): Promise<Listing | null> {
    const { data, error } = await supabase.from("listings").select("*").eq("id", id).maybeSingle();
    fail(error, "Could not load listing");
    return data ? toListing(data) : null;
  },

  async getMany(ids: string[]): Promise<Listing[]> {
    if (ids.length === 0) return [];
    const { data, error } = await supabase.from("listings").select("*").in("id", ids);
    fail(error, "Could not load listings");
    return (data ?? []).map(toListing);
  },

  async incrementView(id: string) {
    const { error } = await supabase.rpc("increment_view", { p_listing: id });
    if (error) console.warn("[listings] increment_view failed", error.message);
  },

  // Seller's mobile number for the "Call" button — profile_private is
  // owner-only, so this goes through get_listing_phone (supabase/seller-phone.sql).
  async sellerPhone(listingId: string): Promise<string | null> {
    const { data, error } = await supabase.rpc("get_listing_phone", { p_listing: listingId });
    fail(error, "Could not get the seller's number");
    return (data as string | null) || null;
  },

  async create(input: Omit<Listing, "id" | "viewCount" | "favoriteCount" | "chatCount" | "createdAt" | "expiresAt">): Promise<Listing> {
    const userId = await requireUserId();
    const photos = await uploadListingPhotos(userId, input.photos ?? []);
    const row = { ...listingPatchToRow({ ...input, photos }), seller_id: userId };
    const { data, error } = await supabase.from("listings").insert(row).select().single();
    failRestricted(error, "Could not publish ad", "Your account is banned or suspended, so you can't post ads.");
    invalidateQueries(QK.listings);
    // Translate title/description in the background. Until it finishes (or
    // if it fails) everyone sees the seller's original text.
    supabase.functions.invoke("translate-listing", { body: { listingId: data.id } })
      .then(({ error: trError }) => { if (trError) console.warn("[listings] translation failed", trError.message); });
    return toListing(data);
  },

  async update(id: string, patch: Partial<Listing>) {
    const userId = await requireUserId();
    const next = { ...patch };
    if (next.photos) next.photos = await uploadListingPhotos(userId, next.photos);
    const { data, error } = await supabase.from("listings").update(listingPatchToRow(next)).eq("id", id).select().maybeSingle();
    fail(error, "Could not update ad");
    invalidateQueries(QK.listings);
    return data ? toListing(data) : null;
  },

  async remove(id: string) {
    return this.update(id, { status: "removed" });
  },

  async setFeatured(id: string, featured: boolean, order?: number) {
    const { error } = await supabase.rpc("admin_set_listing_featured", {
      p_listing: id, p_featured: featured, p_order: featured ? (order ?? null) : null,
    });
    fail(error, "Could not update featured listing");
    invalidateQueries(QK.listings);
    return this.get(id);
  },
};

// ---------- PROFILES ----------
export const profilesLive = {
  // Public profile fields only (no phone/email) — enough for seller cards.
  async listTop(limit = 10): Promise<Profile[]> {
    const { data, error } = await supabase.from("profiles").select("*")
      .eq("is_verified", true).eq("is_flagged", false).eq("is_banned", false)
      .gte("rating_count", TOP_SELLER_MIN_REVIEWS)
      .order("rating", { ascending: false }).order("rating_count", { ascending: false })
      .limit(limit);
    fail(error, "Could not load top sellers");
    return (data ?? []).map((r: any) => toProfile(r));
  },

  async get(id: string): Promise<Profile | null> {
    // Phone/email are private: readable only by the owner and admins (RLS).
    const [{ data, error }, { data: priv }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
      supabase.from("profile_private").select("*").eq("id", id).maybeSingle(),
    ]);
    fail(error, "Could not load profile");
    return data ? toProfile(data, priv) : null;
  },

  // Public fields only, for lists like the chat inbox.
  async getMany(ids: string[]): Promise<Profile[]> {
    if (ids.length === 0) return [];
    const { data, error } = await supabase.from("profiles").select("*").in("id", ids);
    fail(error, "Could not load profiles");
    return (data ?? []).map((r: any) => toProfile(r));
  },

  async update(id: string, patch: Partial<Profile>) {
    const pub: Record<string, unknown> = {};
    if (patch.name !== undefined) pub.name = patch.name;
    if (patch.city !== undefined) pub.city = patch.city;
    if (patch.photoUrl !== undefined) {
      pub.photo_url = patch.photoUrl ? await uploadPublicImage("avatars", id, patch.photoUrl) : null;
    }
    if (Object.keys(pub).length) {
      // RLS turns a blocked update into "0 rows" with no error — report it.
      const { data, error } = await supabase.from("profiles").update(pub).eq("id", id).select("id");
      fail(error, "Could not save profile");
      if (!data?.length) throw new Error("Could not save your profile. Please log out and log in again.");
    }
    const priv: Record<string, unknown> = {};
    if (patch.email !== undefined) priv.email = patch.email || null;
    if (patch.phone !== undefined) priv.phone = patch.phone || null;
    if (Object.keys(priv).length) {
      const { error } = await supabase.from("profile_private").update(priv).eq("id", id);
      fail(error, "Could not save contact details");
    }
    return this.get(id);
  },
};

// ---------- CHATS ----------
export const chatsLive = {
  async listForUser(userId: string): Promise<Chat[]> {
    const { data, error } = await supabase.from("chats").select("*")
      .contains("participants", [userId]).order("last_message_at", { ascending: false });
    fail(error, "Could not load chats");
    return (data ?? []).map(toChat);
  },

  async getOrCreate(listingId: string, buyerId: string, sellerId: string): Promise<Chat> {
    const { data: existing, error: findErr } = await supabase.from("chats").select("*")
      .eq("listing_id", listingId).contains("participants", [buyerId, sellerId]).maybeSingle();
    fail(findErr, "Could not open chat");
    if (existing) return toChat(existing);
    // RLS expects participants = [me (buyer), listing seller].
    const { data, error } = await supabase.from("chats")
      .insert({ listing_id: listingId, participants: [buyerId, sellerId] }).select().single();
    fail(error, "Could not start chat");
    return toChat(data);
  },

  async get(chatId: string): Promise<Chat | null> {
    const { data, error } = await supabase.from("chats").select("*").eq("id", chatId).maybeSingle();
    fail(error, "Could not load chat");
    return data ? toChat(data) : null;
  },

  async markRead(chatId: string, _userId: string) {
    const { error } = await supabase.rpc("mark_chat_read", { p_chat: chatId });
    if (error) console.warn("[chats] mark_chat_read failed", error.message);
  },
};

// ---------- MESSAGES ----------
export const messagesLive = {
  async listForChat(chatId: string): Promise<Message[]> {
    const { data, error } = await supabase.from("messages").select("*")
      .eq("chat_id", chatId).order("sent_at", { ascending: true });
    fail(error, "Could not load messages");
    return (data ?? []).map(toMessage);
  },

  // Chat last_message / unread / notification are updated by the
  // on_message_insert trigger.
  async send(chatId: string, senderId: string, text: string, imageUrl?: string): Promise<Message> {
    const { data, error } = await supabase.from("messages")
      .insert({ chat_id: chatId, sender_id: senderId, text, image_url: imageUrl ?? null }).select().single();
    failRestricted(error, "Message not sent", "Message not sent: your account is suspended, or you can't message this user.");
    return toMessage(data);
  },

  subscribeToChat(chatId: string, cb: (m: Message) => void) {
    const seen = new Set<string>();
    const channel = supabase
      .channel(`chat-${chatId}-${Date.now()}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chatId}` },
        (payload) => {
          const m = toMessage(payload.new);
          if (seen.has(m.id)) return;
          seen.add(m.id);
          cb(m);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  },
};

// ---------- SAVED ----------
// favorite_count is maintained by the on_saved_change trigger.
export const savedLive = {
  async list(userId: string): Promise<SavedListing[]> {
    const { data, error } = await supabase.from("saved_listings").select("*").eq("user_id", userId);
    fail(error, "Could not load saved ads");
    return (data ?? []).map((r: any) => ({ userId: r.user_id, listingId: r.listing_id, savedAt: r.saved_at }));
  },
  async isSaved(userId: string, listingId: string) {
    const { data } = await supabase.from("saved_listings").select("listing_id")
      .eq("user_id", userId).eq("listing_id", listingId).maybeSingle();
    return !!data;
  },
  async toggle(userId: string, listingId: string) {
    if (await this.isSaved(userId, listingId)) {
      const { error } = await supabase.from("saved_listings").delete().eq("user_id", userId).eq("listing_id", listingId);
      fail(error, "Could not unsave");
      return false;
    }
    const { error } = await supabase.from("saved_listings").insert({ user_id: userId, listing_id: listingId });
    fail(error, "Could not save");
    return true;
  },
};

// ---------- BLOCKED ----------
export const blockedLive = {
  async list(userId: string): Promise<BlockedUser[]> {
    const { data, error } = await supabase.from("blocked_users").select("*").eq("blocker_id", userId);
    fail(error, "Could not load blocked users");
    return (data ?? []).map((r: any) => ({ blockerId: r.blocker_id, blockedId: r.blocked_id, blockedAt: r.blocked_at }));
  },
  async block(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) return;
    const { error } = await supabase.from("blocked_users").insert({ blocker_id: blockerId, blocked_id: blockedId });
    if (error && error.code !== "23505") fail(error, "Could not block user"); // 23505 = already blocked
  },
  async unblock(blockerId: string, blockedId: string) {
    const { error } = await supabase.from("blocked_users").delete().eq("blocker_id", blockerId).eq("blocked_id", blockedId);
    fail(error, "Could not unblock user");
  },
};

// ---------- REPORTS ----------
export const reportsLive = {
  async create(input: Omit<Report, "id" | "status" | "createdAt">): Promise<Report> {
    const { data, error } = await supabase.from("reports").insert({
      reported_by: input.reportedBy, target_type: input.targetType, target_id: input.targetId,
      reason: input.reason, note: input.note ?? null,
    }).select().single();
    fail(error, "Could not send report");
    return toReport(data);
  },
  async list(status?: Report["status"], targetType?: Report["targetType"]): Promise<Report[]> {
    let q = supabase.from("reports").select("*").order("created_at", { ascending: false });
    if (status) q = q.eq("status", status);
    if (targetType) q = q.eq("target_type", targetType);
    const { data, error } = await q;
    fail(error, "Could not load reports");
    return (data ?? []).map(toReport);
  },
  async setStatus(id: string, status: Report["status"], _adminId: string) {
    const { error } = await supabase.rpc("admin_set_report_status", { p_report: id, p_status: status });
    fail(error, "Could not update report");
  },
};

// ---------- VERIFICATIONS (private bucket, signed URLs for admins) ----------
async function signed(path: string): Promise<string> {
  if (!path || path.startsWith("http") || path.startsWith("data:")) return path;
  const { data } = await supabase.storage.from("verification-docs").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? "";
}

export const verificationsLive = {
  async submit(userId: string, idPhotoUrl: string, selfieUrl: string) {
    const ts = Date.now();
    const idPath = await uploadImage("verification-docs", `${userId}/id-${ts}.jpg`, idPhotoUrl);
    const selfiePath = await uploadImage("verification-docs", `${userId}/selfie-${ts}.jpg`, selfieUrl);
    const { data, error } = await supabase.from("verifications")
      .insert({ user_id: userId, id_photo_url: idPath, selfie_url: selfiePath }).select().single();
    fail(error, "Could not submit verification");
    return toVerification(data);
  },
  async myLatest(userId: string) {
    const { data, error } = await supabase.from("verifications").select("*")
      .eq("user_id", userId).order("submitted_at", { ascending: false }).limit(1).maybeSingle();
    fail(error, "Could not load verification");
    return data ? toVerification(data) : null;
  },
  async list(status?: Verification["status"]): Promise<Verification[]> {
    let q = supabase.from("verifications").select("*").order("submitted_at", { ascending: false });
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    fail(error, "Could not load verifications");
    return Promise.all((data ?? []).map(async (r: any) => {
      const v = toVerification(r);
      return { ...v, idPhotoUrl: await signed(v.idPhotoUrl), selfieUrl: await signed(v.selfieUrl) };
    }));
  },
  async setStatus(id: string, status: "approved" | "rejected", _adminId: string) {
    const { error } = await supabase.rpc("admin_review_verification", {
      p_verification: id, p_approve: status === "approved",
    });
    fail(error, "Could not update verification");
  },
};

// ---------- BANNERS ----------
const BANNER_WRITABLE: Record<string, string> = {
  imageUrl: "image_url", title: "title", titleI18n: "title_i18n", linkType: "link_type", linkTarget: "link_target",
  order: "order", isActive: "is_active",
};

function bannerPatchToRow(patch: Partial<PromoBanner>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) if (BANNER_WRITABLE[k] && v !== undefined) row[BANNER_WRITABLE[k]] = v;
  return row;
}

export const bannersLive = {
  async list(): Promise<PromoBanner[]> {
    const { data, error } = await supabase.from("banners").select("*").eq("is_active", true).order("order");
    fail(error, "Could not load banners");
    return (data ?? []).map(toBanner);
  },
  async listAll(): Promise<PromoBanner[]> {
    const { data, error } = await supabase.from("banners").select("*").order("order");
    fail(error, "Could not load banners");
    return (data ?? []).map(toBanner);
  },
  // created_by is always the signed-in admin, never taken from the caller.
  async create(input: Omit<PromoBanner, "id" | "createdAt" | "createdBy">): Promise<PromoBanner> {
    const createdBy = await requireUserId();
    // A photo picked in the admin panel arrives as a data URI → upload it to
    // the public "banners" bucket; a pasted https:// URL is stored as-is.
    const imageUrl = await uploadPublicImage("banners", "promo", input.imageUrl);
    const { data, error } = await supabase.from("banners")
      .insert({ ...bannerPatchToRow({ ...input, imageUrl }), created_by: createdBy }).select().single();
    fail(error, "Could not create banner");
    invalidateQueries(QK.banners);
    return toBanner(data);
  },
  async update(id: string, patch: Partial<PromoBanner>) {
    if (patch.imageUrl) patch = { ...patch, imageUrl: await uploadPublicImage("banners", "promo", patch.imageUrl) };
    const { data, error } = await supabase.from("banners").update(bannerPatchToRow(patch)).eq("id", id).select().maybeSingle();
    fail(error, "Could not update banner");
    invalidateQueries(QK.banners);
    return data ? toBanner(data) : null;
  },
  async toggleActive(id: string) {
    const { data: cur } = await supabase.from("banners").select("is_active").eq("id", id).maybeSingle();
    if (!cur) return null;
    return this.update(id, { isActive: !cur.is_active });
  },
  async remove(id: string) {
    const { error, count } = await supabase.from("banners").delete({ count: "exact" }).eq("id", id);
    fail(error, "Could not delete banner");
    invalidateQueries(QK.banners);
    return count ?? 0;
  },
};

// ---------- ADMIN (Supabase Auth email/password + admins table + admin_* RPCs) ----------
const toAdmin = (r: any): Admin => ({
  id: r.id, name: r.name ?? "Admin", email: r.email ?? "",
  role: r.role === "superadmin" ? "superadmin" : "moderator", createdAt: r.created_at,
});

export const adminLive = {
  async currentAdminId(): Promise<string | null> {
    return (await this.current())?.id ?? null;
  },
  async current(): Promise<Admin | null> {
    const id = await sessionUserId();
    if (!id) return null;
    const { data } = await supabase.from("admins").select("*").eq("id", id).maybeSingle();
    return data ? toAdmin(data) : null;
  },
  async login(email: string, password: string): Promise<Admin> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error("Invalid admin credentials.");
    const admin = await this.current();
    if (!admin) {
      await supabase.auth.signOut();
      throw new Error("This account is not an admin.");
    }
    return admin;
  },
  async logout() {
    await supabase.auth.signOut();
  },
  // Translates a batch of older listings that have no translations yet.
  async translateMissingListings(): Promise<{ translated: number; remaining: number }> {
    const { data, error } = await supabase.functions.invoke("translate-listing", { body: { backfill: true } });
    if (error) throw new Error(await functionErrorMessage(error, "Could not translate listings."));
    return { translated: Number(data?.translated ?? 0), remaining: Number(data?.remaining ?? 0) };
  },
  async dashboardStats() {
    const { data, error } = await supabase.rpc("admin_dashboard_stats");
    fail(error, "Could not load stats");
    const s: any = (Array.isArray(data) ? data[0] : data) ?? {};
    const n = (snake: string, camel: string) => Number(s[snake] ?? s[camel] ?? 0);
    return {
      totalUsers: n("total_users", "totalUsers"),
      totalListings: n("total_listings", "totalListings"),
      soldListings: n("sold_listings", "soldListings"),
      pendingReports: n("pending_reports", "pendingReports"),
      pendingVerifications: n("pending_verifications", "pendingVerifications"),
      totalReports: n("total_reports", "totalReports"),
      verifiedUsers: n("verified_users", "verifiedUsers"),
      bannedUsers: n("banned_users", "bannedUsers"),
      flaggedTraders: n("flagged_traders", "flaggedTraders"),
    };
  },
  async listAllUsers(q?: string) {
    const [{ data, error }, { data: priv }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("profile_private").select("*"),
    ]);
    fail(error, "Could not load users");
    const privById = new Map((priv ?? []).map((p: any) => [p.id, p]));
    let list = (data ?? []).map((r: any) => toProfile(r, privById.get(r.id)));
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((u) =>
        u.name.toLowerCase().includes(s) || (u.email ?? "").toLowerCase().includes(s) || u.phone.toLowerCase().includes(s));
    }
    return list;
  },
  async listFlaggedUsers() {
    const { data, error } = await supabase.from("profiles").select("*").eq("is_flagged", true);
    fail(error, "Could not load flagged users");
    return (data ?? []).map((r: any) => toProfile(r));
  },
  async setUserBanned(userId: string, isBanned: boolean) {
    const { error } = await supabase.rpc("admin_set_user_banned", { p_user: userId, p_banned: isBanned });
    fail(error, "Could not update user");
  },
  async suspendUser(userId: string, days: number) {
    const { error } = await supabase.rpc("admin_suspend_user", { p_user: userId, p_days: days });
    fail(error, "Could not suspend user");
  },
  async listAllListings(q?: string, status?: string) {
    let query = supabase.from("listings").select("*").order("created_at", { ascending: false });
    if (status && status !== "all") query = query.eq("status", status);
    const { data, error } = await query;
    fail(error, "Could not load listings");
    let list = (data ?? []).map(toListing);
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((l) => l.title.toLowerCase().includes(s) || l.description.toLowerCase().includes(s));
    }
    return list;
  },
  async removeListing(id: string) {
    const { error } = await supabase.rpc("admin_remove_listing", { p_listing: id });
    fail(error, "Could not remove listing");
    invalidateQueries(QK.listings);
  },
  // Removed → active again (supabase/admin-listing-restore-delete.sql).
  async restoreListing(id: string) {
    const { error } = await supabase.rpc("admin_restore_listing", { p_listing: id });
    fail(error, "Could not restore listing");
    invalidateQueries(QK.listings);
  },
  // Permanent: deletes the listing with its chats, saves, boosts, reports and notifications.
  async deleteListing(id: string) {
    const { error } = await supabase.rpc("admin_delete_listing", { p_listing: id });
    fail(error, "Could not delete listing");
    invalidateQueries(QK.listings);
  },
  async warnSeller(userId: string, message: string) {
    const { error } = await supabase.rpc("admin_warn_seller", { p_user: userId, p_message: message });
    fail(error, "Could not send warning");
  },
  async createCategory(
    input: Pick<Category, "name" | "nameI18n" | "icon" | "color" | "subcategories" | "filterFields">,
  ): Promise<Category> {
    const err = validateCategory(input);
    if (err) throw new Error(err);
    const all = await categoriesLive.list({ includeHidden: true });
    const id = makeSlug(input.name, all.map((c) => c.id));
    const { data, error } = await supabase.from("categories").insert({
      id, slug: id, name: input.name.trim(), name_i18n: input.nameI18n ?? {}, icon: input.icon, color: input.color,
      order: Math.max(0, ...all.map((x) => x.order)) + 1, is_active: true,
      subcategories: input.subcategories, filter_fields: input.filterFields,
    }).select().single();
    fail(error, "Could not create category");
    invalidateQueries(QK.categories);
    return toCategory(data);
  },
  async updateCategory(catId: string, patch: Partial<Category>) {
    const current = await categoriesLive.get(catId);
    if (!current) throw new Error("Category not found.");
    const err = validateCategory({ ...current, ...patch });
    if (err) throw new Error(err);
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.name = patch.name.trim();
    if (patch.nameI18n !== undefined) row.name_i18n = patch.nameI18n;
    if (patch.icon !== undefined) row.icon = patch.icon;
    if (patch.color !== undefined) row.color = patch.color;
    if (patch.order !== undefined) row.order = patch.order;
    if (patch.isActive !== undefined) row.is_active = patch.isActive;
    if (patch.subcategories !== undefined) row.subcategories = patch.subcategories;
    if (patch.filterFields !== undefined) row.filter_fields = patch.filterFields;
    const { data, error } = await supabase.from("categories").update(row).eq("id", catId).select().maybeSingle();
    fail(error, "Could not save category");
    invalidateQueries(QK.categories);
    return data ? toCategory(data) : null;
  },
  async deleteCategory(catId: string) {
    const { count, error: countErr } = await supabase.from("listings")
      .select("id", { count: "exact", head: true }).eq("category_id", catId).neq("status", "removed");
    fail(countErr, "Could not check category usage");
    if ((count ?? 0) > 0) throw new Error(`${count} listing(s) use this category. Hide it instead of deleting.`);
    const { error } = await supabase.from("categories").delete().eq("id", catId);
    fail(error, "Could not delete category");
    invalidateQueries(QK.categories);
  },
  async toggleCategoryActive(catId: string) {
    const c = await categoriesLive.get(catId);
    if (!c) return null;
    return this.updateCategory(catId, { isActive: c.isActive === false });
  },
};

// ---------- REVIEWS (rating + auto-flag handled by on_review_insert) ----------
export const reviewsLive = {
  async listForSeller(sellerId: string): Promise<Review[]> {
    const { data, error } = await supabase.from("reviews").select("*")
      .eq("seller_id", sellerId).order("created_at", { ascending: false });
    fail(error, "Could not load reviews");
    return (data ?? []).map(toReview);
  },
  async create(input: Omit<Review, "id" | "createdAt">): Promise<Review> {
    const { data, error } = await supabase.from("reviews").insert({
      seller_id: input.sellerId, buyer_id: input.buyerId, listing_id: input.listingId ?? null,
      rating: input.rating, comment: input.comment ?? "", gst_number: input.gstNumber ?? null,
      payment_rating: input.paymentRating ?? null, behavior_rating: input.behaviorRating ?? null,
    }).select().single();
    fail(error, "Could not submit review");
    return toReview(data);
  },
  async hasReviewed(buyerId: string, sellerId: string, listingId?: string) {
    let q = supabase.from("reviews").select("id").eq("buyer_id", buyerId).eq("seller_id", sellerId);
    if (listingId) q = q.eq("listing_id", listingId);
    const { data } = await q.limit(1);
    return !!data?.length;
  },
};

// ---------- TRADER REPORTS (public reports about companies, keyed by GST) ----------
// Reads go through the trader_reports_feed view, which hides reporter_id and
// only says whether a report is the reader's own (is_mine).
const toTraderReport = (r: any): TraderReport => ({
  id: r.id, isMine: !!r.is_mine, companyName: r.company_name, gstNumber: r.gst_number,
  rating: r.rating, tags: r.tags ?? [], description: r.description ?? "", createdAt: r.created_at,
});

// Escapes LIKE wildcards so user text is matched literally.
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export const traderReportsLive = {
  async search(query: string): Promise<TraderReport[]> {
    const q = parseTraderQuery(query);
    if (!q) return [];
    const feed = () => supabase.from("trader_reports_feed").select("*")
      .order("created_at", { ascending: false }).limit(200);
    // Two simple queries instead of one .or(): user text can't break the filter syntax.
    const [byGst, byName] = await Promise.all([
      q.gstPrefix ? feed().like("gst_number", `${q.gstPrefix}%`) : Promise.resolve({ data: [], error: null }),
      feed().ilike("company_name", `%${likeEscape(q.name)}%`),
    ]);
    fail(byGst.error, "Could not search reports");
    fail(byName.error, "Could not search reports");
    const seen = new Set<string>();
    return [...(byGst.data ?? []), ...(byName.data ?? [])]
      .filter((r: any) => !seen.has(r.id) && !!seen.add(r.id))
      .map(toTraderReport)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  async recent(limit = 30): Promise<TraderReport[]> {
    const { data, error } = await supabase.from("trader_reports_feed").select("*")
      .order("created_at", { ascending: false }).limit(limit);
    fail(error, "Could not load reports");
    return (data ?? []).map(toTraderReport);
  },
  // No .select() after insert: users can't read the table itself (only the view).
  async create(input: NewTraderReport): Promise<void> {
    const reporterId = await requireUserId();
    const { error } = await supabase.from("trader_reports").insert({
      reporter_id: reporterId, company_name: input.companyName.trim(),
      gst_number: normalizeGst(input.gstNumber), rating: input.rating,
      tags: input.tags, description: input.description.trim(),
    });
    if ((error as any)?.code === "23505") throw new Error(ALREADY_REPORTED_MESSAGE);
    fail(error, "Could not submit report");
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from("trader_reports").delete().eq("id", id);
    fail(error, "Could not delete report");
  },
};

// ---------- BOOSTS (payment flow needs a server-side Edge Function) ----------
const BOOST_PRICES: Record<Boost["plan"], number> = { "3d": 2, "7d": 4, "14d": 7 };
const BOOST_DAYS: Record<Boost["plan"], number> = { "3d": 3, "7d": 7, "14d": 14 };

export const boostsLive = {
  prices: BOOST_PRICES,
  days: BOOST_DAYS,
  async purchase(_listingId: string, _userId: string, _plan: Boost["plan"]): Promise<Boost> {
    throw new Error("Boost payments are not live yet.");
  },
  async listForUser(userId: string) {
    const { data, error } = await supabase.from("boosts").select("*").eq("user_id", userId);
    fail(error, "Could not load boosts");
    return (data ?? []).map(toBoost);
  },
};

// ---------- NOTIFICATIONS (created server-side by triggers / RPCs) ----------
export const notificationsLive = {
  async list(userId: string): Promise<Notification[]> {
    const { data, error } = await supabase.from("notifications").select("*")
      .eq("user_id", userId).order("created_at", { ascending: false });
    fail(error, "Could not load notifications");
    return (data ?? []).map(toNotification);
  },
  async unreadCount(userId: string) {
    const { count } = await supabase.from("notifications")
      .select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_read", false);
    return count ?? 0;
  },
  async markAllRead(userId: string) {
    const { error } = await supabase.from("notifications").update({ is_read: true })
      .eq("user_id", userId).eq("is_read", false);
    fail(error, "Could not update notifications");
  },
  // Opening a chat marks its message notification read, so the next message
  // starts a fresh one instead of joining messages already seen.
  async markChatRead(userId: string, chatId: string) {
    const { error } = await supabase.from("notifications").update({ is_read: true })
      .eq("user_id", userId).eq("type", "message").eq("related_id", chatId).eq("is_read", false);
    fail(error, "Could not update notifications");
  },
  // New notifications for this user as they're created (Supabase Realtime;
  // RLS makes sure only the user's own rows arrive).
  subscribe(userId: string, cb: (n: Notification) => void) {
    const channel = supabase
      .channel(`notifications-${userId}-${Date.now()}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => cb(toNotification(payload.new)))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  },
};

// ---------- PUSH TOKENS (read server-side by the send-push edge function) ----------
export const pushLive = {
  async register(token: string, platform: string) {
    const { error } = await supabase.rpc("register_push_token", { p_token: token, p_platform: platform });
    fail(error, "Could not register for notifications");
  },
  async unregister(token: string) {
    const { error } = await supabase.rpc("unregister_push_token", { p_token: token });
    fail(error, "Could not remove notification token");
  },
};

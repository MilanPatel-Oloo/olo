// Auth + data-repo layer.
// In mock mode: everything lives in mockDb + AsyncStorage.
// In real mode: forwards to `supabase` client. Only mock is implemented today
// (Phase 1 target). The switch keeps the surface identical for later.

import { isMockMode } from "./env";
import { mockDb, uid } from "./mockDb";
import type {
  Category, Chat, Listing, Message, Notification, Profile, PromoBanner, Report,
  SavedListing, Verification,
} from "./types";
import { storage } from "@/src/utils/storage";

const AUTH_KEY = "oloo.auth.userId";
const OTP_PENDING_KEY = "oloo.auth.otpPending";

// ---------- AUTH ----------
export const auth = {
  async currentUserId(): Promise<string | null> {
    return await storage.getItem<string>(AUTH_KEY, "");
  },

  async currentUser(): Promise<Profile | null> {
    const uid_ = await this.currentUserId();
    if (!uid_) return null;
    await mockDb.ready();
    return mockDb.select("profiles").find((p) => p.id === uid_) ?? null;
  },

  async signOut() {
    await storage.removeItem(AUTH_KEY);
    await storage.removeItem(OTP_PENDING_KEY);
  },

  // Send OTP — in mock mode always succeeds & any 6-digit works but 123456 is the "correct" one.
  async sendOtp(payload: { name?: string; phone: string; email?: string; city?: string }) {
    if (isMockMode) {
      await storage.setItem(OTP_PENDING_KEY, JSON.stringify(payload));
      return { ok: true, hint: "Use OTP 123456 to continue (mock preview)." };
    }
    // Real Supabase path — deferred to Phase 2 with real keys.
    return { ok: true, hint: "Enter the 6-digit code sent to your phone." };
  },

  async verifyOtp(code: string): Promise<Profile> {
    if (code !== "123456") throw new Error("Invalid OTP. Use 123456 for preview.");

    const pendingRaw = await storage.getItem<string>(OTP_PENDING_KEY, "");
    const pending = pendingRaw ? JSON.parse(pendingRaw) : { name: "New User", phone: "", city: "" };

    await mockDb.ready();
    // Find existing profile by phone or email; else create.
    const existing = mockDb.select("profiles").find(
      (p) => (pending.phone && p.phone === pending.phone) ||
             (pending.email && p.email === pending.email),
    );

    let profile = existing;
    if (!profile) {
      profile = {
        id: uid("user"),
        name: pending.name || "Oloo+ User",
        phone: pending.phone || "",
        email: pending.email,
        city: pending.city || "",
        photoUrl: undefined,
        isVerified: false,
        verificationStatus: "none",
        rating: 0,
        ratingCount: 0,
        createdAt: new Date().toISOString(),
        isBanned: false,
        isSuspendedUntil: null,
      };
      await mockDb.insert("profiles", profile);
    }

    await storage.setItem(AUTH_KEY, profile.id);
    await storage.removeItem(OTP_PENDING_KEY);
    return profile;
  },
};

// ---------- CATEGORIES ----------
export const categoriesApi = {
  async list(): Promise<Category[]> {
    await mockDb.ready();
    return mockDb.select("categories").sort((a, b) => a.order - b.order);
  },
  async get(id: string): Promise<Category | null> {
    await mockDb.ready();
    return mockDb.select("categories").find((c) => c.id === id) ?? null;
  },
};

// ---------- LISTINGS ----------
export type ListingFilters = {
  categoryId?: string;
  subcategoryId?: string;
  q?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: "new" | "used";
  status?: Listing["status"];
  sellerId?: string;
  sort?: "newest" | "price_asc" | "price_desc";
};

export const listingsApi = {
  async list(filters: ListingFilters = {}): Promise<Listing[]> {
    await mockDb.ready();
    let out = mockDb.select("listings");

    // Default to active listings only when caller didn't override.
    if (!filters.status && !filters.sellerId) {
      out = out.filter((l) => l.status === "active");
    } else if (filters.status) {
      out = out.filter((l) => l.status === filters.status);
    }

    if (filters.sellerId) out = out.filter((l) => l.sellerId === filters.sellerId);
    if (filters.categoryId) out = out.filter((l) => l.categoryId === filters.categoryId);
    if (filters.subcategoryId) out = out.filter((l) => l.subcategoryId === filters.subcategoryId);
    if (filters.city) out = out.filter((l) => l.city.toLowerCase().includes(filters.city!.toLowerCase()));
    if (filters.minPrice != null) out = out.filter((l) => l.price >= filters.minPrice!);
    if (filters.maxPrice != null) out = out.filter((l) => l.price <= filters.maxPrice!);
    if (filters.condition) out = out.filter((l) => l.condition === filters.condition);
    if (filters.q) {
      const q = filters.q.toLowerCase();
      out = out.filter((l) => l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q));
    }

    switch (filters.sort) {
      case "price_asc": out.sort((a, b) => a.price - b.price); break;
      case "price_desc": out.sort((a, b) => b.price - a.price); break;
      default: out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    }
    return out;
  },

  async get(id: string): Promise<Listing | null> {
    await mockDb.ready();
    return mockDb.select("listings").find((l) => l.id === id) ?? null;
  },

  async incrementView(id: string) {
    const l = await this.get(id);
    if (!l) return;
    await mockDb.update("listings", (r) => r.id === id, { viewCount: l.viewCount + 1 } as any);
  },

  async create(input: Omit<Listing, "id" | "viewCount" | "favoriteCount" | "chatCount" | "createdAt" | "expiresAt">): Promise<Listing> {
    await mockDb.ready();
    const l: Listing = {
      ...input,
      id: uid("l"),
      viewCount: 0,
      favoriteCount: 0,
      chatCount: 0,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    } as Listing;
    await mockDb.insert("listings", l);
    return l;
  },

  async update(id: string, patch: Partial<Listing>) {
    await mockDb.ready();
    return mockDb.update("listings", (r) => r.id === id, patch);
  },

  async remove(id: string) {
    await mockDb.ready();
    return mockDb.update("listings", (r) => r.id === id, { status: "removed" } as any);
  },
};

// ---------- PROFILES ----------
export const profilesApi = {
  async get(id: string): Promise<Profile | null> {
    await mockDb.ready();
    return mockDb.select("profiles").find((p) => p.id === id) ?? null;
  },
  async update(id: string, patch: Partial<Profile>) {
    await mockDb.ready();
    return mockDb.update("profiles", (r) => r.id === id, patch);
  },
};

// ---------- CHATS ----------
export const chatsApi = {
  async listForUser(userId: string): Promise<Chat[]> {
    await mockDb.ready();
    return mockDb.select("chats")
      .filter((c) => c.participants.includes(userId as any))
      .sort((a, b) => (a.lastMessageAt < b.lastMessageAt ? 1 : -1));
  },

  async getOrCreate(listingId: string, buyerId: string, sellerId: string): Promise<Chat> {
    await mockDb.ready();
    const existing = mockDb.select("chats").find(
      (c) => c.listingId === listingId && c.participants.includes(buyerId as any) && c.participants.includes(sellerId as any),
    );
    if (existing) return existing;
    const chat: Chat = {
      id: uid("c"),
      listingId,
      participants: [buyerId, sellerId] as [string, string],
      lastMessage: "",
      lastMessageAt: new Date().toISOString(),
      unread: { [buyerId]: 0, [sellerId]: 0 },
    };
    await mockDb.insert("chats", chat);
    return chat;
  },

  async get(chatId: string): Promise<Chat | null> {
    await mockDb.ready();
    return mockDb.select("chats").find((c) => c.id === chatId) ?? null;
  },

  async markRead(chatId: string, userId: string) {
    await mockDb.ready();
    const chat = mockDb.select("chats").find((c) => c.id === chatId);
    if (!chat) return;
    const unread = { ...chat.unread, [userId]: 0 };
    await mockDb.update("chats", (r) => r.id === chatId, { unread } as any);
  },
};

// ---------- MESSAGES ----------
export const messagesApi = {
  async listForChat(chatId: string): Promise<Message[]> {
    await mockDb.ready();
    return mockDb.select("messages")
      .filter((m) => m.chatId === chatId)
      .sort((a, b) => (a.sentAt < b.sentAt ? -1 : 1));
  },

  async send(chatId: string, senderId: string, text: string, imageUrl?: string): Promise<Message> {
    await mockDb.ready();
    const msg: Message = {
      id: uid("m"),
      chatId,
      senderId,
      text,
      imageUrl,
      sentAt: new Date().toISOString(),
      isRead: false,
    };
    await mockDb.insert("messages", msg);

    // Update chat last message + unread for other participant.
    const chat = mockDb.select("chats").find((c) => c.id === chatId);
    if (chat) {
      const other = chat.participants.find((p) => p !== senderId);
      const unread = { ...chat.unread };
      if (other) unread[other] = (unread[other] || 0) + 1;
      await mockDb.update("chats", (r) => r.id === chatId, {
        lastMessage: text || (imageUrl ? "📷 Photo" : ""),
        lastMessageAt: msg.sentAt,
        unread,
      } as any);

      // Push notification (in-app) to receiver.
      if (other) {
        await notificationsApi.push(other, {
          type: "message", title: "New message",
          body: text || "Sent a photo", relatedId: chatId,
        });
      }
    }
    return msg;
  },

  // Realtime subscription for a specific chat's messages.
  subscribeToChat(chatId: string, cb: (m: Message) => void) {
    return mockDb.subscribe("messages", (_t, row, evt) => {
      if (evt === "insert" && row.chatId === chatId) cb(row as Message);
    });
  },
};

// ---------- SAVED ----------
export const savedApi = {
  async list(userId: string): Promise<SavedListing[]> {
    await mockDb.ready();
    return mockDb.select("saved").filter((s) => s.userId === userId);
  },
  async isSaved(userId: string, listingId: string) {
    await mockDb.ready();
    return !!mockDb.select("saved").find((s) => s.userId === userId && s.listingId === listingId);
  },
  async toggle(userId: string, listingId: string) {
    await mockDb.ready();
    const existing = mockDb.select("saved").find((s) => s.userId === userId && s.listingId === listingId);
    if (existing) {
      await mockDb.delete("saved", (s) => s.userId === userId && s.listingId === listingId);
      const l = mockDb.select("listings").find((x) => x.id === listingId);
      if (l) await mockDb.update("listings", (r) => r.id === listingId, { favoriteCount: Math.max(0, l.favoriteCount - 1) } as any);
      return false;
    }
    await mockDb.insert("saved", { userId, listingId, savedAt: new Date().toISOString() });
    const l = mockDb.select("listings").find((x) => x.id === listingId);
    if (l) await mockDb.update("listings", (r) => r.id === listingId, { favoriteCount: l.favoriteCount + 1 } as any);
    return true;
  },
};

// ---------- BLOCKED ----------
export const blockedApi = {
  async list(userId: string) {
    await mockDb.ready();
    return mockDb.select("blocked").filter((b) => b.blockerId === userId);
  },
  async block(blockerId: string, blockedId: string) {
    await mockDb.ready();
    if (blockerId === blockedId) return;
    const exists = mockDb.select("blocked").find((b) => b.blockerId === blockerId && b.blockedId === blockedId);
    if (exists) return;
    await mockDb.insert("blocked", { blockerId, blockedId, blockedAt: new Date().toISOString() });
  },
  async unblock(blockerId: string, blockedId: string) {
    await mockDb.ready();
    await mockDb.delete("blocked", (b) => b.blockerId === blockerId && b.blockedId === blockedId);
  },
};

// ---------- REPORTS ----------
export const reportsApi = {
  async create(input: Omit<Report, "id" | "status" | "createdAt">): Promise<Report> {
    await mockDb.ready();
    const r: Report = {
      ...input,
      id: uid("r"),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    await mockDb.insert("reports", r);
    return r;
  },
  async list(status?: Report["status"], targetType?: Report["targetType"]): Promise<Report[]> {
    await mockDb.ready();
    return mockDb.select("reports")
      .filter((r) => (!status || r.status === status) && (!targetType || r.targetType === targetType))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  async setStatus(id: string, status: Report["status"], adminId: string) {
    await mockDb.ready();
    return mockDb.update("reports", (r) => r.id === id, {
      status, reviewedBy: adminId, reviewedAt: new Date().toISOString(),
    } as any);
  },
};

// ---------- VERIFICATIONS ----------
export const verificationsApi = {
  async submit(userId: string, idPhotoUrl: string, selfieUrl: string) {
    await mockDb.ready();
    const v: Verification = {
      id: uid("v"), userId, idPhotoUrl, selfieUrl,
      status: "pending", submittedAt: new Date().toISOString(),
    };
    await mockDb.insert("verifications", v);
    await mockDb.update("profiles", (p) => p.id === userId, { verificationStatus: "pending" } as any);
    return v;
  },
  async myLatest(userId: string) {
    await mockDb.ready();
    return mockDb.select("verifications")
      .filter((v) => v.userId === userId)
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))[0] ?? null;
  },
};

// ---------- BANNERS (home screen ad slider) ----------
export const bannersApi = {
  // Active banners only, in display order — used by the Home screen carousel.
  async list(): Promise<PromoBanner[]> {
    await mockDb.ready();
    return mockDb.select("banners")
      .filter((b) => b.isActive)
      .sort((a, b) => a.order - b.order);
  },
  // All banners regardless of active state — used by the admin management screen.
  async listAll(): Promise<PromoBanner[]> {
    await mockDb.ready();
    return mockDb.select("banners").sort((a, b) => a.order - b.order);
  },
  async create(input: Omit<PromoBanner, "id" | "createdAt">): Promise<PromoBanner> {
    await mockDb.ready();
    const b: PromoBanner = { ...input, id: uid("banner"), createdAt: new Date().toISOString() };
    await mockDb.insert("banners", b);
    return b;
  },
  async update(id: string, patch: Partial<PromoBanner>) {
    await mockDb.ready();
    return mockDb.update("banners", (r) => r.id === id, patch);
  },
  async toggleActive(id: string) {
    await mockDb.ready();
    const b = mockDb.select("banners").find((x) => x.id === id);
    if (!b) return null;
    return mockDb.update("banners", (r) => r.id === id, { isActive: !b.isActive } as any);
  },
  async remove(id: string) {
    await mockDb.ready();
    return mockDb.delete("banners", (r) => r.id === id);
  },
};

// ---------- ADMIN AUTH + OPS ----------
import type { Admin, Review, Boost } from "./types";

const ADMIN_KEY = "oloo.admin.id";

export const adminApi = {
  async currentAdminId(): Promise<string | null> {
    return await storage.getItem<string>(ADMIN_KEY, "");
  },
  async current(): Promise<Admin | null> {
    const id = await this.currentAdminId();
    if (!id) return null;
    await mockDb.ready();
    return mockDb.select("admins").find((a) => a.id === id) ?? null;
  },
  async login(email: string, password: string): Promise<Admin> {
    await mockDb.ready();
    const admin = mockDb.select("admins").find(
      (a) => a.email.toLowerCase() === email.toLowerCase() && a.passwordHash === password,
    );
    if (!admin) throw new Error("Invalid admin credentials.");
    await storage.setItem(ADMIN_KEY, admin.id);
    return admin;
  },
  async logout() {
    await storage.removeItem(ADMIN_KEY);
  },
  async dashboardStats() {
    await mockDb.ready();
    const users = mockDb.select("profiles");
    const listings = mockDb.select("listings");
    const reports = mockDb.select("reports");
    const verifications = mockDb.select("verifications");
    return {
      totalUsers: users.length,
      totalListings: listings.filter((l) => l.status === "active").length,
      soldListings: listings.filter((l) => l.status === "sold").length,
      pendingReports: reports.filter((r) => r.status === "pending").length,
      pendingVerifications: verifications.filter((v) => v.status === "pending").length,
      totalReports: reports.length,
      verifiedUsers: users.filter((u) => u.isVerified).length,
      bannedUsers: users.filter((u) => u.isBanned).length,
      flaggedTraders: users.filter((u) => u.isFlagged).length,
    };
  },
  async listAllUsers(q?: string) {
    await mockDb.ready();
    let list = mockDb.select("profiles");
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((u) =>
        u.name.toLowerCase().includes(s) ||
        (u.email ?? "").toLowerCase().includes(s) ||
        u.phone.toLowerCase().includes(s),
      );
    }
    return list;
  },
  // STEP 8 — admin view of flagged traders specifically, for the flagged-
  // traders admin screen.
  async listFlaggedUsers() {
    await mockDb.ready();
    return mockDb.select("profiles").filter((u) => u.isFlagged);
  },
  async setUserBanned(userId: string, isBanned: boolean) {
    await mockDb.ready();
    return mockDb.update("profiles", (p) => p.id === userId, { isBanned } as any);
  },
  async suspendUser(userId: string, days: number) {
    await mockDb.ready();
    const iso = new Date(Date.now() + days * 86400000).toISOString();
    return mockDb.update("profiles", (p) => p.id === userId, { isSuspendedUntil: iso } as any);
  },
  async listAllListings(q?: string, status?: string) {
    await mockDb.ready();
    let list = mockDb.select("listings");
    if (status && status !== "all") list = list.filter((l) => l.status === status);
    if (q) {
      const s = q.toLowerCase();
      list = list.filter((l) =>
        l.title.toLowerCase().includes(s) ||
        l.description.toLowerCase().includes(s),
      );
    }
    return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  async removeListing(id: string) {
    await mockDb.ready();
    return mockDb.update("listings", (r) => r.id === id, { status: "removed" } as any);
  },
  async warnSeller(userId: string, message: string) {
    await mockDb.ready();
    return notificationsApi.push(userId, {
      type: "report_update", title: "Warning from Oloo+", body: message,
    });
  },
  async updateCategory(catId: string, patch: Partial<Category>) {
    await mockDb.ready();
    return mockDb.update("categories", (r) => r.id === catId, patch);
  },
  async toggleCategoryActive(catId: string) {
    await mockDb.ready();
    const c = mockDb.select("categories").find((x) => x.id === catId);
    if (!c) return null;
    return mockDb.update("categories", (r) => r.id === catId, { isActive: !(c as any).isActive } as any);
  },
};

// ---------- REVIEWS ----------
// Threshold for auto-flagging a trader: 3+ reviews rated 2 stars or lower
// trigger a visible "warning badge" on their profile (see Profile.isFlagged).
// This does NOT hide the trader or their listings — badge only, per client's
// explicit choice.
const AUTO_FLAG_MIN_BAD_REVIEWS = 3;
const BAD_REVIEW_MAX_RATING = 2;

export const reviewsApi = {
  async listForSeller(sellerId: string): Promise<Review[]> {
    await mockDb.ready();
    return mockDb.select("reviews")
      .filter((r) => r.sellerId === sellerId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  async create(input: Omit<Review, "id" | "createdAt">): Promise<Review> {
    await mockDb.ready();
    const r: Review = { ...input, id: uid("rv"), createdAt: new Date().toISOString() };
    await mockDb.insert("reviews", r);

    // Recompute seller rating.
    const all = mockDb.select("reviews").filter((x) => x.sellerId === input.sellerId);
    const sum = all.reduce((acc, x) => acc + x.rating, 0);
    const avg = all.length ? sum / all.length : 0;

    // STEP 8 — auto-flag check. Runs on every new review so the badge
    // appears as soon as the threshold is crossed, not just at signup/seed time.
    const badReviewCount = all.filter((x) => x.rating <= BAD_REVIEW_MAX_RATING).length;
    const shouldFlag = badReviewCount >= AUTO_FLAG_MIN_BAD_REVIEWS;

    await mockDb.update("profiles", (p) => p.id === input.sellerId, {
      rating: Math.round(avg * 10) / 10,
      ratingCount: all.length,
      // Once flagged, stays flagged even if a later good review brings the
      // bad-review count back under threshold — an admin should be the one
      // to clear it (via profilesApi.update), not a rating recovering on
      // its own. Flag if this one-way behavior isn't what's wanted.
      ...(shouldFlag ? { isFlagged: true } : {}),
    } as any);

    return r;
  },
  async hasReviewed(buyerId: string, sellerId: string, listingId?: string) {
    await mockDb.ready();
    return !!mockDb.select("reviews").find(
      (r) => r.buyerId === buyerId && r.sellerId === sellerId &&
             (!listingId || r.listingId === listingId),
    );
  },
};

// ---------- BOOSTS ----------
const BOOST_PRICES: Record<Boost["plan"], number> = { "3d": 2, "7d": 4, "14d": 7 };
const BOOST_DAYS: Record<Boost["plan"], number> = { "3d": 3, "7d": 7, "14d": 14 };

export const boostsApi = {
  prices: BOOST_PRICES,
  days: BOOST_DAYS,
  async purchase(listingId: string, userId: string, plan: Boost["plan"]): Promise<Boost> {
    await mockDb.ready();
    const days = BOOST_DAYS[plan];
    const now = new Date();
    const b: Boost = {
      id: uid("b"), listingId, userId, plan,
      amountUsd: BOOST_PRICES[plan],
      status: "active",
      startedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + days * 86400000).toISOString(),
      createdAt: now.toISOString(),
    };
    await mockDb.insert("boosts", b);
    await mockDb.update("listings", (r) => r.id === listingId, { isFeatured: true } as any);
    await notificationsApi.push(userId, {
      type: "view_milestone", title: "Boost active",
      body: `Your listing is now featured for ${days} days.`, relatedId: listingId,
    });
    return b;
  },
  async listForUser(userId: string) {
    await mockDb.ready();
    return mockDb.select("boosts").filter((b) => b.userId === userId);
  },
};
export const notificationsApi = {
  async list(userId: string): Promise<Notification[]> {
    await mockDb.ready();
    return mockDb.select("notifications")
      .filter((n) => n.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  async unreadCount(userId: string) {
    await mockDb.ready();
    return mockDb.select("notifications").filter((n) => n.userId === userId && !n.isRead).length;
  },
  async markAllRead(userId: string) {
    await mockDb.ready();
    const list = mockDb.select("notifications").filter((n) => n.userId === userId && !n.isRead);
    for (const n of list) {
      await mockDb.update("notifications", (r) => r.id === n.id, { isRead: true } as any);
    }
  },
  async push(userId: string, input: Omit<Notification, "id" | "userId" | "isRead" | "createdAt">) {
    await mockDb.ready();
    const n: Notification = {
      ...input, id: uid("n"), userId, isRead: false, createdAt: new Date().toISOString(),
    };
    await mockDb.insert("notifications", n);
    return n;
  },
};
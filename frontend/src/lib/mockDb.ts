// On-device mock DB. AsyncStorage-persisted tables + a tiny pub/sub for realtime.
// Emulates the small slice of Supabase we need: query, insert, update, delete, and
// per-table change events (used by chat realtime).

import AsyncStorage from "@react-native-async-storage/async-storage";
import { CATEGORIES, SEED_LISTINGS, SEED_SELLERS, SEED_ADMIN, SEED_REVIEWS, SEED_BANNERS } from "./seedData";
import type {
  Admin, BlockedUser, Boost, Category, Chat, Listing, Message, Notification, Profile, PromoBanner,
  Report, Review, SavedListing, Verification,
} from "./types";

type Tables = {
  profiles: Profile[];
  categories: Category[];
  listings: Listing[];
  chats: Chat[];
  messages: Message[];
  reports: Report[];
  verifications: Verification[];
  notifications: Notification[];
  saved: SavedListing[];
  blocked: BlockedUser[];
  admins: Admin[];
  reviews: Review[];
  boosts: Boost[];
  banners: PromoBanner[];
};

// Bumped v6 -> v7 originally for the banners table. Also fixes a real bug:
// SEED_ADMIN was imported here but never actually inserted into db.admins,
// so admin login always failed with "Invalid admin credentials" — there was
// no admin record to match against. Now seeded on first run, and merged in
// for devices that already hydrated without it (same pattern as sellers).
const STORAGE_KEY = "@olooplus.mockdb.v7";

let db: Tables = {
  profiles: [], categories: [], listings: [], chats: [], messages: [],
  reports: [], verifications: [], notifications: [], saved: [], blocked: [],
  admins: [], reviews: [], boosts: [], banners: [],
};

const listeners = new Map<keyof Tables, Set<(table: keyof Tables, row: any, evt: "insert" | "update" | "delete") => void>>();

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {
    console.warn("[mockdb] persist failed", e);
  }
}

async function hydrate() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      db = JSON.parse(raw);
      return true;
    }
  } catch (e) {
    console.warn("[mockdb] hydrate failed", e);
  }
  return false;
}

function emit(table: keyof Tables, row: any, evt: "insert" | "update" | "delete") {
  const set = listeners.get(table);
  if (!set) return;
  set.forEach((l) => {
    try { l(table, row, evt); } catch { /* ignore */ }
  });
}

let initPromise: Promise<void> | null = null;

export function initMockDb(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const hydrated = await hydrate();
    if (!hydrated) {
      // First run: seed catalog + sellers + demo listings + demo banners
      // + the admin account.
      db.categories = CATEGORIES;
      db.profiles = SEED_SELLERS;
      db.listings = SEED_LISTINGS;
      db.banners = SEED_BANNERS;
      db.admins = [SEED_ADMIN];
      await persist();
    } else {
      // Always keep categories fresh (schema-like).
      db.categories = CATEGORIES;
      // Merge seed sellers if missing (dev friendliness).
      SEED_SELLERS.forEach((s) => {
        if (!db.profiles.find((p) => p.id === s.id)) db.profiles.push(s);
      });
      SEED_LISTINGS.forEach((l) => {
        if (!db.listings.find((x) => x.id === l.id)) db.listings.push(l);
      });
      // banners table may not exist yet on devices upgrading from an older
      // shape — guard just in case, then merge seed banners.
      if (!db.banners) db.banners = [];
      SEED_BANNERS.forEach((b) => {
        if (!db.banners.find((x) => x.id === b.id)) db.banners.push(b);
      });
      // Same guard/merge for admins, since this table was previously never
      // populated on any existing device regardless of storage key.
      if (!db.admins) db.admins = [];
      if (!db.admins.find((a) => a.id === SEED_ADMIN.id)) db.admins.push(SEED_ADMIN);
      await persist();
    }
  })();
  return initPromise;
}

// ---- generic table ops ----
export const mockDb = {
  async ready() { await initMockDb(); },

  select<K extends keyof Tables>(table: K): Tables[K] {
    return [...db[table]] as Tables[K];
  },

  async insert<K extends keyof Tables>(table: K, row: Tables[K][number]) {
    (db[table] as any[]).push(row);
    await persist();
    emit(table, row, "insert");
    return row;
  },

  async update<K extends keyof Tables>(
    table: K,
    predicate: (r: Tables[K][number]) => boolean,
    patch: Partial<Tables[K][number]>,
  ) {
    let updated: any = null;
    db[table] = (db[table] as any[]).map((r) => {
      if (predicate(r as any)) {
        updated = { ...r, ...patch };
        return updated;
      }
      return r;
    }) as any;
    await persist();
    if (updated) emit(table, updated, "update");
    return updated;
  },

  async delete<K extends keyof Tables>(table: K, predicate: (r: Tables[K][number]) => boolean) {
    const removed = (db[table] as any[]).filter(predicate);
    db[table] = (db[table] as any[]).filter((r) => !predicate(r as any)) as any;
    await persist();
    removed.forEach((r) => emit(table, r, "delete"));
    return removed.length;
  },

  subscribe<K extends keyof Tables>(
    table: K,
    cb: (table: keyof Tables, row: any, evt: "insert" | "update" | "delete") => void,
  ) {
    let set = listeners.get(table);
    if (!set) { set = new Set(); listeners.set(table, set); }
    set.add(cb);
    return () => { set!.delete(cb); };
  },

  // Convenience: hard reset (used by "delete account" or debugging).
  async reset() {
    db = {
      profiles: [], categories: [], listings: [], chats: [], messages: [],
      reports: [], verifications: [], notifications: [], saved: [], blocked: [],
      admins: [], reviews: [], boosts: [], banners: [],
    };
    initPromise = null;
    await AsyncStorage.removeItem(STORAGE_KEY);
    await initMockDb();
  },
};

// Small uuid without deps.
export function uid(prefix = "") {
  const s = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return prefix ? `${prefix}-${s}` : s;
}
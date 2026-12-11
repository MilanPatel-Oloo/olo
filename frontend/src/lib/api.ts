// Data-repo layer. Every call goes to Supabase (liveApi.ts); screens import
// from here so they don't depend on the implementation file directly.

import type { Listing } from "./types";
import type { FieldFilters } from "./categoryFields";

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
  // "popular" = most viewed, then most saved (Trending on Home).
  sort?: "newest" | "price_asc" | "price_desc" | "popular";
  limit?: number;
  // Category spec-field filters keyed by FilterField.key (matched against
  // listing.customFields), applied client-side.
  fields?: FieldFilters;
};

export {
  authLive as auth,
  categoriesLive as categoriesApi,
  listingsLive as listingsApi,
  profilesLive as profilesApi,
  chatsLive as chatsApi,
  messagesLive as messagesApi,
  savedLive as savedApi,
  blockedLive as blockedApi,
  reportsLive as reportsApi,
  verificationsLive as verificationsApi,
  bannersLive as bannersApi,
  adminLive as adminApi,
  reviewsLive as reviewsApi,
  traderReportsLive as traderReportsApi,
  boostsLive as boostsApi,
  notificationsLive as notificationsApi,
  pushLive as pushApi,
} from "./liveApi";

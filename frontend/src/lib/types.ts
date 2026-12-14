// Domain types shared by the screens and the Supabase layer (liveApi.ts).

export type UUID = string;

// Hindi/Gujarati versions of an English text. The English text stays in its
// own field; a missing translation falls back to it (see src/lib/localize.ts).
export type Translations = { hi?: string; gu?: string };

// Admin-defined spec field for a category (stored in categories.filter_fields).
// Drives the Post Ad form, search/category filters and the listing Details
// block. `key` is the customFields key on listings, so it never changes once
// a field exists.
export type FilterField = {
  key: string;
  label: string;
  labelI18n?: Translations;
  type: "text" | "dropdown" | "number" | "boolean";
  options?: string[];      // dropdown only — English values, stored on listings
  optionsI18n?: Record<string, Translations>; // option value → its translations
  allowCustom?: boolean;   // dropdown only — adds a "Custom" free-text chip
  unit?: string;           // number only, e.g. "km", "km/l"
  required?: boolean;      // must be filled when posting an ad
  filterable?: boolean;    // shown as a filter on search + category pages
  // Shown (and required) only while another field has this value, e.g.
  // Embroidery Type only when Work Type is "Embroidery Machine".
  showIf?: { key: string; equals: string };
  // "yearsMonths": two number boxes (Years, Months) stored as text like
  // "2 years 6 months". Used for a karigar's experience.
  input?: "yearsMonths";
  // Only for ads in these subcategories (ids), e.g. a Services field that
  // belongs to Crane only. Missing = every subcategory.
  forSubs?: string[];
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  nameI18n?: Translations;
  icon: string; // Ionicons name
  color: string; // background tint
  order: number;
  isActive?: boolean; // false = hidden from users; missing = active
  subcategories: Subcategory[];
  filterFields: FilterField[];
};

export type Subcategory = { id: string; name: string; nameI18n?: Translations };

export type Profile = {
  id: UUID;
  name: string;
  phone: string;
  email?: string;
  city: string;
  photoUrl?: string;
  isVerified: boolean;
  verificationStatus: "none" | "pending" | "approved" | "rejected";
  rating: number;
  ratingCount: number;
  createdAt: string;
  isBanned: boolean;
  isSuspendedUntil: string | null;
  // STEP 8 — set automatically once a trader accumulates enough low-rated
  // reviews (see reviewsApi.create's auto-flag logic). Warning badge only —
  // does not hide the trader or their listings.
  isFlagged?: boolean;
};

export type Listing = {
  id: UUID;
  sellerId: UUID;
  categoryId: string;
  subcategoryId?: string;
  title: string;
  description: string;
  // Machine translations of title/description, filled by the translate-listing
  // edge function. Has every language except the one the seller wrote in.
  translations?: ListingTranslations;
  price: number;
  currency: string;
  condition: "new" | "used";
  photos: string[]; // image URLs (public) or base64 data URIs
  city: string;
  lat?: number;
  lng?: number;
  status: "active" | "sold" | "expired" | "removed" | "draft";
  viewCount: number;
  favoriteCount: number;
  chatCount: number;
  customFields: Record<string, string>;
  createdAt: string;
  expiresAt: string;
  isFeatured: boolean;
  // Admin-set position among featured listings (lower number = shows first,
  // e.g. 1 appears before 2). Only meaningful when isFeatured is true.
  // Listings without a featuredOrder fall back to newest-first ordering.
  featuredOrder?: number;
};

export type ListingTranslations = Partial<Record<"en" | "hi" | "gu", { title?: string; description?: string }>>;

export type Chat = {
  id: UUID;
  listingId: UUID;
  participants: [UUID, UUID]; // [buyerId, sellerId]
  lastMessage: string;
  lastMessageAt: string;
  unread: Record<UUID, number>;
};

export type Message = {
  id: UUID;
  chatId: UUID;
  senderId: UUID;
  text: string;
  imageUrl?: string;
  sentAt: string;
  isRead: boolean;
};

export type Report = {
  id: UUID;
  reportedBy: UUID;
  targetType: "listing" | "user";
  targetId: UUID;
  reason: string;
  note?: string;
  status: "pending" | "reviewed" | "action_taken" | "dismissed";
  createdAt: string;
};

export type Verification = {
  id: UUID;
  userId: UUID;
  idPhotoUrl: string;
  selfieUrl: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  reviewedBy?: UUID;
  reviewedAt?: string;
};

export type Notification = {
  id: UUID;
  userId: UUID;
  type: "message" | "new_listing" | "view_milestone" | "expiring" | "verification" | "report_update";
  title: string;
  body: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
  // Chat messages (grouped per chat, see supabase/chat-notification-grouping.sql):
  messageCount?: number; // messages in this notification; body has the last 5, one per line
  imageUrl?: string;     // the sender's profile photo
};

export type SavedListing = { userId: UUID; listingId: UUID; savedAt: string };
export type BlockedUser = { blockerId: UUID; blockedId: UUID; blockedAt: string };

export type Admin = {
  id: UUID;
  name: string;
  email: string;
  role: "superadmin" | "moderator";
  createdAt: string;
};

// Public report about a trader/company (who may not be an app user), keyed
// by GST number — complaints (payment delays, bad work…) or good experiences.
// Who filed a report is never sent to other users, only whether it's yours.
export type TraderReport = {
  id: UUID;
  isMine: boolean; // filed by the signed-in user (they may delete it)
  companyName: string;
  gstNumber: string; // normalized: uppercase, no spaces
  rating: number; // 1..5
  tags: string[]; // ids from TRADER_TAGS
  description: string;
  createdAt: string;
};

export type Review = {
  id: UUID;
  sellerId: UUID;
  buyerId: UUID;
  listingId?: UUID;
  rating: number; // 1..5 — overall rating
  comment: string;
  createdAt: string;
  // STEP 8 — trader review additions per client request: GST number (so
  // reviews can be tied to a verifiable business, not just a name), plus
  // separate sub-ratings for payment behavior and general conduct. All
  // optional so this stays backward-compatible with older reviews that only
  // ever had an overall rating + comment.
  gstNumber?: string;
  paymentRating?: number; // 1..5
  behaviorRating?: number; // 1..5
};

export type Boost = {
  id: UUID;
  listingId: UUID;
  userId: UUID;
  plan: "3d" | "7d" | "14d";
  amountUsd: number;
  status: "pending" | "active" | "expired";
  startedAt: string;
  expiresAt: string;
  createdAt: string;
};

// Admin-managed home screen ad slider. Auto-rotates on the Home screen,
// directly below the header/search bar and above Categories.
export type PromoBanner = {
  id: UUID;
  imageUrl: string;
  title?: string;
  titleI18n?: Translations;
  // Where tapping the banner should take the user.
  linkType: "listing" | "category" | "external" | "none";
  linkTarget?: string; // listingId, categoryId, or an external URL, depending on linkType
  order: number;
  isActive: boolean;
  createdAt: string;
  createdBy: UUID; // adminId
};
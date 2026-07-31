// Domain types — used by both mock adapter and (future) Supabase adapter.

export type UUID = string;

export type FilterField = {
  key: string;
  label: string;
  type: "text" | "dropdown" | "number";
  options?: string[];
  allowCustom?: boolean;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  icon: string; // Ionicons name
  color: string; // background tint
  order: number;
  subcategories: { id: string; name: string }[];
  filterFields: FilterField[];
};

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
};

export type Listing = {
  id: UUID;
  sellerId: UUID;
  categoryId: string;
  subcategoryId?: string;
  title: string;
  description: string;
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
};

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
};

export type Notification = {
  id: UUID;
  userId: UUID;
  type: "message" | "view_milestone" | "expiring" | "verification" | "report_update";
  title: string;
  body: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
};

export type SavedListing = { userId: UUID; listingId: UUID; savedAt: string };
export type BlockedUser = { blockerId: UUID; blockedId: UUID; blockedAt: string };

export type Admin = {
  id: UUID;
  name: string;
  email: string;
  passwordHash: string; // plain in mock — Supabase Auth handles hashing in prod
  role: "superadmin" | "moderator";
  createdAt: string;
};

export type Review = {
  id: UUID;
  sellerId: UUID;
  buyerId: UUID;
  listingId?: UUID;
  rating: number; // 1..5
  comment: string;
  createdAt: string;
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
  // Where tapping the banner should take the user.
  linkType: "listing" | "category" | "external" | "none";
  linkTarget?: string; // listingId, categoryId, or an external URL, depending on linkType
  order: number;
  isActive: boolean;
  createdAt: string;
  createdBy: UUID; // adminId
};
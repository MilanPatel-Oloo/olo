// Seed catalog + demo listings for mock mode.

import type { Admin, Category, Listing, Profile, Review } from "./types";

export const CATEGORIES: Category[] = [
  {
    id: "vehicles", slug: "vehicles", name: "Vehicles", icon: "car-sport", color: "#FBEED0", order: 1,
    subcategories: [
      { id: "cars", name: "Cars" },
      { id: "motorcycles", name: "Motorcycles" },
      { id: "commercial", name: "Commercial" },
      { id: "parts", name: "Spare Parts" },
    ],
    filterFields: [
      { key: "brand", label: "Brand", type: "text" },
      { key: "year", label: "Year", type: "number" },
      { key: "km", label: "KM driven", type: "number" },
    ],
  },
  {
    id: "property", slug: "property", name: "Property", icon: "home", color: "#E1F0EC", order: 2,
    subcategories: [
      { id: "sale", name: "For Sale" },
      { id: "rent", name: "For Rent" },
      { id: "pg", name: "PG / Hostel" },
      { id: "commercial", name: "Commercial" },
    ],
    filterFields: [
      { key: "bhk", label: "BHK", type: "text" },
      { key: "furnishing", label: "Furnishing", type: "text" },
    ],
  },
  {
    id: "jobs", slug: "jobs", name: "Jobs", icon: "briefcase", color: "#EEF1F7", order: 3,
    subcategories: [
      { id: "full", name: "Full-time" },
      { id: "part", name: "Part-time" },
      { id: "intern", name: "Internships" },
      { id: "freelance", name: "Freelance" },
    ],
    filterFields: [
      { key: "salary", label: "Salary", type: "text" },
      { key: "type", label: "Type", type: "text" },
    ],
  },
  {
    id: "electronics", slug: "electronics", name: "Electronics", icon: "phone-portrait", color: "#FBEED0", order: 4,
    subcategories: [
      { id: "mobiles", name: "Mobiles" },
      { id: "laptops", name: "Laptops" },
      { id: "tvs", name: "TVs & Appliances" },
      { id: "cameras", name: "Cameras" },
    ],
    filterFields: [
      { key: "brand", label: "Brand", type: "text" },
    ],
  },
  {
    id: "furniture", slug: "furniture", name: "Furniture & Home", icon: "bed", color: "#F8E3E1", order: 5,
    subcategories: [
      { id: "furniture", name: "Furniture" },
      { id: "decor", name: "Home Décor" },
      { id: "kitchen", name: "Kitchen" },
    ],
    filterFields: [],
  },
  {
    id: "fashion", slug: "fashion", name: "Fashion", icon: "shirt", color: "#E1F0EC", order: 6,
    subcategories: [
      { id: "men", name: "Men's" },
      { id: "women", name: "Women's" },
      { id: "kids", name: "Kids'" },
      { id: "accessories", name: "Accessories" },
    ],
    filterFields: [],
  },
  {
    id: "services", slug: "services", name: "Services", icon: "construct", color: "#EEF1F7", order: 7,
    subcategories: [
      { id: "home", name: "Home" },
      { id: "tutoring", name: "Tutoring" },
      { id: "repairs", name: "Repairs" },
      { id: "events", name: "Events" },
    ],
    filterFields: [],
  },
  {
    id: "pets", slug: "pets", name: "Pets", icon: "paw", color: "#FBEED0", order: 8,
    subcategories: [
      { id: "sale", name: "For Sale" },
      { id: "adoption", name: "Adoption" },
      { id: "accessories", name: "Accessories" },
    ],
    filterFields: [],
  },
  {
    id: "hobbies", slug: "hobbies", name: "Books & Hobbies", icon: "book", color: "#E1F0EC", order: 9,
    subcategories: [
      { id: "books", name: "Books" },
      { id: "sports", name: "Sports" },
      { id: "hobbies", name: "Hobbies" },
    ],
    filterFields: [],
  },
  {
    id: "other", slug: "other", name: "Other", icon: "ellipsis-horizontal-circle", color: "#EEF1F7", order: 10,
    subcategories: [{ id: "misc", name: "Miscellaneous" }],
    filterFields: [],
  },
];

const IMG = {
  vehicles: [
    "https://images.pexels.com/photos/12700837/pexels-photo-12700837.jpeg",
    "https://images.pexels.com/photos/35627348/pexels-photo-35627348.jpeg",
    "https://images.pexels.com/photos/10213156/pexels-photo-10213156.jpeg",
    "https://images.pexels.com/photos/7569605/pexels-photo-7569605.jpeg",
  ],
  property: [
    "https://images.pexels.com/photos/18153132/pexels-photo-18153132.jpeg",
    "https://images.pexels.com/photos/9170385/pexels-photo-9170385.jpeg",
  ],
  electronics: [
    "https://images.pexels.com/photos/7821755/pexels-photo-7821755.jpeg",
    "https://images.pexels.com/photos/267535/pexels-photo-267535.jpeg",
    "https://images.pexels.com/photos/6893890/pexels-photo-6893890.jpeg",
    "https://images.pexels.com/photos/27396194/pexels-photo-27396194.jpeg",
  ],
  furniture: [
    "https://images.pexels.com/photos/4846087/pexels-photo-4846087.jpeg",
    "https://images.pexels.com/photos/6758245/pexels-photo-6758245.jpeg",
  ],
  fashion: [
    "https://images.pexels.com/photos/31181230/pexels-photo-31181230.jpeg",
    "https://images.pexels.com/photos/10958906/pexels-photo-10958906.jpeg",
    "https://images.pexels.com/photos/8079829/pexels-photo-8079829.jpeg",
    "https://images.pexels.com/photos/1027130/pexels-photo-1027130.jpeg",
  ],
  pets: [
    "https://images.pexels.com/photos/14084426/pexels-photo-14084426.jpeg",
    "https://images.pexels.com/photos/30810890/pexels-photo-30810890.jpeg",
  ],
  hobbies: [
    "https://images.unsplash.com/photo-1491841573634-28140fc7ced7",
    "https://images.pexels.com/photos/28649539/pexels-photo-28649539.jpeg",
    "https://images.pexels.com/photos/11865671/pexels-photo-11865671.jpeg",
    "https://images.pexels.com/photos/9057791/pexels-photo-9057791.jpeg",
  ],
  jobs: [
    "https://images.pexels.com/photos/22711217/pexels-photo-22711217.jpeg",
    "https://images.pexels.com/photos/12902992/pexels-photo-12902992.jpeg",
  ],
  services: [
    "https://images.pexels.com/photos/7859953/pexels-photo-7859953.jpeg",
    "https://images.pexels.com/photos/33388390/pexels-photo-33388390.jpeg",
  ],
  other: [
    "https://images.pexels.com/photos/30094119/pexels-photo-30094119.jpeg",
    "https://images.pexels.com/photos/15074402/pexels-photo-15074402.jpeg",
  ],
  profiles: [
    "https://images.pexels.com/photos/10500054/pexels-photo-10500054.jpeg",
    "https://images.pexels.com/photos/10958667/pexels-photo-10958667.jpeg",
  ],
};

const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

export const SEED_SELLERS: Profile[] = [
  {
    id: "seller-1", name: "Amara Okafor", phone: "+2348012345678", email: "amara@oloo.example",
    city: "Lagos", photoUrl: IMG.profiles[0], isVerified: true, verificationStatus: "approved",
    rating: 4.8, ratingCount: 42, createdAt: daysAgo(240), isBanned: false, isSuspendedUntil: null,
  },
  {
    id: "seller-2", name: "Kenji Yamada", phone: "+819012345678", email: "kenji@oloo.example",
    city: "Nairobi", photoUrl: IMG.profiles[1], isVerified: false, verificationStatus: "none",
    rating: 4.4, ratingCount: 18, createdAt: daysAgo(90), isBanned: false, isSuspendedUntil: null,
  },
];

const mkListing = (
  id: string, sellerId: string, categoryId: string, subcategoryId: string,
  title: string, price: number, city: string, photos: string[],
  description: string, condition: "new" | "used" = "used",
  featured = false, custom: Record<string, string> = {},
  coords?: { lat: number; lng: number },
): Listing => ({
  id, sellerId, categoryId, subcategoryId, title, price, currency: "USD",
  condition, photos, city, status: "active",
  lat: coords?.lat, lng: coords?.lng,
  viewCount: Math.floor(Math.random() * 500) + 20,
  favoriteCount: Math.floor(Math.random() * 30),
  chatCount: Math.floor(Math.random() * 12),
  customFields: custom, createdAt: daysAgo(Math.floor(Math.random() * 15) + 1),
  expiresAt: daysFromNow(30), isFeatured: featured,
  description,
});

export const SEED_LISTINGS: Listing[] = [
  mkListing("l1", "seller-1", "vehicles", "cars", "2018 Toyota Corolla — Low Mileage", 12500, "Lagos",
    [IMG.vehicles[0], IMG.vehicles[1]],
    "Well maintained Toyota Corolla, one owner. Full service history. New tyres. AC works perfectly.",
    "used", true, { brand: "Toyota", year: "2018", km: "48000" }, { lat: 6.5244, lng: 3.3792 }),
  mkListing("l2", "seller-2", "vehicles", "motorcycles", "Yamaha R15 V3 — Racing Blue", 3200, "Nairobi",
    [IMG.vehicles[2], IMG.vehicles[3]],
    "Barely used, kept in garage. All papers ready. Serious buyers only.",
    "used", false, { brand: "Yamaha", year: "2022", km: "6200" }, { lat: -1.2921, lng: 36.8219 }),
  mkListing("l3", "seller-1", "electronics", "mobiles", "iPhone 14 Pro 256GB — Deep Purple", 780, "Lagos",
    [IMG.electronics[0], IMG.electronics[1]],
    "Sealed box, unopened. Grey market unit. AppleCare not included.", "new", true, {}, { lat: 6.4550, lng: 3.4023 }),
  mkListing("l4", "seller-2", "electronics", "laptops", "MacBook Air M2 13\" 8/256", 950, "Nairobi",
    [IMG.electronics[2]],
    "Space grey, 92 cycles. Ships with original box + charger.", "used", false, {}, { lat: -1.3032, lng: 36.8073 }),
  mkListing("l5", "seller-1", "property", "rent", "2BHK Apartment — Ikoyi, Serviced", 1400, "Lagos",
    [IMG.property[0], IMG.property[1]],
    "Beautiful serviced 2-bedroom apartment. Rent per month. Water + power inclusive.",
    "used", true, { bhk: "2", furnishing: "Semi-furnished" }, { lat: 6.4478, lng: 3.4315 }),
  mkListing("l6", "seller-2", "furniture", "furniture", "Solid Oak Dining Table + 6 Chairs", 420, "Nairobi",
    [IMG.furniture[0], IMG.furniture[1]],
    "Handcrafted dining set. Minor scratches on tabletop otherwise perfect.", "used", false, {}, { lat: -1.2864, lng: 36.8172 }),
  mkListing("l7", "seller-1", "fashion", "women", "Vintage Silk Blazer — Size M", 68, "Lagos",
    [IMG.fashion[0], IMG.fashion[1]],
    "Rare vintage blazer, dry-cleaned, mint condition.", "used", false, {}, { lat: 6.5099, lng: 3.3560 }),
  mkListing("l8", "seller-2", "pets", "adoption", "Golden Retriever Puppy — 3 months", 350, "Nairobi",
    [IMG.pets[0], IMG.pets[1]],
    "Vaccinated, dewormed, playful and friendly. Comes with starter kit.", "used", true, {}, { lat: -1.2760, lng: 36.8100 }),
  mkListing("l9", "seller-1", "hobbies", "books", "Rare 1st Edition Book Collection", 220, "Lagos",
    [IMG.hobbies[0], IMG.hobbies[1]],
    "Twelve first editions in near-mint condition. Serious collectors only.", "used", false, {}, { lat: 6.5320, lng: 3.3865 }),
  mkListing("l10", "seller-2", "jobs", "full", "Frontend Engineer (Remote) — $60-80k", 70000, "Remote",
    [IMG.jobs[0]],
    "React + TypeScript. 3+ yrs. Full remote, async-first team.", "new", false,
    { salary: "$60-80k", type: "Full-time" }),
  mkListing("l11", "seller-1", "services", "repairs", "Certified AC Repair — Same Day", 45, "Lagos",
    [IMG.services[0], IMG.services[1]],
    "Licensed HVAC. All brands. Free diagnostics for first-time customers.", "new", false, {}, { lat: 6.5011, lng: 3.3690 }),
  mkListing("l12", "seller-2", "fashion", "men", "Handmade Leather Jacket — Brown", 240, "Nairobi",
    [IMG.fashion[2], IMG.fashion[3]],
    "Genuine full-grain leather. Size L. Slight wear on cuffs.", "used", false, {}, { lat: -1.2900, lng: 36.8210 }),
  mkListing("l13", "seller-1", "hobbies", "sports", "Complete Tennis Racket Set", 95, "Lagos",
    [IMG.hobbies[2], IMG.hobbies[3]],
    "Two Wilson pro rackets, bag, and 30 balls. Barely used.", "used", false, {}, { lat: 6.5401, lng: 3.3855 }),
  mkListing("l14", "seller-2", "other", "misc", "Antique Brass Compass & Map Set", 55, "Nairobi",
    [IMG.other[0], IMG.other[1]],
    "Curated vintage explorer set. Great gift.", "used", false, {}, { lat: -1.2822, lng: 36.8250 }),
];

export const SEED_ADMIN: Admin = {
  id: "admin-1",
  name: "Oloo+ Admin",
  email: "admin@oloo.plus",
  passwordHash: "admin123", // plain in mock; Supabase handles hashing in prod
  role: "superadmin",
  createdAt: daysAgo(365),
};

export const SEED_REVIEWS: Review[] = [
  { id: "r1", sellerId: "seller-1", buyerId: "seller-2", listingId: "l1",
    rating: 5, comment: "Super smooth transaction. Car was exactly as described.",
    createdAt: daysAgo(30) },
  { id: "r2", sellerId: "seller-1", buyerId: "seller-2", listingId: "l3",
    rating: 5, comment: "Genuine seller, fast delivery.", createdAt: daysAgo(15) },
  { id: "r3", sellerId: "seller-2", buyerId: "seller-1", listingId: "l6",
    rating: 4, comment: "Nice furniture. Slight delay in pickup but resolved.",
    createdAt: daysAgo(10) },
];

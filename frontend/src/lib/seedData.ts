// Seed catalog + demo listings for mock mode.

import type { Admin, Category, Listing, Profile, PromoBanner, Review } from "./types";

export const CATEGORIES: Category[] = [
  {
    id: "embroidery-machine", slug: "embroidery-machine", name: "Embroidery Machine",
    icon: "construct", color: "#FBEED0", order: 1,
    subcategories: [],
    filterFields: [
      { key: "head", label: "Head", type: "dropdown", options: ["7", "11", "15", "19", "23", "27"], allowCustom: true },
      { key: "area", label: "Area", type: "dropdown", options: ["125", "250", "400"] },
      { key: "needle", label: "Needle", type: "dropdown", options: ["4", "6", "9", "12"], allowCustom: true },
      { key: "pantograph", label: "Pantograph", type: "dropdown", options: ["1250", "1300", "1350", "1400", "1450", "1500"] },
      { key: "beamSize", label: "Beam Size", type: "dropdown", options: ["180x180", "300x300", "400x300", "600x400", "400x400"], allowCustom: true },
      { key: "sequenceDevice", label: "Sequence Device", type: "dropdown", options: ["Single"] },
      { key: "coadingDevice", label: "Coading Device", type: "dropdown", options: ["Yes", "No"] },
      { key: "beadsDevice", label: "Beads Device", type: "dropdown", options: ["Yes", "No"] },
      { key: "speedRpm", label: "Speed (RPM)", type: "dropdown", options: ["700", "800", "900", "1000", "1100", "1200", "1300", "1400", "1500"] },
      { key: "motorType", label: "Motor Type", type: "dropdown", options: ["Single Servo", "Double Servo", "Triple Servo"] },
      { key: "smartCutter", label: "Smart Cutter", type: "dropdown", options: ["Yes", "No"] },
      { key: "autoOiling", label: "Auto Oiling", type: "dropdown", options: ["Yes", "No"] },
      { key: "model", label: "Model (Year)", type: "dropdown", options: ["2008-2012", "2012-2016", "2016-2020", "2020-2024"] },
      { key: "companyName", label: "Company Name", type: "text" },
    ],
  },
  {
    id: "hotfix-machine", slug: "hotfix-machine", name: "Hot Fix Machine",
    icon: "flame", color: "#F8E3E1", order: 2,
    subcategories: [],
    filterFields: [],
  },
  {
    id: "roll-polish-fusing-machine", slug: "roll-polish-fusing-machine", name: "Roll Polish / Fusing Machine",
    icon: "flame", color: "#F8E3E1", order: 3,
    subcategories: [],
    filterFields: [],
  },
  {
    id: "stitching-machine", slug: "stitching-machine", name: "Stitching Machine",
    icon: "cut", color: "#E1F0EC", order: 4,
    subcategories: [
      { id: "general", name: "Stitching Machine" },
      { id: "flatlock", name: "Flat Lock Machine" },
      { id: "overlock", name: "Overlock Machine" },
      { id: "other", name: "Other Machine" },
    ],
    filterFields: [],
  },
  {
    id: "other-machine", slug: "other-machine", name: "Other Machine",
    icon: "hardware-chip", color: "#EEF1F7", order: 5,
    subcategories: [],
    filterFields: [],
  },
  {
    id: "weaving-machine", slug: "weaving-machine", name: "Weaving Machine",
    icon: "grid", color: "#FBEED0", order: 6,
    subcategories: [
      { id: "power-looms", name: "Power Looms" },
      { id: "jacquard", name: "Jacquard Machine" },
      { id: "waterjet", name: "Waterjet Machine" },
      { id: "airjet", name: "Airjet Machine" },
      { id: "circular-knitting", name: "Circular Knitting Machine" },
    ],
    filterFields: [],
  },
  {
    id: "property", slug: "property", name: "Property",
    icon: "home", color: "#E1F0EC", order: 7,
    subcategories: [
      { id: "plots-land", name: "Plots & Land" },
      { id: "industrial", name: "Industrial" },
      { id: "shed", name: "Shed" },
      { id: "shop", name: "Shop" },
      { id: "godown", name: "Godown" },
    ],
    filterFields: [
      { key: "dealType", label: "Sell or Rent", type: "dropdown", options: ["Sell", "Rent"] },
      { key: "bhk", label: "BHK", type: "text" },
      { key: "furnishing", label: "Furnishing", type: "text" },
    ],
  },
  {
    id: "operator-labour", slug: "operator-labour", name: "Operator / Labour",
    icon: "people", color: "#FBEED0", order: 8,
    subcategories: [],
    filterFields: [
      { key: "experience", label: "Experience", type: "text" },
      { key: "skill", label: "Skill", type: "text" },
    ],
  },
  {
    id: "services", slug: "services", name: "Services",
    icon: "briefcase", color: "#EEF1F7", order: 9,
    subcategories: [
      { id: "transport", name: "Transport" },
      { id: "crane", name: "Crane" },
    ],
    filterFields: [],
  },
];

const IMG = {
  embroideryMachine: [
    "https://images.pexels.com/photos/6069112/pexels-photo-6069112.jpeg",
    "https://images.pexels.com/photos/4622434/pexels-photo-4622434.jpeg",
    "https://images.pexels.com/photos/6069552/pexels-photo-6069552.jpeg",
    "https://images.pexels.com/photos/4620844/pexels-photo-4620844.jpeg",
  ],
  hotfixMachine: [
    "https://images.pexels.com/photos/4622436/pexels-photo-4622436.jpeg",
    "https://images.pexels.com/photos/4622437/pexels-photo-4622437.jpeg",
  ],
  rollPolishFusing: [
    "https://images.pexels.com/photos/4622436/pexels-photo-4622436.jpeg",
    "https://images.pexels.com/photos/4622437/pexels-photo-4622437.jpeg",
  ],
  stitchingMachine: [
    "https://images.pexels.com/photos/6069115/pexels-photo-6069115.jpeg",
    "https://images.pexels.com/photos/3738088/pexels-photo-3738088.jpeg",
  ],
  otherMachine: [
    "https://images.pexels.com/photos/236709/pexels-photo-236709.jpeg",
    "https://images.pexels.com/photos/162568/textile-industry-machine-yarn-162568.jpeg",
  ],
  weavingMachine: [
    "https://images.pexels.com/photos/236709/pexels-photo-236709.jpeg",
    "https://images.pexels.com/photos/162568/textile-industry-machine-yarn-162568.jpeg",
  ],
  property: [
    "https://images.pexels.com/photos/18153132/pexels-photo-18153132.jpeg",
    "https://images.pexels.com/photos/9170385/pexels-photo-9170385.jpeg",
  ],
  operatorLabour: [
    "https://images.pexels.com/photos/8961127/pexels-photo-8961127.jpeg",
    "https://images.pexels.com/photos/8942991/pexels-photo-8942991.jpeg",
  ],
  services: [
    "https://images.pexels.com/photos/6169056/pexels-photo-6169056.jpeg",
    "https://images.pexels.com/photos/2199293/pexels-photo-2199293.jpeg",
  ],
  profiles: [
    "https://images.pexels.com/photos/10500054/pexels-photo-10500054.jpeg",
    "https://images.pexels.com/photos/10958667/pexels-photo-10958667.jpeg",
  ],
  banners: [
    "https://images.pexels.com/photos/6069112/pexels-photo-6069112.jpeg",
    "https://images.pexels.com/photos/162568/textile-industry-machine-yarn-162568.jpeg",
  ],
};

const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

// STEP 6 — sellers/listings switched from Lagos/Nairobi demo data to Indian
// cities. Picked Surat and Ludhiana since both are real textile/garment
// machinery hub cities in India — more representative than a generic
// metro for this specific marketplace.
export const SEED_SELLERS: Profile[] = [
  {
    id: "seller-1", name: "Amara Okafor", phone: "+919812345678", email: "amara@oloo.example",
    city: "Surat", photoUrl: IMG.profiles[0], isVerified: true, verificationStatus: "approved",
    rating: 4.8, ratingCount: 42, createdAt: daysAgo(240), isBanned: false, isSuspendedUntil: null,
  },
  {
    id: "seller-2", name: "Kenji Yamada", phone: "+919911223344", email: "kenji@oloo.example",
    city: "Ludhiana", photoUrl: IMG.profiles[1], isVerified: false, verificationStatus: "none",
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
  id, sellerId, categoryId, subcategoryId, title, price, currency: "INR",
  condition, photos, city, status: "active",
  lat: coords?.lat, lng: coords?.lng,
  viewCount: Math.floor(Math.random() * 500) + 20,
  favoriteCount: Math.floor(Math.random() * 30),
  chatCount: Math.floor(Math.random() * 12),
  customFields: custom, createdAt: daysAgo(Math.floor(Math.random() * 15) + 1),
  expiresAt: daysFromNow(30), isFeatured: featured,
  description,
});

// NOTE: currency switched USD -> INR and cities/prices switched to Indian
// cities/realistic Rupee figures this round. Pair with another mockDb.ts
// storage-key bump (v6 -> v7 already covers the new banners table — no
// further bump needed just for this price/city change since it doesn't
// alter ID/shape, only values within existing records... HOWEVER records
// merged from an old currency="USD" seed on a device that already hydrated
// will keep showing USD until they re-seed. If any tester's device is on an
// older key, do one more bump (v7 -> v8) to force a clean refresh here too.
export const SEED_LISTINGS: Listing[] = [
  mkListing("l1", "seller-1", "embroidery-machine", "", "Multi-Head Embroidery Machine — 15 Head", 1850000, "Surat",
    [IMG.embroideryMachine[0], IMG.embroideryMachine[1]],
    "Well maintained multi-head embroidery machine. Excellent working condition, all functions tested. Great for garment and textile businesses.",
    "used", true,
    {
      head: "15", area: "400", needle: "9", pantograph: "1400", beamSize: "600x400",
      sequenceDevice: "Single", coadingDevice: "Yes", beadsDevice: "Yes",
      speedRpm: "1000", motorType: "Double Servo", smartCutter: "Yes", autoOiling: "Yes",
      model: "2016-2020", companyName: "Tajima",
    },
    { lat: 21.1702, lng: 72.8311 }),
  mkListing("l2", "seller-2", "embroidery-machine", "", "Single Head Embroidery Machine — Compact", 350000, "Ludhiana",
    [IMG.embroideryMachine[2], IMG.embroideryMachine[3]],
    "Compact single-head embroidery machine, ideal for small workshops. Recently serviced.",
    "used", false,
    {
      head: "7", area: "250", needle: "6", pantograph: "1250", beamSize: "300x300",
      sequenceDevice: "Single", coadingDevice: "No", beadsDevice: "No",
      speedRpm: "800", motorType: "Single Servo", smartCutter: "No", autoOiling: "No",
      model: "2012-2016", companyName: "Barudan",
    },
    { lat: 30.9010, lng: 75.8573 }),
  mkListing("l3", "seller-1", "hotfix-machine", "", "Automatic Hot Fix Machine — Rhinestone Setting", 120000, "Surat",
    [IMG.hotfixMachine[0], IMG.hotfixMachine[1]],
    "Automatic hot fix rhinestone setting machine, barely used, comes with full accessory kit.",
    "used", true, {}, { lat: 21.1959, lng: 72.8302 }),
  mkListing("l4", "seller-2", "stitching-machine", "general", "Industrial Stitching Machine — Single Needle", 35000, "Ludhiana",
    [IMG.stitchingMachine[0], IMG.stitchingMachine[1]],
    "Heavy-duty industrial single-needle stitching machine. Runs smoothly, minor cosmetic wear.",
    "used", false, {}, { lat: 30.8768, lng: 75.8497 }),
  mkListing("l5", "seller-1", "property", "industrial", "Commercial Workshop Space — Udhna", 45000, "Surat",
    [IMG.property[0], IMG.property[1]],
    "Ground-floor commercial workshop space, suitable for textile/garment production. Rent per month, water + power inclusive.",
    "used", true, { dealType: "Rent", bhk: "N/A", furnishing: "Unfurnished" }, { lat: 21.1547, lng: 72.8394 }),
  mkListing("l6", "seller-2", "operator-labour", "", "Experienced Embroidery Machine Operator Available", 800, "Ludhiana",
    [IMG.operatorLabour[0], IMG.operatorLabour[1]],
    "8 years experience operating multi-head embroidery machines. Available for daily or contract work.",
    "used", false, { experience: "8 years", skill: "Embroidery Machine Operation" }, { lat: 30.9100, lng: 75.8573 }),
  mkListing("l7", "seller-1", "services", "transport", "Machine Transport Service — Citywide", 2000, "Surat",
    [IMG.services[0], IMG.services[1]],
    "Safe, insured transport for industrial machines. Loading/unloading equipment included.",
    "new", false, {}, { lat: 21.1702, lng: 72.8500 }),
  mkListing("l8", "seller-2", "services", "crane", "Crane Hire — Heavy Machine Lifting", 5000, "Ludhiana",
    [IMG.services[1], IMG.services[0]],
    "Crane hire for lifting and positioning heavy embroidery/stitching machines. Experienced operator included.",
    "new", true, {}, { lat: 30.9000, lng: 75.8300 }),
  mkListing("l9", "seller-1", "other-machine", "", "Textile Cutting Machine — Automatic", 150000, "Surat",
    [IMG.otherMachine[0], IMG.otherMachine[1]],
    "Automatic fabric cutting machine, well maintained, suitable for garment production lines.",
    "used", false, {}, { lat: 21.1900, lng: 72.8100 }),
  mkListing("l10", "seller-2", "roll-polish-fusing-machine", "", "Roll Polish / Fusing Machine — Well Maintained", 60000, "Ludhiana",
    [IMG.rollPolishFusing[1], IMG.rollPolishFusing[0]],
    "Roll polish / fusing machine for small-scale rhinestone and appliqué application work.",
    "used", false, {}),
  mkListing("l11", "seller-1", "stitching-machine", "overlock", "Overlock Stitching Machine — 5 Thread", 28000, "Surat",
    [IMG.stitchingMachine[1], IMG.stitchingMachine[0]],
    "5-thread overlock machine, ideal for finishing edges on garments. Good working condition.",
    "used", false, {}, { lat: 21.1600, lng: 72.8400 }),
  mkListing("l12", "seller-2", "property", "industrial", "Small Factory Unit for Sale — Industrial Area", 4500000, "Ludhiana",
    [IMG.property[1], IMG.property[0]],
    "Freehold factory unit, previously used for garment manufacturing. Power backup and loading bay included.",
    "used", false, { dealType: "Sell", bhk: "N/A", furnishing: "Unfurnished" }, { lat: 30.8900, lng: 75.8600 }),
  mkListing("l13", "seller-1", "operator-labour", "", "Skilled Tailor / Stitching Operator Available", 700, "Surat",
    [IMG.operatorLabour[1], IMG.operatorLabour[0]],
    "5 years experience on industrial stitching machines. Available immediately, flexible hours.",
    "used", false, { experience: "5 years", skill: "Stitching Machine Operation" }, { lat: 21.1750, lng: 72.8350 }),
  mkListing("l14", "seller-2", "other-machine", "", "Used Pressing/Ironing Machine", 32000, "Ludhiana",
    [IMG.otherMachine[1], IMG.otherMachine[0]],
    "Steam pressing machine for garment finishing, good working condition.",
    "used", false, {}, { lat: 30.9050, lng: 75.8450 }),
  mkListing("l15", "seller-1", "weaving-machine", "power-looms", "Power Loom — 4 Shuttle, Good Condition", 450000, "Surat",
    [IMG.weavingMachine[0], IMG.weavingMachine[1]],
    "Well maintained 4-shuttle power loom, running condition, suitable for commercial weaving.",
    "used", true, {}, { lat: 21.1650, lng: 72.8250 }),
  mkListing("l16", "seller-2", "property", "shop", "Retail Shop Space for Rent — Market Road", 35000, "Ludhiana",
    [IMG.property[0], IMG.property[1]],
    "Ground-floor retail shop, high footfall market road location. Ready to move in.",
    "used", false, { dealType: "Rent", bhk: "N/A", furnishing: "Unfurnished" }, { lat: 30.9080, lng: 75.8520 }),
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
    rating: 5, comment: "Machine was exactly as described. Smooth transaction.",
    createdAt: daysAgo(30) },
  { id: "r2", sellerId: "seller-1", buyerId: "seller-2", listingId: "l3",
    rating: 5, comment: "Genuine seller, fast delivery.", createdAt: daysAgo(15) },
  { id: "r3", sellerId: "seller-2", buyerId: "seller-1", listingId: "l6",
    rating: 4, comment: "Good operator, showed up on time and worked efficiently.",
    createdAt: daysAgo(10) },
];

// Sample home screen ad slider banners — admin can add/edit/remove real ones
// once the admin banners screen is built. linkTarget for "category" points
// at a Category.id from CATEGORIES above; for "listing" it points at a
// Listing.id from SEED_LISTINGS above.
export const SEED_BANNERS: PromoBanner[] = [
  {
    id: "banner-1",
    imageUrl: IMG.banners[0],
    title: "Explore Embroidery Machines",
    linkType: "category",
    linkTarget: "embroidery-machine",
    order: 1,
    isActive: true,
    createdAt: daysAgo(5),
    createdBy: "admin-1",
  },
  {
    id: "banner-2",
    imageUrl: IMG.banners[1],
    title: "Featured: Power Loom, Surat",
    linkType: "listing",
    linkTarget: "l15",
    order: 2,
    isActive: true,
    createdAt: daysAgo(3),
    createdBy: "admin-1",
  },
];
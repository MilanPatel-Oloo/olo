// Seed catalog + demo listings for mock mode.

import type { Admin, Category, Listing, Profile, Review } from "./types";

export const CATEGORIES: Category[] = [
  {
    id: "embroidery-machine", slug: "embroidery-machine", name: "Embroidery Machine",
    icon: "construct", color: "#FBEED0", order: 1,
    subcategories: [],
    filterFields: [
      { key: "head", label: "Head", type: "text" },
      { key: "area", label: "Area", type: "text" },
      { key: "needle", label: "Needle", type: "text" },
      { key: "sequence", label: "Sequence", type: "text" },
      { key: "coading", label: "Coading", type: "text" },
      { key: "pantographBeads", label: "Pantograph Beads", type: "text" },
      { key: "pantograph", label: "Pantograph", type: "text" },
      { key: "beam", label: "Beam", type: "text" },
      { key: "companyName", label: "Company Name", type: "text" },
      { key: "motor", label: "Motor", type: "text" },
      { key: "mfgYear", label: "Manufacturing Year", type: "number" },
      { key: "speed", label: "Speed", type: "text" },
      { key: "smartCutter", label: "Smart Cutter", type: "text" },
    ],
  },
  {
    id: "hotfix-machine", slug: "hotfix-machine", name: "Hot Fix Machine",
    icon: "flame", color: "#F8E3E1", order: 2,
    subcategories: [],
    filterFields: [
      { key: "brand", label: "Brand", type: "text" },
      { key: "mfgYear", label: "Manufacturing Year", type: "number" },
    ],
  },
  {
    id: "stitching-machine", slug: "stitching-machine", name: "Stitching Machine",
    icon: "cut", color: "#E1F0EC", order: 3,
    subcategories: [],
    filterFields: [
      { key: "brand", label: "Brand", type: "text" },
      { key: "mfgYear", label: "Manufacturing Year", type: "number" },
    ],
  },
  {
    id: "other-machine", slug: "other-machine", name: "Other Machine",
    icon: "hardware-chip", color: "#EEF1F7", order: 4,
    subcategories: [],
    filterFields: [
      { key: "brand", label: "Brand", type: "text" },
    ],
  },
  {
    id: "property", slug: "property", name: "Property",
    icon: "home", color: "#E1F0EC", order: 5,
    subcategories: [
      { id: "sell", name: "Sell" },
      { id: "rent", name: "Rent" },
    ],
    filterFields: [
      { key: "bhk", label: "BHK", type: "text" },
      { key: "furnishing", label: "Furnishing", type: "text" },
    ],
  },
  {
    id: "operator-labour", slug: "operator-labour", name: "Operator / Labour",
    icon: "people", color: "#FBEED0", order: 6,
    subcategories: [],
    filterFields: [
      { key: "experience", label: "Experience", type: "text" },
      { key: "skill", label: "Skill", type: "text" },
    ],
  },
  {
    id: "services", slug: "services", name: "Services",
    icon: "briefcase", color: "#EEF1F7", order: 7,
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
  stitchingMachine: [
    "https://images.pexels.com/photos/6069115/pexels-photo-6069115.jpeg",
    "https://images.pexels.com/photos/3738088/pexels-photo-3738088.jpeg",
  ],
  otherMachine: [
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
  mkListing("l1", "seller-1", "embroidery-machine", "", "Multi-Head Embroidery Machine — 15 Head", 18500, "Lagos",
    [IMG.embroideryMachine[0], IMG.embroideryMachine[1]],
    "Well maintained multi-head embroidery machine. Excellent working condition, all functions tested. Great for garment and textile businesses.",
    "used", true,
    {
      head: "15", area: "400", needle: "9", sequence: "12", coading: "Standard",
      pantographBeads: "Yes", pantograph: "Yes", beam: "Standard", companyName: "Tajima",
      motor: "AC Servo", mfgYear: "2019", speed: "1000 rpm", smartCutter: "Yes",
    },
    { lat: 6.5244, lng: 3.3792 }),
  mkListing("l2", "seller-2", "embroidery-machine", "", "Single Head Embroidery Machine — Compact", 7200, "Nairobi",
    [IMG.embroideryMachine[2], IMG.embroideryMachine[3]],
    "Compact single-head embroidery machine, ideal for small workshops. Recently serviced.",
    "used", false,
    {
      head: "1", area: "250", needle: "6", sequence: "9", coading: "Standard",
      pantographBeads: "No", pantograph: "No", beam: "Compact", companyName: "Barudan",
      motor: "Stepper", mfgYear: "2016", speed: "800 rpm", smartCutter: "No",
    },
    { lat: -1.2921, lng: 36.8219 }),
  mkListing("l3", "seller-1", "hotfix-machine", "", "Automatic Hot Fix Machine — Rhinestone Setting", 5400, "Lagos",
    [IMG.hotfixMachine[0], IMG.hotfixMachine[1]],
    "Automatic hot fix rhinestone setting machine, barely used, comes with full accessory kit.",
    "used", true, { brand: "Hotfix Pro", mfgYear: "2021" }, { lat: 6.4550, lng: 3.4023 }),
  mkListing("l4", "seller-2", "stitching-machine", "", "Industrial Stitching Machine — Single Needle", 950, "Nairobi",
    [IMG.stitchingMachine[0], IMG.stitchingMachine[1]],
    "Heavy-duty industrial single-needle stitching machine. Runs smoothly, minor cosmetic wear.",
    "used", false, { brand: "Juki", mfgYear: "2018" }, { lat: -1.3032, lng: 36.8073 }),
  mkListing("l5", "seller-1", "property", "rent", "Commercial Workshop Space — Ikoyi", 1400, "Lagos",
    [IMG.property[0], IMG.property[1]],
    "Ground-floor commercial workshop space, suitable for textile/garment production. Rent per month, water + power inclusive.",
    "used", true, { bhk: "N/A", furnishing: "Unfurnished" }, { lat: 6.4478, lng: 3.4315 }),
  mkListing("l6", "seller-2", "operator-labour", "", "Experienced Embroidery Machine Operator Available", 25, "Nairobi",
    [IMG.operatorLabour[0], IMG.operatorLabour[1]],
    "8 years experience operating multi-head embroidery machines. Available for daily or contract work.",
    "used", false, { experience: "8 years", skill: "Embroidery Machine Operation" }, { lat: -1.2864, lng: 36.8172 }),
  mkListing("l7", "seller-1", "services", "transport", "Machine Transport Service — Citywide", 60, "Lagos",
    [IMG.services[0], IMG.services[1]],
    "Safe, insured transport for industrial machines. Loading/unloading equipment included.",
    "new", false, {}, { lat: 6.5099, lng: 3.3560 }),
  mkListing("l8", "seller-2", "services", "crane", "Crane Hire — Heavy Machine Lifting", 150, "Nairobi",
    [IMG.services[1], IMG.services[0]],
    "Crane hire for lifting and positioning heavy embroidery/stitching machines. Experienced operator included.",
    "new", true, {}, { lat: -1.2760, lng: 36.8100 }),
  mkListing("l9", "seller-1", "other-machine", "", "Textile Cutting Machine — Automatic", 3800, "Lagos",
    [IMG.otherMachine[0], IMG.otherMachine[1]],
    "Automatic fabric cutting machine, well maintained, suitable for garment production lines.",
    "used", false, { brand: "Generic" }, { lat: 6.5320, lng: 3.3865 }),
  mkListing("l10", "seller-2", "hotfix-machine", "", "Manual Hot Fix Setting Machine", 1800, "Nairobi",
    [IMG.hotfixMachine[1], IMG.hotfixMachine[0]],
    "Manual hot fix machine for small-scale rhinestone application work.",
    "used", false, { brand: "Generic", mfgYear: "2015" }),
  mkListing("l11", "seller-1", "stitching-machine", "", "Overlock Stitching Machine — 5 Thread", 700, "Lagos",
    [IMG.stitchingMachine[1], IMG.stitchingMachine[0]],
    "5-thread overlock machine, ideal for finishing edges on garments. Good working condition.",
    "used", false, { brand: "Brother", mfgYear: "2017" }, { lat: 6.5011, lng: 3.3690 }),
  mkListing("l12", "seller-2", "property", "sell", "Small Factory Unit for Sale — Industrial Area", 45000, "Nairobi",
    [IMG.property[1], IMG.property[0]],
    "Freehold factory unit, previously used for garment manufacturing. Power backup and loading bay included.",
    "used", false, { bhk: "N/A", furnishing: "Unfurnished" }, { lat: -1.2900, lng: 36.8210 }),
  mkListing("l13", "seller-1", "operator-labour", "", "Skilled Tailor / Stitching Operator Available", 20, "Lagos",
    [IMG.operatorLabour[1], IMG.operatorLabour[0]],
    "5 years experience on industrial stitching machines. Available immediately, flexible hours.",
    "used", false, { experience: "5 years", skill: "Stitching Machine Operation" }, { lat: 6.5401, lng: 3.3855 }),
  mkListing("l14", "seller-2", "other-machine", "", "Used Pressing/Ironing Machine", 900, "Nairobi",
    [IMG.otherMachine[1], IMG.otherMachine[0]],
    "Steam pressing machine for garment finishing, good working condition.",
    "used", false, { brand: "Generic" }, { lat: -1.2822, lng: 36.8250 }),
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
// Static Indian city list for the location picker and map search/recenter.
// Full Gujarat coverage (client's core market) + major India-wide metros +
// known textile/garment-machinery hub cities outside Gujarat.
//
// Coordinates are approximate city-center values, sourced from general
// public knowledge — good enough for map re-centering, not survey-accurate.
// NOTE: this is still a static list, not live geocoding — searching finds
// one of these ~55 fixed cities, it doesn't look up arbitrary addresses or
// pincodes. Real address/pincode-level search (like Google Maps' "drop a
// pin, get an address") needs the Google Places/Geocoding API, which
// requires a Google Cloud account with billing enabled — a separate, later
// upgrade once that's set up.

export type IndianCity = { name: string; state: string; lat: number; lng: number };

export const INDIAN_CITIES: IndianCity[] = [
  // ---- Gujarat (full coverage — client's core market) ----
  { name: "Ahmedabad", state: "Gujarat", lat: 23.0225, lng: 72.5714 },
  { name: "Surat", state: "Gujarat", lat: 21.1702, lng: 72.8311 },
  { name: "Vadodara", state: "Gujarat", lat: 22.3072, lng: 73.1812 },
  { name: "Rajkot", state: "Gujarat", lat: 22.3039, lng: 70.8022 },
  { name: "Bhavnagar", state: "Gujarat", lat: 21.7645, lng: 72.1519 },
  { name: "Jamnagar", state: "Gujarat", lat: 22.4707, lng: 70.0577 },
  { name: "Junagadh", state: "Gujarat", lat: 21.5222, lng: 70.4579 },
  { name: "Gandhinagar", state: "Gujarat", lat: 23.2156, lng: 72.6369 },
  { name: "Anand", state: "Gujarat", lat: 22.5645, lng: 72.9289 },
  { name: "Nadiad", state: "Gujarat", lat: 22.6939, lng: 72.8615 },
  { name: "Morbi", state: "Gujarat", lat: 22.8173, lng: 70.8378 },
  { name: "Mehsana", state: "Gujarat", lat: 23.5880, lng: 72.3693 },
  { name: "Bharuch", state: "Gujarat", lat: 21.7051, lng: 72.9959 },
  { name: "Vapi", state: "Gujarat", lat: 20.3711, lng: 72.9047 },
  { name: "Navsari", state: "Gujarat", lat: 20.9463, lng: 72.9270 },
  { name: "Valsad", state: "Gujarat", lat: 20.5992, lng: 72.9342 },
  { name: "Porbandar", state: "Gujarat", lat: 21.6417, lng: 69.6293 },
  { name: "Godhra", state: "Gujarat", lat: 22.7788, lng: 73.6143 },
  { name: "Patan", state: "Gujarat", lat: 23.8500, lng: 72.1266 },
  { name: "Palanpur", state: "Gujarat", lat: 24.1722, lng: 72.4383 },
  { name: "Veraval", state: "Gujarat", lat: 20.9159, lng: 70.3629 },
  { name: "Amreli", state: "Gujarat", lat: 21.6032, lng: 71.2222 },
  { name: "Botad", state: "Gujarat", lat: 22.1704, lng: 71.6683 },
  { name: "Surendranagar", state: "Gujarat", lat: 22.7196, lng: 71.6369 },
  { name: "Dahod", state: "Gujarat", lat: 22.8344, lng: 74.2593 },
  { name: "Ankleshwar", state: "Gujarat", lat: 21.6266, lng: 73.0100 },
  { name: "Gandhidham", state: "Gujarat", lat: 23.0753, lng: 70.1337 },
  { name: "Bhuj", state: "Gujarat", lat: 23.2420, lng: 69.6669 },

  // ---- Major India-wide metros ----
  { name: "Mumbai", state: "Maharashtra", lat: 19.0760, lng: 72.8777 },
  { name: "Delhi", state: "Delhi", lat: 28.7041, lng: 77.1025 },
  { name: "Bengaluru", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { name: "Hyderabad", state: "Telangana", lat: 17.3850, lng: 78.4867 },
  { name: "Chennai", state: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
  { name: "Kolkata", state: "West Bengal", lat: 22.5726, lng: 88.3639 },
  { name: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567 },
  { name: "Jaipur", state: "Rajasthan", lat: 26.9124, lng: 75.7873 },
  { name: "Lucknow", state: "Uttar Pradesh", lat: 26.8467, lng: 80.9462 },
  { name: "Chandigarh", state: "Chandigarh", lat: 30.7333, lng: 76.7794 },
  { name: "Indore", state: "Madhya Pradesh", lat: 22.7196, lng: 75.8577 },
  { name: "Bhopal", state: "Madhya Pradesh", lat: 23.2599, lng: 77.4126 },
  { name: "Nagpur", state: "Maharashtra", lat: 21.1458, lng: 79.0882 },
  { name: "Kochi", state: "Kerala", lat: 9.9312, lng: 76.2673 },

  // ---- Textile / garment-machinery hub cities outside Gujarat ----
  { name: "Ludhiana", state: "Punjab", lat: 30.9010, lng: 75.8573 },
  { name: "Amritsar", state: "Punjab", lat: 31.6340, lng: 74.8723 },
  { name: "Tirupur", state: "Tamil Nadu", lat: 11.1085, lng: 77.3411 },
  { name: "Coimbatore", state: "Tamil Nadu", lat: 11.0168, lng: 76.9558 },
  { name: "Erode", state: "Tamil Nadu", lat: 11.3410, lng: 77.7172 },
  { name: "Panipat", state: "Haryana", lat: 29.3909, lng: 76.9635 },
  { name: "Bhilwara", state: "Rajasthan", lat: 25.3407, lng: 74.6313 },
  { name: "Bhiwandi", state: "Maharashtra", lat: 19.3002, lng: 73.0629 },
  { name: "Ichalkaranji", state: "Maharashtra", lat: 16.6910, lng: 74.4602 },
  { name: "Kanpur", state: "Uttar Pradesh", lat: 26.4499, lng: 80.3319 },
  { name: "Noida", state: "Uttar Pradesh", lat: 28.5355, lng: 77.3910 },
  { name: "Gurugram", state: "Haryana", lat: 28.4595, lng: 77.0266 },
];

// Simple case-insensitive substring search across city name and state,
// so typing "gu" matches both "Gujarat"-state cities and e.g. "Gurugram".
export function searchIndianCities(query: string): IndianCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return INDIAN_CITIES;
  return INDIAN_CITIES.filter(
    (c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q),
  );
}

// Rough geographic center of India — used as the map's default view when no
// listings have coordinates and no city has been searched yet.
export const INDIA_CENTER = { lat: 22.9734, lng: 78.6569 };
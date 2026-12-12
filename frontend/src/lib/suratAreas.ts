// Surat areas for the signup / location pickers (the app serves Surat only
// for now). Stored on profiles as "<Area>, Surat". Coordinates are
// approximate area centres — fine for map centring, not survey-accurate.

export type SuratArea = { name: string; zone: string; lat: number; lng: number };

export const SURAT_AREAS: SuratArea[] = [
  // West
  { name: "Adajan", zone: "West Surat", lat: 21.1959, lng: 72.7933 },
  { name: "Pal", zone: "West Surat", lat: 21.2010, lng: 72.7650 },
  { name: "Palanpur", zone: "West Surat", lat: 21.2085, lng: 72.7720 },
  { name: "Rander", zone: "West Surat", lat: 21.2190, lng: 72.7900 },
  { name: "Jahangirpura", zone: "West Surat", lat: 21.2340, lng: 72.7820 },
  { name: "Vesu", zone: "South-West Surat", lat: 21.1418, lng: 72.7709 },
  { name: "Piplod", zone: "South-West Surat", lat: 21.1590, lng: 72.7740 },
  { name: "City Light", zone: "South-West Surat", lat: 21.1500, lng: 72.7930 },
  { name: "Althan", zone: "South-West Surat", lat: 21.1460, lng: 72.8040 },
  { name: "Bhatar", zone: "South-West Surat", lat: 21.1600, lng: 72.8130 },
  { name: "Athwa", zone: "South-West Surat", lat: 21.1780, lng: 72.8040 },
  { name: "Ghod Dod Road", zone: "South-West Surat", lat: 21.1735, lng: 72.8130 },
  { name: "Dumas", zone: "South-West Surat", lat: 21.0800, lng: 72.7100 },
  { name: "Magdalla", zone: "South-West Surat", lat: 21.1260, lng: 72.7360 },
  // Central
  { name: "Chowk Bazaar", zone: "Central Surat", lat: 21.1960, lng: 72.8220 },
  { name: "Nanpura", zone: "Central Surat", lat: 21.1880, lng: 72.8150 },
  { name: "Majura Gate", zone: "Central Surat", lat: 21.1810, lng: 72.8200 },
  { name: "Rustampura", zone: "Central Surat", lat: 21.1910, lng: 72.8300 },
  { name: "Salabatpura", zone: "Central Surat", lat: 21.1950, lng: 72.8380 },
  { name: "Ring Road", zone: "Central Surat", lat: 21.1900, lng: 72.8350 },
  { name: "Lal Darwaja", zone: "Central Surat", lat: 21.2050, lng: 72.8360 },
  // North
  { name: "Katargam", zone: "North Surat", lat: 21.2290, lng: 72.8270 },
  { name: "Ved Road", zone: "North Surat", lat: 21.2200, lng: 72.8150 },
  { name: "Amroli", zone: "North Surat", lat: 21.2510, lng: 72.8390 },
  { name: "Kosad", zone: "North Surat", lat: 21.2640, lng: 72.8540 },
  // East
  { name: "Varachha", zone: "East Surat", lat: 21.2100, lng: 72.8550 },
  { name: "Mota Varachha", zone: "East Surat", lat: 21.2380, lng: 72.8800 },
  { name: "Kapodra", zone: "East Surat", lat: 21.2160, lng: 72.8670 },
  { name: "Puna", zone: "East Surat", lat: 21.2040, lng: 72.8650 },
  { name: "Sarthana", zone: "East Surat", lat: 21.2230, lng: 72.8890 },
  { name: "Parvat Patiya", zone: "East Surat", lat: 21.1820, lng: 72.8700 },
  { name: "Limbayat", zone: "East Surat", lat: 21.1720, lng: 72.8660 },
  { name: "Godadara", zone: "East Surat", lat: 21.1600, lng: 72.8700 },
  { name: "Dindoli", zone: "East Surat", lat: 21.1430, lng: 72.8770 },
  // South / industrial
  { name: "Udhna", zone: "South Surat", lat: 21.1650, lng: 72.8460 },
  { name: "Khatodara", zone: "South Surat", lat: 21.1650, lng: 72.8330 },
  { name: "Bamroli", zone: "South Surat", lat: 21.1400, lng: 72.8350 },
  { name: "Pandesara GIDC", zone: "South Surat", lat: 21.1430, lng: 72.8500 },
  { name: "Bhestan", zone: "South Surat", lat: 21.1240, lng: 72.8560 },
  { name: "Sachin GIDC", zone: "South Surat", lat: 21.0853, lng: 72.8828 },
  { name: "Hazira", zone: "South Surat", lat: 21.1100, lng: 72.6400 },
  { name: "Ichchhapor", zone: "South Surat", lat: 21.1500, lng: 72.6600 },
  // Outskirts
  { name: "Kadodara", zone: "Surat outskirts", lat: 21.1700, lng: 72.9580 },
  { name: "Kamrej", zone: "Surat outskirts", lat: 21.2700, lng: 72.9570 },
  { name: "Palsana", zone: "Surat outskirts", lat: 21.0800, lng: 72.9900 },
  { name: "Olpad", zone: "Surat outskirts", lat: 21.3360, lng: 72.7510 },
];

export const areaLabel = (a: Pick<SuratArea, "name">) => `${a.name}, Surat`;

// Straight-line distance in km between two coordinates (haversine).
function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// Someone farther than this from every listed area is treated as outside Surat.
export const MAX_AREA_DISTANCE_KM = 8;

// The listed area closest to a GPS position, or null when the position is
// outside Surat (farther than MAX_AREA_DISTANCE_KM from every area).
export function nearestSuratArea(lat: number, lng: number): SuratArea | null {
  let best: SuratArea | null = null;
  let bestKm = Infinity;
  for (const a of SURAT_AREAS) {
    const km = distanceKm(lat, lng, a.lat, a.lng);
    if (km < bestKm) { bestKm = km; best = a; }
  }
  return bestKm <= MAX_AREA_DISTANCE_KM ? best : null;
}

export function searchSuratAreas(query: string): SuratArea[] {
  const q = query.trim().toLowerCase();
  const list = [...SURAT_AREAS].sort((a, b) => a.name.localeCompare(b.name));
  if (!q) return list;
  return list.filter((a) => a.name.toLowerCase().includes(q) || a.zone.toLowerCase().includes(q));
}

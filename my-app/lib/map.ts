import {
  BookOpen,
  Cross,
  GraduationCap,
  Landmark,
  MoonStar,
  Pill,
  ShoppingBasket,
  Store,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

/*
 * Map helpers shared by the listing page map and the "drop a pin" picker.
 * Tiles come from OpenFreeMap (free, no API key, OpenStreetMap data). Nearby
 * places are read from the "poi" layer of those same tiles, so no other
 * service is called.
 */

export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
export const NEARBY_RADIUS_M = 1000;
// Vector tiles below zoom 14 leave out smaller places, so nearby places are read at 14+.
export const NEARBY_ZOOM = 14;

export type LatLng = { lat: number; lng: number };

export type NearbyKind =
  | "MOSQUE"
  | "SCHOOL"
  | "UNIVERSITY"
  | "MARKET"
  | "SHOP"
  | "HOSPITAL"
  | "PHARMACY"
  | "RESTAURANT"
  | "BANK";

export interface NearbyPlace {
  kind: NearbyKind;
  name?: string;
  lat: number;
  lng: number;
  distanceM: number;
}

// Colour (for map dots and chips) and icon per kind. Order = order of the chips.
export const NEARBY_KINDS: { kind: NearbyKind; color: string; icon: LucideIcon }[] = [
  { kind: "MOSQUE", color: "#0F766E", icon: MoonStar },
  { kind: "SCHOOL", color: "#2563EB", icon: BookOpen },
  { kind: "UNIVERSITY", color: "#7C3AED", icon: GraduationCap },
  { kind: "MARKET", color: "#EA580C", icon: ShoppingBasket },
  { kind: "SHOP", color: "#DB2777", icon: Store },
  { kind: "HOSPITAL", color: "#DC2626", icon: Cross },
  { kind: "PHARMACY", color: "#16A34A", icon: Pill },
  { kind: "RESTAURANT", color: "#B45309", icon: UtensilsCrossed },
  { kind: "BANK", color: "#475569", icon: Landmark },
];

export const NEARBY_COLOR = Object.fromEntries(NEARBY_KINDS.map((k) => [k.kind, k.color])) as Record<NearbyKind, string>;

const SHOP_CLASSES = new Set([
  "shop",
  "grocery",
  "clothing_store",
  "jewelry",
  "hardware",
  "furniture",
  "mobile_phone",
  "bakery",
  "butcher",
  "beauty",
  "books",
  "electronics",
  "shoes",
  "gift",
  "stationery",
  "toys",
  "optician",
  "laundry",
]);

/** Sorts an OpenMapTiles "poi" feature (class/subclass) into one of our kinds. */
export function nearbyKindOf(cls: string | undefined, subclass: string | undefined): NearbyKind | null {
  // Nearly every place of worship in Somalia is a mosque.
  if (cls === "place_of_worship") return "MOSQUE";
  if (subclass === "marketplace") return "MARKET";
  if (cls === "college" || subclass === "university") return "UNIVERSITY";
  if (cls === "school" || subclass === "kindergarten") return "SCHOOL";
  if (cls === "hospital" || subclass === "clinic" || subclass === "doctors") return "HOSPITAL";
  if (cls === "pharmacy" || subclass === "chemist") return "PHARMACY";
  if (cls === "restaurant" || cls === "cafe" || cls === "fast_food" || cls === "ice_cream") return "RESTAURANT";
  if (cls === "bank" || subclass === "bureau_de_change" || subclass === "money_transfer") return "BANK";
  if (cls && SHOP_CLASSES.has(cls)) return "SHOP";
  return null;
}

/** Straight-line distance in metres. */
export function distanceMetres(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** About 80 m a minute on foot. */
export function walkingMinutes(distanceM: number): number {
  return Math.max(1, Math.round(distanceM / 80));
}

/** "350 m" / "1.2 km". */
export function formatDistance(distanceM: number): string {
  if (distanceM < 1000) return `${Math.round(distanceM / 10) * 10} m`;
  const km = distanceM / 1000;
  return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
}

/** A circle of `radiusM` metres around `center`, as a GeoJSON ring for a line layer. */
export function circleFeature(center: LatLng, radiusM: number, steps = 96): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const latRad = (center.lat * Math.PI) / 180;
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos(latRad));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    coords.push([center.lng + dLng * Math.cos(a), center.lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [coords] } };
}

/** Point `radiusM` metres due north of `center` (where the circle labels go). */
export function northOf(center: LatLng, radiusM: number): LatLng {
  return { lat: center.lat + radiusM / 111_320, lng: center.lng };
}

/** Opens Google Maps with a pin on exactly this spot, on any phone. */
export function pinUrl(point: LatLng): string {
  return `https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}`;
}

export function directionsUrl(point: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
}

// Starting view for the pin picker. Approximate centres of the starting cities;
// admin-added cities fall back to a view of the whole country.
const CITY_CENTERS: Record<string, LatLng> = {
  mogadishu: { lat: 2.0469, lng: 45.3182 },
  afgooye: { lat: 2.1381, lng: 45.1212 },
  baidoa: { lat: 3.1136, lng: 43.6498 },
  balcad: { lat: 2.359, lng: 45.387 },
  beledweyne: { lat: 4.7358, lng: 45.2036 },
  berbera: { lat: 10.4396, lng: 45.0143 },
  borama: { lat: 9.9361, lng: 43.1828 },
  bosaso: { lat: 11.2842, lng: 49.1816 },
  burao: { lat: 9.5221, lng: 45.5336 },
  dhusamareb: { lat: 5.535, lng: 46.386 },
  erigavo: { lat: 10.6162, lng: 47.368 },
  galkayo: { lat: 6.7697, lng: 47.4308 },
  garowe: { lat: 8.4054, lng: 48.4845 },
  hargeisa: { lat: 9.56, lng: 44.065 },
  jowhar: { lat: 2.7809, lng: 45.5005 },
  kismayo: { lat: -0.3582, lng: 42.5454 },
  "las anod": { lat: 8.4774, lng: 47.3597 },
  marka: { lat: 1.7159, lng: 44.7717 },
};

export const SOMALIA_VIEW = { center: { lat: 5.5, lng: 46.2 }, zoom: 4.6 };

export function cityView(city: string | undefined): { center: LatLng; zoom: number } {
  const center = city ? CITY_CENTERS[city.trim().toLowerCase()] : undefined;
  return center ? { center, zoom: 13 } : SOMALIA_VIEW;
}

// Same box the backend checks.
export const SOMALIA_BOUNDS = { minLat: -2, maxLat: 12.5, minLng: 40.5, maxLng: 51.5 };
export function insideSomalia(p: LatLng): boolean {
  const b = SOMALIA_BOUNDS;
  return p.lat >= b.minLat && p.lat <= b.maxLat && p.lng >= b.minLng && p.lng <= b.maxLng;
}

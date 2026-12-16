export type ShopTypeId = 'kirana' | 'sweet_shop' | 'apparel' | 'hardware' | 'pharmacy';
export type CompetitionTier = 'Low' | 'Medium' | 'High';
export type DensityLabel = 'Quiet Area' | 'Medium Crowd' | 'High Crowd';
export type UrbanTier = 'Metro / Tier-1' | 'Tier-2 City' | 'Town' | 'Rural / Outer';
export type AreaArchetype =
  | 'Main Market'
  | 'Residential Colony'
  | 'Near College / Office'
  | 'Hospital / Transit Zone'
  | 'Local Town';

export interface CompetitorPin {
  name: string;
  lat: number;
  lng: number;
}

export interface FootfallMagnet {
  label: string;
  count: number;
}

export interface LocationProfile {
  lat: number;
  lng: number;
  neighborhood: string;
  city: string;
  district: string;
  state: string;
  postcode: string;
  urban_tier: UrbanTier;
  competition: CompetitionTier;
  competitor_count: number;
  competitor_pins: CompetitorPin[];
  density_score: number;
  density_label: DensityLabel;
  area_archetype: AreaArchetype;
  magnets: FootfallMagnet[];
  scan_source: 'Live Map Scan' | 'Area Estimate';
  scanned_at: string;
}

export const CATEGORY_OVERPASS_FILTERS: Record<ShopTypeId, string[]> = {
  kirana: ['nwr["shop"~"^(convenience|supermarket|general|grocery|department_store)$"](around:1000,{lat},{lng});'],
  sweet_shop: [
    'nwr["shop"~"^(confectionery|bakery|pastry)$"](around:1000,{lat},{lng});',
    'nwr["amenity"~"^(cafe|fast_food|ice_cream)$"](around:1000,{lat},{lng});',
  ],
  apparel: ['nwr["shop"~"^(clothes|shoes|boutique|fashion|tailor)$"](around:1000,{lat},{lng});'],
  hardware: ['nwr["shop"~"^(hardware|doityourself|paint|electrical|plumbing|trade)$"](around:1000,{lat},{lng});'],
  pharmacy: [
    'nwr["amenity"="pharmacy"](around:1000,{lat},{lng});',
    'nwr["shop"~"^(chemist|medical_supply)$"](around:1000,{lat},{lng});',
  ],
};

const METRO_CITIES = new Set([
  'mumbai',
  'delhi',
  'new delhi',
  'bengaluru',
  'bangalore',
  'hyderabad',
  'chennai',
  'kolkata',
  'pune',
  'ahmedabad',
  'jaipur',
  'surat',
  'lucknow',
  'kanpur',
  'nagpur',
  'indore',
  'thane',
  'bhopal',
  'visakhapatnam',
  'patna',
  'vadodara',
  'ghaziabad',
  'ludhiana',
  'kochi',
  'chandigarh',
  'gurugram',
  'noida',
]);

const TIER_BASELINES: Record<UrbanTier, number> = {
  'Metro / Tier-1': 85,
  'Tier-2 City': 62,
  Town: 45,
  'Rural / Outer': 22,
};

export function buildLocationCacheKey(lat: number, lng: number, shopType: ShopTypeId): string {
  return `dukaansim_loc_v1_${lat.toFixed(3)}_${lng.toFixed(3)}_${shopType}`;
}

export function buildOverpassQuery(lat: number, lng: number, shopType: ShopTypeId): string {
  const filters = CATEGORY_OVERPASS_FILTERS[shopType] || CATEGORY_OVERPASS_FILTERS.kirana;
  const competitorLines = filters
    .map((tpl) => tpl.replaceAll('{lat}', lat.toFixed(6)).replaceAll('{lng}', lng.toFixed(6)))
    .join('\n  ');

  const latStr = lat.toFixed(6);
  const lngStr = lng.toFixed(6);

  return `
[out:json][timeout:8];
(
  ${competitorLines}
  nwr["shop"](around:500,${latStr},${lngStr});
  nwr["amenity"~"^(school|college|university|hospital|clinic|bus_station|marketplace|bank)$"](around:500,${latStr},${lngStr});
  nwr["railway"~"^(station|subway_entrance)$"](around:500,${latStr},${lngStr});
  way["building"](around:500,${latStr},${lngStr});
  way["highway"](around:500,${latStr},${lngStr});
);
out center tags;
`.trim();
}

export function computeCompetitionTier(competitorCount: number): CompetitionTier {
  if (competitorCount <= 2) return 'Low';
  if (competitorCount <= 6) return 'Medium';
  return 'High';
}

export function computeDensityScore({
  buildings500m,
  roads500m,
  pois500m,
  urbanTier,
}: {
  buildings500m: number;
  roads500m: number;
  pois500m: number;
  urbanTier: UrbanTier;
}): { density_score: number; density_label: DensityLabel } {
  const bNorm = Math.min(1, Math.max(0, buildings500m) / 160);
  const rNorm = Math.min(1, Math.max(0, roads500m) / 45);
  const pNorm = Math.min(1, Math.max(0, pois500m) / 35);
  const overpassScore = (bNorm * 0.4 + rNorm * 0.3 + pNorm * 0.3) * 100;
  const tierBaseline = TIER_BASELINES[urbanTier] ?? 55;

  const score = Math.round(0.65 * overpassScore + 0.35 * tierBaseline);
  const density_label: DensityLabel =
    score < 35 ? 'Quiet Area' : score < 70 ? 'Medium Crowd' : 'High Crowd';

  return { density_score: Math.max(5, Math.min(99, score)), density_label };
}

export function classifyAreaArchetype({
  pois500m,
  buildings500m,
  schools,
  hospitals,
  transit,
  marketsBanks,
  urbanTier,
}: {
  pois500m: number;
  buildings500m: number;
  schools: number;
  hospitals: number;
  transit: number;
  marketsBanks: number;
  urbanTier: UrbanTier;
}): AreaArchetype {
  if (hospitals >= 2 || (hospitals >= 1 && transit >= 1)) {
    return 'Hospital / Transit Zone';
  }
  if (schools >= 2 || (schools >= 1 && pois500m < 15)) {
    return 'Near College / Office';
  }
  if (marketsBanks >= 2 || pois500m >= 18) {
    return 'Main Market';
  }
  if (urbanTier === 'Town' || urbanTier === 'Rural / Outer') {
    return 'Local Town';
  }
  if (buildings500m >= 15 || urbanTier === 'Metro / Tier-1' || urbanTier === 'Tier-2 City') {
    return 'Residential Colony';
  }
  return 'Local Town';
}

export function classifyUrbanTier(nominatim: {
  address?: Record<string, string>;
  addresstype?: string;
  type?: string;
  place_rank?: number;
}): UrbanTier {
  const addr = nominatim?.address || {};
  const cityRaw = (addr.city || addr.town || addr.state_district || '').toLowerCase().trim();
  const addrType = (nominatim?.addresstype || nominatim?.type || '').toLowerCase();

  if (METRO_CITIES.has(cityRaw) || addrType === 'suburb' && METRO_CITIES.has((addr.city || '').toLowerCase())) {
    return 'Metro / Tier-1';
  }
  if (addr.city || addrType === 'city' || (nominatim?.place_rank && nominatim.place_rank <= 16)) {
    return 'Tier-2 City';
  }
  if (addr.town || addrType === 'town' || addr.suburb) {
    return 'Town';
  }
  return 'Rural / Outer';
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchesCompetitor(tags: Record<string, string>, shopType: ShopTypeId): boolean {
  const shop = tags.shop || '';
  const amenity = tags.amenity || '';
  if (shopType === 'kirana') {
    return /^(convenience|supermarket|general|grocery|department_store)$/.test(shop);
  }
  if (shopType === 'sweet_shop') {
    return (
      /^(confectionery|bakery|pastry)$/.test(shop) ||
      /^(cafe|fast_food|ice_cream)$/.test(amenity)
    );
  }
  if (shopType === 'apparel') {
    return /^(clothes|shoes|boutique|fashion|tailor)$/.test(shop);
  }
  if (shopType === 'hardware') {
    return /^(hardware|doityourself|paint|electrical|plumbing|trade)$/.test(shop);
  }
  if (shopType === 'pharmacy') {
    return amenity === 'pharmacy' || /^(chemist|medical_supply)$/.test(shop);
  }
  return false;
}

export interface OverpassElement {
  id: number;
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export function parseOverpassElements(
  elements: OverpassElement[],
  centerLat: number,
  centerLng: number,
  shopType: ShopTypeId
) {
  const seenCompetitors = new Set<string>();
  const competitorPins: CompetitorPin[] = [];
  let buildings500m = 0;
  let roads500m = 0;
  let pois500m = 0;
  let schools = 0;
  let hospitals = 0;
  let transit = 0;
  let marketsBanks = 0;

  for (const el of elements || []) {
    const tags = el.tags || {};
    const elLat = el.lat ?? el.center?.lat;
    const elLng = el.lon ?? el.center?.lon;
    if (elLat === undefined || elLng === undefined) continue;

    const dist = haversineMeters(centerLat, centerLng, elLat, elLng);

    if (matchesCompetitor(tags, shopType) && dist <= 1050) {
      const key = `${el.type}-${el.id}`;
      if (!seenCompetitors.has(key)) {
        seenCompetitors.add(key);
        competitorPins.push({
          name: tags.name || 'Nearby Competitor',
          lat: elLat,
          lng: elLng,
        });
      }
    }

    if (dist <= 550) {
      if (tags.building) buildings500m += 1;
      if (tags.highway) roads500m += 1;
      if (tags.shop || tags.amenity) pois500m += 1;

      const amenity = tags.amenity || '';
      const railway = tags.railway || '';
      if (/^(school|college|university)$/.test(amenity)) schools += 1;
      if (/^(hospital|clinic)$/.test(amenity)) hospitals += 1;
      if (amenity === 'bus_station' || /^(station|subway_entrance)$/.test(railway)) transit += 1;
      if (/^(marketplace|bank)$/.test(amenity)) marketsBanks += 1;
    }
  }

  const magnets: FootfallMagnet[] = [];
  if (schools > 0) magnets.push({ label: schools === 1 ? '1 School' : `${schools} Schools`, count: schools });
  if (hospitals > 0) magnets.push({ label: hospitals === 1 ? '1 Hospital' : `${hospitals} Hospitals`, count: hospitals });
  if (transit > 0) magnets.push({ label: transit === 1 ? '1 Transit Hub' : `${transit} Transit Hubs`, count: transit });
  if (marketsBanks > 0) magnets.push({ label: marketsBanks === 1 ? '1 Market/Bank' : `${marketsBanks} Markets/Banks`, count: marketsBanks });

  return {
    competitorPins,
    competitorCount: competitorPins.length,
    buildings500m,
    roads500m,
    pois500m,
    schools,
    hospitals,
    transit,
    marketsBanks,
    magnets,
  };
}

export async function captureCurrentPosition(): Promise<{ lat: number; lng: number }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('GPS is not supported on this device. Enter your PIN or street address instead.');
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (err) => {
        if (err.code === 1) {
          reject(new Error('Location access denied. Search by PIN code or street address below.'));
        } else {
          reject(new Error('Could not lock GPS signal. Search by PIN code or street address below.'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export async function geocodeIndianAddress(
  query: string,
  fetchFn: typeof fetch = fetch
): Promise<{ lat: number; lng: number; nominatim: Record<string, unknown> }> {
  const cleaned = String(query || '').trim();
  if (!cleaned) {
    throw new Error('Enter a 6-digit Indian PIN code or street address.');
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=1&q=${encodeURIComponent(
    cleaned
  )}`;

  const res = await fetchFn(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Address lookup failed. Please try again.');
  }
  const rows = (await res.json()) as Array<{ lat: string; lon: string } & Record<string, unknown>>;
  if (!rows || rows.length === 0) {
    throw new Error('Location not found in India. Try adding your city name with the PIN.');
  }
  return {
    lat: Number(rows[0].lat),
    lng: Number(rows[0].lon),
    nominatim: rows[0],
  };
}

export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
  fetchFn: typeof fetch = fetch
): Promise<Record<string, unknown>> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat.toFixed(
    6
  )}&lon=${lng.toFixed(6)}`;
  const res = await fetchFn(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    return { address: {} };
  }
  return (await res.json()) as Record<string, unknown>;
}

function buildFallbackFromUrbanTier({
  lat,
  lng,
  neighborhood,
  city,
  district,
  state,
  postcode,
  urbanTier,
}: {
  lat: number;
  lng: number;
  neighborhood: string;
  city: string;
  district: string;
  state: string;
  postcode: string;
  urbanTier: UrbanTier;
}): LocationProfile {
  const tierCompetitors: Record<UrbanTier, number> = {
    'Metro / Tier-1': 5,
    'Tier-2 City': 4,
    Town: 2,
    'Rural / Outer': 1,
  };
  const tierDensity: Record<UrbanTier, { score: number; label: DensityLabel }> = {
    'Metro / Tier-1': { score: 74, label: 'High Crowd' },
    'Tier-2 City': { score: 54, label: 'Medium Crowd' },
    Town: { score: 38, label: 'Medium Crowd' },
    'Rural / Outer': { score: 22, label: 'Quiet Area' },
  };
  const tierArchetype: Record<UrbanTier, AreaArchetype> = {
    'Metro / Tier-1': 'Main Market',
    'Tier-2 City': 'Residential Colony',
    Town: 'Local Town',
    'Rural / Outer': 'Local Town',
  };

  const estCount = tierCompetitors[urbanTier] ?? 3;
  const d = tierDensity[urbanTier] ?? { score: 50, label: 'Medium Crowd' as DensityLabel };

  return {
    lat,
    lng,
    neighborhood,
    city,
    district,
    state,
    postcode,
    urban_tier: urbanTier,
    competition: computeCompetitionTier(estCount),
    competitor_count: estCount,
    competitor_pins: [],
    density_score: d.score,
    density_label: d.label,
    area_archetype: tierArchetype[urbanTier] ?? 'Local Town',
    magnets: [],
    scan_source: 'Area Estimate',
    scanned_at: new Date().toISOString(),
  };
}

export async function analyzeShopLocation({
  lat,
  lng,
  shopType,
  preResolvedNominatim = null,
  fetchFn = fetch,
  overpassTimeoutMs = 8000,
  skipCache = false,
}: {
  lat: number;
  lng: number;
  shopType: ShopTypeId;
  preResolvedNominatim?: Record<string, unknown> | null;
  fetchFn?: typeof fetch;
  overpassTimeoutMs?: number;
  skipCache?: boolean;
}): Promise<LocationProfile> {
  const cacheKey = buildLocationCacheKey(lat, lng, shopType);

  if (!skipCache && typeof localStorage !== 'undefined') {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        return JSON.parse(cached) as LocationProfile;
      }
    } catch {
      // Ignore storage errors
    }
  }

  let nominatimData = preResolvedNominatim;
  if (!nominatimData) {
    try {
      nominatimData = await reverseGeocodeLocation(lat, lng, fetchFn);
    } catch {
      nominatimData = { address: {} };
    }
  }

  const addr = ((nominatimData as { address?: Record<string, string> })?.address || {}) as Record<
    string,
    string
  >;
  const urbanTier = classifyUrbanTier(
    nominatimData as {
      address?: Record<string, string>;
      addresstype?: string;
      type?: string;
      place_rank?: number;
    }
  );
  const neighborhood = addr.suburb || addr.neighbourhood || addr.road || addr.village || 'Local Area';
  const city = addr.city || addr.town || addr.state_district || 'Your City';
  const district = addr.state_district || addr.county || '';
  const state = addr.state || '';
  const postcode = addr.postcode || '';

  // Step C: Single Batched 1 km Overpass Scan with 8s AbortController timeout
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  if (controller) {
    timer = setTimeout(() => controller.abort(), overpassTimeoutMs);
  }

  try {
    const query = buildOverpassQuery(lat, lng, shopType);
    const overpassRes = await fetchFn('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller?.signal,
    });

    if (!overpassRes.ok) {
      throw new Error(`Overpass HTTP ${overpassRes.status}`);
    }

    const payload = (await overpassRes.json()) as { elements?: OverpassElement[] };
    const parsed = parseOverpassElements(payload.elements || [], lat, lng, shopType);

    const competition = computeCompetitionTier(parsed.competitorCount);
    const { density_score, density_label } = computeDensityScore({
      buildings500m: parsed.buildings500m,
      roads500m: parsed.roads500m,
      pois500m: parsed.pois500m,
      urbanTier,
    });
    const area_archetype = classifyAreaArchetype({
      pois500m: parsed.pois500m,
      buildings500m: parsed.buildings500m,
      schools: parsed.schools,
      hospitals: parsed.hospitals,
      transit: parsed.transit,
      marketsBanks: parsed.marketsBanks,
      urbanTier,
    });

    const profile: LocationProfile = {
      lat,
      lng,
      neighborhood,
      city,
      district,
      state,
      postcode,
      urban_tier: urbanTier,
      competition,
      competitor_count: parsed.competitorCount,
      competitor_pins: parsed.competitorPins,
      density_score,
      density_label,
      area_archetype,
      magnets: parsed.magnets,
      scan_source: 'Live Map Scan',
      scanned_at: new Date().toISOString(),
    };

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(profile));
      } catch {
        // Ignore quota errors
      }
    }

    return profile;
  } catch {
    // Clean fallback to Nominatim urban settlement tier estimation
    const fallback = buildFallbackFromUrbanTier({
      lat,
      lng,
      neighborhood,
      city,
      district,
      state,
      postcode,
      urbanTier,
    });
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

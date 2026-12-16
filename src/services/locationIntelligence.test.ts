import { describe, expect, it } from 'vitest';
import {
  CATEGORY_OVERPASS_FILTERS,
  analyzeShopLocation,
  buildOverpassQuery,
  computeCompetitionTier,
  computeDensityScore,
} from './locationIntelligence.ts';
import {
  getAreaDemandMultipliers,
  getBaselineReactionScale,
  simulateNewProductLaunch,
  simulatePriceChange,
} from '../engine/simulator.js';
import { DEMO_SHOPS } from '../data/industryProfiles.js';

describe('Automated Location, Density & Competition Engine', () => {
  it('1. maps accurate Overpass query tags for all 5 physical-goods shop types', () => {
    const shopTypes = ['kirana', 'sweet_shop', 'apparel', 'hardware', 'pharmacy'] as const;

    for (const type of shopTypes) {
      const filters = CATEGORY_OVERPASS_FILTERS[type];
      expect(filters.length).toBeGreaterThan(0);

      const query = buildOverpassQuery(19.0178, 72.8478, type);
      expect(query).toContain('around:1000,19.017800,72.847800');
      expect(query).toContain('around:500,19.017800,72.847800');
      for (const tpl of filters) {
        const expected = tpl.replaceAll('{lat}', '19.017800').replaceAll('{lng}', '72.847800');
        expect(query).toContain(expected);
      }
    }

    expect(CATEGORY_OVERPASS_FILTERS.kirana[0]).toContain('convenience|supermarket|general|grocery');
    expect(CATEGORY_OVERPASS_FILTERS.pharmacy[0]).toContain('"amenity"="pharmacy"');
    expect(CATEGORY_OVERPASS_FILTERS.hardware[0]).toContain('hardware');
    expect(CATEGORY_OVERPASS_FILTERS.apparel[0]).toContain('clothes|shoes');
    expect(CATEGORY_OVERPASS_FILTERS.sweet_shop[0]).toContain('confectionery|bakery');
  });

  it('2. deterministically calculates Competition Tier and composite Population Density without manual input', async () => {
    expect(computeCompetitionTier(0)).toBe('Low');
    expect(computeCompetitionTier(2)).toBe('Low');
    expect(computeCompetitionTier(3)).toBe('Medium');
    expect(computeCompetitionTier(6)).toBe('Medium');
    expect(computeCompetitionTier(7)).toBe('High');

    // Sparse Tier-2 Indian city baseline should not collapse into Quiet when moderate POIs exist
    const tier2Dense = computeDensityScore({
      buildings500m: 140,
      roads500m: 32,
      pois500m: 26,
      urbanTier: 'Tier-2 City',
    });
    expect(tier2Dense.density_label).toBe('High Crowd');
    expect(tier2Dense.density_score).toBeGreaterThanOrEqual(70);

    const quietOuter = computeDensityScore({
      buildings500m: 6,
      roads500m: 2,
      pois500m: 1,
      urbanTier: 'Rural / Outer',
    });
    expect(quietOuter.density_label).toBe('Quiet Area');
    expect(quietOuter.density_score).toBeLessThan(35);

    // End-to-end automated scan using mocked Nominatim + Overpass responses
    const mockFetch = async (url: string) => {
      if (url.includes('nominatim.openstreetmap.org')) {
        return {
          ok: true,
          json: async () => ({
            address: {
              suburb: 'Dadar West',
              city: 'Mumbai',
              state: 'Maharashtra',
              postcode: '400028',
              country: 'India',
            },
            addresstype: 'suburb',
            type: 'suburb',
          }),
        } as unknown as Response;
      }

      // Overpass API response with 8 direct competitors + dense buildings + school & hospital
      return {
        ok: true,
        json: async () => ({
          elements: [
            ...Array.from({ length: 8 }, (_, idx) => ({
              type: 'node',
              id: idx + 1,
              lat: 19.018 + idx * 0.0005,
              lon: 72.848,
              tags: { shop: 'convenience', name: `Kirana ${idx + 1}` },
            })),
            ...Array.from({ length: 180 }, (_, idx) => ({
              type: 'way',
              id: 1000 + idx,
              center: { lat: 19.0178, lon: 72.8478 },
              tags: { building: 'residential' },
            })),
            ...Array.from({ length: 35 }, (_, idx) => ({
              type: 'way',
              id: 2000 + idx,
              center: { lat: 19.0178, lon: 72.8478 },
              tags: { highway: 'residential' },
            })),
            { type: 'node', id: 3001, lat: 19.018, lon: 72.847, tags: { amenity: 'school' } },
            { type: 'node', id: 3002, lat: 19.017, lon: 72.848, tags: { amenity: 'hospital' } },
          ],
        }),
      } as unknown as Response;
    };

    const profile = await analyzeShopLocation({
      lat: 19.0178,
      lng: 72.8478,
      shopType: 'kirana',
      fetchFn: mockFetch,
      skipCache: true,
    });

    expect(profile.scan_source).toBe('Live Map Scan');
    expect(profile.competition).toBe('High');
    expect(profile.competitor_count).toBe(8);
    expect(profile.density_label).toBe('High Crowd');
    expect(profile.urban_tier).toBe('Metro / Tier-1');
    expect(profile.magnets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: '1 School', count: 1 }),
        expect.objectContaining({ label: '1 Hospital', count: 1 }),
      ]),
    );
  });

  it('3. gracefully falls back to Nominatim Area Estimate on Overpass timeout without throwing', async () => {
    const mockFetch = async (url: string) => {
      if (url.includes('nominatim.openstreetmap.org')) {
        return {
          ok: true,
          json: async () => ({
            address: {
              town: 'Jaunpur',
              state: 'Uttar Pradesh',
              postcode: '222001',
              country: 'India',
            },
            addresstype: 'town',
            type: 'town',
          }),
        } as unknown as Response;
      }
      throw new Error('Overpass API timeout (504 Gateway Time-out)');
    };

    const profile = await analyzeShopLocation({
      lat: 25.7464,
      lng: 82.6837,
      shopType: 'hardware',
      fetchFn: mockFetch,
      skipCache: true,
    });

    expect(profile.scan_source).toBe('Area Estimate');
    expect(profile.urban_tier).toBe('Town');
    expect(['Low', 'Medium', 'High']).toContain(profile.competition);
    expect(['Quiet Area', 'Medium Crowd', 'High Crowd']).toContain(profile.density_label);
    expect(profile.city || profile.neighborhood).toContain('Jaunpur');
  });

  it('4. applies high-competition & quiet-area location tuning to Simulator demand, reaction & safe trial batch', () => {
    const highCompQuietShop = {
      ...DEMO_SHOPS.kirana.shop_context,
      competition: 'High' as const,
      location_profile: {
        ...DEMO_SHOPS.kirana.shop_context.location_profile,
        competition: 'High' as const,
        competitor_count: 9,
        density_label: 'Quiet Area' as const,
        area_archetype: 'Residential Colony' as const,
      },
    };

    // High competition raises baseline buyer reaction scale & surfaces 1 km local note on >=8% hike
    expect(getBaselineReactionScale('High')).toBeGreaterThan(getBaselineReactionScale('Low'));

    const item = DEMO_SHOPS.kirana.catalog.find((i) => i.id === 'k-spices')!;
    const priceRes = simulatePriceChange({
      shopContext: highCompQuietShop,
      item,
      newPrice: Math.round(item.selling_price * 1.12), // +12% hike
    });
    expect(priceRes.highCompLocalNote).toContain('9 nearby kirana shops detected within 1 km');

    // Residential Colony boosts Weekend (Busy) relative to Normal Week
    const resMultipliers = getAreaDemandMultipliers('Residential Colony');
    expect(resMultipliers.Busy).toBeGreaterThan(resMultipliers.Normal);

    // Quiet Area scales Safe Trial Batch down to 0.75x
    const launchRes = simulateNewProductLaunch({
      shopContext: highCompQuietShop,
      sellingPrice: 120,
      bulkDirectCost: 80,
      estimatedDailyUnits: 10,
      bulkOrderUnits: 200,
      spoilageRate: 0.05,
      shelfLifeDays: 10,
      smallOrderPremiumPct: 0.08,
      isNonPerishable: false,
    });
    expect(launchRes.crowdBatchMultiplier).toBe(0.75);
    expect(launchRes.densityLabel).toBe('Quiet Area');
  });
});

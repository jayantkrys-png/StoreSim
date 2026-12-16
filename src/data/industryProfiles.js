export const INDUSTRY_PROFILES = {
  kirana: {
    id: 'kirana',
    label: 'Kirana / General Store',
    shortLabel: 'Kirana',
    E_ind: -2.0,
    default_w: 0.03,
    S_peak: 1.35,
    trust_cap: 0.35,
    default_companion_margin: 18,
    typical_shelf_life_days: 45,
  },
  sweet_shop: {
    id: 'sweet_shop',
    label: 'Sweet Shop / Cafe',
    shortLabel: 'Sweet Shop',
    E_ind: -1.2,
    default_w: 0.08,
    S_peak: 1.85,
    trust_cap: 0.45,
    default_companion_margin: 22,
    typical_shelf_life_days: 3,
  },
  apparel: {
    id: 'apparel',
    label: 'Apparel / Footwear',
    shortLabel: 'Apparel',
    E_ind: -1.6,
    default_w: 0.05,
    S_peak: 1.75,
    trust_cap: 0.50,
    default_companion_margin: 65,
    typical_shelf_life_days: 120,
  },
  hardware: {
    id: 'hardware',
    label: 'Hardware / Sanitary',
    shortLabel: 'Hardware',
    E_ind: -1.1,
    default_w: 0.01,
    S_peak: 1.25,
    trust_cap: 0.40,
    default_companion_margin: 55,
    typical_shelf_life_days: 180,
  },
  pharmacy: {
    id: 'pharmacy',
    label: 'Pharmacy / Medical',
    shortLabel: 'Pharmacy',
    E_ind: -0.6,
    default_w: 0.02,
    S_peak: 1.20,
    trust_cap: 0.20,
    default_companion_margin: 25,
    typical_shelf_life_days: 180,
  },
};

/**
 * Generates deterministic 30-day sample Daily Log history for a shop's catalog.
 */
function build30DayHistory(catalog, seedOffset = 0, referenceDate = '2026-12-15') {
  const logs = [];
  const baseDate = new Date(`${referenceDate}T00:00:00Z`);

  for (let dayBack = 29; dayBack >= 0; dayBack -= 1) {
    const d = new Date(baseDate);
    d.setUTCDate(baseDate.getUTCDate() - dayBack);
    const dateStr = d.toISOString().slice(0, 10);
    const dow = d.getUTCDay();
    const dayType =
      dayBack === 5 || dayBack === 6
        ? 'festival'
        : dow === 0 || dow === 6
          ? 'weekend'
          : (dayBack + seedOffset) % 9 === 0
            ? 'slow'
            : 'weekday';

    const mult =
      dayType === 'festival'
        ? 1.3
        : dayType === 'weekend'
          ? 1.12
          : dayType === 'slow'
            ? 0.85
            : 1.0;

    catalog.forEach((item, idx) => {
      const jitter = 0.92 + (((dayBack * 7 + idx * 3 + seedOffset) % 17) / 100);
      const unitsSold = Math.max(1, Math.round(item.baseline_daily_units * mult * jitter));
      const unitsWasted = Math.max(
        0,
        Math.round(unitsSold * item.spoilage_rate * (dayType === 'slow' ? 1.4 : 0.9))
      );
      logs.push({
        date: dateStr,
        item_id: item.id,
        units_sold: unitsSold,
        units_wasted: unitsWasted,
        cash_out_stock: (dayBack + idx + seedOffset) % 23 === 0,
        day_type: dayType,
      });
    });
  }

  return logs.reverse();
}

const KIRANA_CATALOG = [
  {
    id: 'k-atta',
    name: 'Loose Atta (5kg)',
    selling_price: 210,
    direct_cost: 185,
    spoilage_rate: 0.02,
    baseline_daily_units: 34,
    item_role: 'traffic_driver',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
    is_loose_item: true,
    branded_equivalent_price: 240,
  },
  {
    id: 'k-oil',
    name: 'Branded Cooking Oil (1L)',
    selling_price: 165,
    direct_cost: 146,
    spoilage_rate: 0.01,
    baseline_daily_units: 28,
    item_role: 'core',
    is_mrp_capped: true,
    mrp: 165,
    daily_capacity: null,
    is_festival_special: false,
    is_loose_item: false,
    branded_equivalent_price: null,
  },
  {
    id: 'k-spices',
    name: 'Loose Whole Spices (250g)',
    selling_price: 145,
    direct_cost: 92,
    spoilage_rate: 0.02,
    baseline_daily_units: 11,
    item_role: 'specialty',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
    is_loose_item: true,
    branded_equivalent_price: 170,
  },
  {
    id: 'k-dal',
    name: 'Toor Dal Premium (1kg)',
    selling_price: 160,
    direct_cost: 122,
    spoilage_rate: 0.02,
    baseline_daily_units: 24,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'k-paneer',
    name: 'Fresh Dairy Paneer (200g)',
    selling_price: 95,
    direct_cost: 68,
    spoilage_rate: 0.08,
    baseline_daily_units: 16,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: 25,
    is_festival_special: false,
  },
  {
    id: 'k-chips',
    name: 'Masala Wafers Pack',
    selling_price: 20,
    direct_cost: 17.5,
    spoilage_rate: 0.04,
    baseline_daily_units: 12,
    item_role: 'core',
    is_mrp_capped: true,
    mrp: 20,
    daily_capacity: null,
    is_festival_special: false,
  },
];

const SWEET_CATALOG = [
  {
    id: 's-kaju',
    name: 'Kaju Katli (500g)',
    selling_price: 540,
    direct_cost: 340,
    spoilage_rate: 0.05,
    baseline_daily_units: 28,
    item_role: 'specialty',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: 50,
    is_festival_special: false,
  },
  {
    id: 's-platter',
    name: 'Evening Snack Platter',
    selling_price: 80,
    direct_cost: 44,
    spoilage_rate: 0.07,
    baseline_daily_units: 78,
    item_role: 'traffic_driver',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: 100,
    is_festival_special: false,
  },
  {
    id: 's-diwali',
    name: 'Diwali Gift Box (1kg)',
    selling_price: 920,
    direct_cost: 540,
    spoilage_rate: 0.06,
    baseline_daily_units: 12,
    item_role: 'specialty',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: 45,
    is_festival_special: true,
  },
  {
    id: 's-jamun',
    name: 'Hot Gulab Jamun (2 Pcs)',
    selling_price: 60,
    direct_cost: 36,
    spoilage_rate: 0.09,
    baseline_daily_units: 62,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: 110,
    is_festival_special: false,
  },
  {
    id: 's-lassi',
    name: 'Kesar Kulhad Lassi',
    selling_price: 70,
    direct_cost: 45,
    spoilage_rate: 0.12,
    baseline_daily_units: 16,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: 60,
    is_festival_special: false,
  },
];

const APPAREL_CATALOG = [
  {
    id: 'a-shirt',
    name: 'Casual Cotton Shirt',
    selling_price: 999,
    direct_cost: 560,
    spoilage_rate: 0.04,
    baseline_daily_units: 14,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'a-tshirt',
    name: 'Everyday T-Shirt',
    selling_price: 399,
    direct_cost: 295,
    spoilage_rate: 0.03,
    baseline_daily_units: 24,
    item_role: 'traffic_driver',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'a-kurta',
    name: 'Festive Kurta Set',
    selling_price: 1899,
    direct_cost: 980,
    spoilage_rate: 0.05,
    baseline_daily_units: 6,
    item_role: 'specialty',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: true,
  },
  {
    id: 'a-socks',
    name: 'Ankle Socks (3-Pack)',
    selling_price: 199,
    direct_cost: 145,
    spoilage_rate: 0.02,
    baseline_daily_units: 8,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
];

const HARDWARE_CATALOG = [
  {
    id: 'h-faucet',
    name: 'Brass Faucet Set',
    selling_price: 1180,
    direct_cost: 720,
    spoilage_rate: 0.01,
    baseline_daily_units: 6,
    item_role: 'specialty',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'h-pipe',
    name: 'PVC Pipe 1-inch (10ft)',
    selling_price: 260,
    direct_cost: 215,
    spoilage_rate: 0.01,
    baseline_daily_units: 32,
    item_role: 'traffic_driver',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'h-paint',
    name: 'Exterior Wall Paint (4L)',
    selling_price: 1480,
    direct_cost: 1090,
    spoilage_rate: 0.02,
    baseline_daily_units: 12,
    item_role: 'core',
    is_mrp_capped: true,
    mrp: 1480,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'h-hinge',
    name: 'Steel Door Hinge Pair',
    selling_price: 180,
    direct_cost: 138,
    spoilage_rate: 0.01,
    baseline_daily_units: 7,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
];

const PHARMACY_CATALOG = [
  {
    id: 'p-branded-pain',
    name: 'Branded Pain Relief Strip',
    selling_price: 45,
    direct_cost: 34,
    spoilage_rate: 0.02,
    baseline_daily_units: 62,
    item_role: 'traffic_driver',
    is_mrp_capped: true,
    mrp: 45,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'p-generic-pain',
    name: 'Generic Equivalent Strip',
    selling_price: 38,
    direct_cost: 18,
    spoilage_rate: 0.02,
    baseline_daily_units: 14,
    item_role: 'core',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'p-thermo',
    name: 'Digital Fever Thermometer',
    selling_price: 299,
    direct_cost: 165,
    spoilage_rate: 0.01,
    baseline_daily_units: 8,
    item_role: 'specialty',
    is_mrp_capped: false,
    mrp: null,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'p-vitd',
    name: 'Vitamin D3 Softgels (8s)',
    selling_price: 220,
    direct_cost: 138,
    spoilage_rate: 0.02,
    baseline_daily_units: 22,
    item_role: 'core',
    is_mrp_capped: true,
    mrp: 220,
    daily_capacity: null,
    is_festival_special: false,
  },
  {
    id: 'p-ors',
    name: 'ORS Hydration Pack',
    selling_price: 22,
    direct_cost: 16.5,
    spoilage_rate: 0.02,
    baseline_daily_units: 40,
    item_role: 'traffic_driver',
    is_mrp_capped: true,
    mrp: 22,
    daily_capacity: null,
    is_festival_special: false,
  },
];

export const DEMO_SHOPS = {
  kirana: {
    shop_context: {
      id: 'demo-kirana',
      name: 'Sharma Kirana',
      shop_type: 'kirana',
      city_tier: 'Tier 2',
      pin_code: '302001',
      competition: 'Medium',
      monthly_overhead: 28000,
      days_active: 30,
      shop_elasticity_modifier: 1.0,
      avg_companion_basket_margin: 18,
    },
    catalog: KIRANA_CATALOG,
    daily_logs: build30DayHistory(KIRANA_CATALOG, 1),
    batch_stock: [
      { id: 'b-k1', item_id: 'k-paneer', batch_code: 'PNR-15D', units_on_hand: 22, unit_cost: 68, days_in_stock: 2, days_to_expiry: 2, is_non_perishable: false },
      { id: 'b-k2', item_id: 'k-atta', batch_code: 'ATT-04D', units_on_hand: 85, unit_cost: 185, days_in_stock: 9, days_to_expiry: 38, is_non_perishable: false },
      { id: 'b-k3', item_id: 'k-oil', batch_code: 'OIL-21N', units_on_hand: 64, unit_cost: 146, days_in_stock: 18, days_to_expiry: 140, is_non_perishable: false },
      { id: 'b-k4', item_id: 'k-chips', batch_code: 'WAF-02O', units_on_hand: 50, unit_cost: 17.5, days_in_stock: 35, days_to_expiry: 14, is_non_perishable: false },
    ],
    decision_memory: [
      {
        id: 'dm-k1',
        item_id: 'k-dal',
        mode: 'price_change',
        old_price: 152,
        new_price: 160,
        predicted_band: { low: 520, mid: 650, high: 780, predicted_units: 22.1 },
        start_date: '2026-11-28',
        actual_14d_units: null,
        status: 'active',
      },
    ],
  },
  sweet_shop: {
    shop_context: {
      id: 'demo-sweet',
      name: 'Mithaiwala Sweet Shop',
      shop_type: 'sweet_shop',
      city_tier: 'Tier 1',
      pin_code: '400001',
      competition: 'Medium',
      monthly_overhead: 55000,
      days_active: 72,
      shop_elasticity_modifier: 0.94,
      avg_companion_basket_margin: 25,
    },
    catalog: SWEET_CATALOG,
    daily_logs: build30DayHistory(SWEET_CATALOG, 2),
    batch_stock: [
      { id: 'b-s1', item_id: 's-lassi', batch_code: 'LAS-AM', units_on_hand: 24, unit_cost: 45, days_in_stock: 1, days_to_expiry: 1, is_non_perishable: false },
      { id: 'b-s2', item_id: 's-jamun', batch_code: 'JAM-01', units_on_hand: 48, unit_cost: 36, days_in_stock: 1, days_to_expiry: 2, is_non_perishable: false },
      { id: 'b-s3', item_id: 's-kaju', batch_code: 'KAJ-12', units_on_hand: 42, unit_cost: 340, days_in_stock: 2, days_to_expiry: 5, is_non_perishable: false },
      { id: 'b-s4', item_id: 's-diwali', batch_code: 'GFT-08', units_on_hand: 18, unit_cost: 540, days_in_stock: 3, days_to_expiry: 6, is_non_perishable: false },
    ],
    decision_memory: [
      {
        id: 'dm-s1',
        item_id: 's-kaju',
        mode: 'price_change',
        old_price: 510,
        new_price: 540,
        predicted_band: { low: 4100, mid: 4550, high: 5000, predicted_units: 26.2 },
        start_date: '2026-11-15',
        actual_14d_units: 27.1,
        status: 'completed',
      },
    ],
  },
  apparel: {
    shop_context: {
      id: 'demo-apparel',
      name: 'Vastra Garments',
      shop_type: 'apparel',
      city_tier: 'Tier 2',
      pin_code: '380009',
      competition: 'High',
      monthly_overhead: 42000,
      days_active: 11,
      shop_elasticity_modifier: 1.0,
      avg_companion_basket_margin: 65,
    },
    catalog: APPAREL_CATALOG,
    daily_logs: build30DayHistory(APPAREL_CATALOG, 3),
    batch_stock: [
      { id: 'b-a1', item_id: 'a-kurta', batch_code: 'FEST-NOV', units_on_hand: 38, unit_cost: 980, days_in_stock: 48, days_to_expiry: null, is_non_perishable: true },
      { id: 'b-a2', item_id: 'a-shirt', batch_code: 'CAS-DEC', units_on_hand: 95, unit_cost: 560, days_in_stock: 19, days_to_expiry: null, is_non_perishable: true },
      { id: 'b-a3', item_id: 'a-tshirt', batch_code: 'TEE-DEC', units_on_hand: 140, unit_cost: 295, days_in_stock: 12, days_to_expiry: null, is_non_perishable: true },
      { id: 'b-a4', item_id: 'a-socks', batch_code: 'SCK-AUG', units_on_hand: 110, unit_cost: 145, days_in_stock: 92, days_to_expiry: null, is_non_perishable: true },
    ],
    decision_memory: [],
  },
  hardware: {
    shop_context: {
      id: 'demo-hardware',
      name: 'Gupta Hardware',
      shop_type: 'hardware',
      city_tier: 'Tier 3',
      pin_code: '226001',
      competition: 'Low',
      monthly_overhead: 32000,
      days_active: 42,
      shop_elasticity_modifier: 0.98,
      avg_companion_basket_margin: 55,
    },
    catalog: HARDWARE_CATALOG,
    daily_logs: build30DayHistory(HARDWARE_CATALOG, 4),
    batch_stock: [
      { id: 'b-h1', item_id: 'h-faucet', batch_code: 'FAU-22', units_on_hand: 190, unit_cost: 720, days_in_stock: 74, days_to_expiry: null, is_non_perishable: true },
      { id: 'b-h2', item_id: 'h-pipe', batch_code: 'PVC-10', units_on_hand: 120, unit_cost: 215, days_in_stock: 14, days_to_expiry: null, is_non_perishable: true },
      { id: 'b-h3', item_id: 'h-paint', batch_code: 'PNT-09', units_on_hand: 44, unit_cost: 1090, days_in_stock: 32, days_to_expiry: 150, is_non_perishable: false },
      { id: 'b-h4', item_id: 'h-hinge', batch_code: 'HNG-04', units_on_hand: 160, unit_cost: 138, days_in_stock: 68, days_to_expiry: null, is_non_perishable: true },
    ],
    decision_memory: [],
  },
  pharmacy: {
    shop_context: {
      id: 'demo-pharmacy',
      name: 'Arogya Pharmacy',
      shop_type: 'pharmacy',
      city_tier: 'Tier 1',
      pin_code: '560001',
      competition: 'Medium',
      monthly_overhead: 38000,
      days_active: 88,
      shop_elasticity_modifier: 0.96,
      avg_companion_basket_margin: 25,
    },
    catalog: PHARMACY_CATALOG,
    daily_logs: build30DayHistory(PHARMACY_CATALOG, 5),
    batch_stock: [
      { id: 'b-p1', item_id: 'p-ors', batch_code: 'ORS-04A', units_on_hand: 90, unit_cost: 16.5, days_in_stock: 140, days_to_expiry: 6, is_non_perishable: false },
      { id: 'b-p2', item_id: 'p-vitd', batch_code: 'VIT-19B', units_on_hand: 65, unit_cost: 138, days_in_stock: 90, days_to_expiry: 22, is_non_perishable: false },
      { id: 'b-p3', item_id: 'p-branded-pain', batch_code: 'PRL-88C', units_on_hand: 240, unit_cost: 34, days_in_stock: 28, days_to_expiry: 210, is_non_perishable: false },
      { id: 'b-p4', item_id: 'p-generic-pain', batch_code: 'GEN-11D', units_on_hand: 110, unit_cost: 18, days_in_stock: 30, days_to_expiry: 260, is_non_perishable: false },
    ],
    decision_memory: [],
  },
};

/**
 * Simulated PIN-code market scan (ready to swap with Google Places / market density API later).
 */
export function scanPinMarket(pinCode) {
  const digits = String(pinCode || '').replace(/\D/g, '');
  if (digits.length < 6) {
    return {
      city_tier: 'Tier 2',
      competition: 'Medium',
      summary: 'Enter a 6-digit PIN for local area match.',
    };
  }
  const first = Number(digits[0]);
  const last = Number(digits[digits.length - 1]);
  const city_tier = ['1', '4', '5', '6', '7'].includes(digits[0]) && Number(digits[1]) <= 2 ? 'Tier 1' : first <= 6 ? 'Tier 2' : 'Tier 3';
  const competition = last >= 7 ? 'High' : last <= 2 ? 'Low' : 'Medium';

  return {
    city_tier,
    competition,
    summary: `PIN ${digits}: ${city_tier} market with ${competition.toLowerCase()} nearby shop competition.`,
  };
}

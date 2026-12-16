export type InferenceSource =
  | 'batch_shelf_life'
  | 'retail_dictionary'
  | 'structural_cues'
  | 'shop_history'
  | 'industry_baseline';

export interface InferItemProfileInput {
  itemName?: string;
  shopCategory?: string;
  batchShelfLifeDays?: number | null;
  isNonPerishableBatch?: boolean;
  shopAvgWasteRate?: number | null;
  shopLoggedDays?: number;
}

export interface InferredItemProfile {
  estimatedSpoilageRate: number; // percentage, e.g. 9 for 9%, 2.5 for 2.5%
  isPerishable: boolean;
  defaultShelfLifeDays: number | null;
  isLooseItem: boolean;
  hasMrp: boolean;
  inferenceSource: InferenceSource;
  label: string;
}

const ULTRA_PERISHABLE_WORDS = [
  'milk',
  'doodh',
  'paneer',
  'dahi',
  'curd',
  'lassi',
  'chaas',
  'bread',
  'pav',
  'bun',
  'cake',
  'pastry',
  'samosa',
  'kachori',
  'jalebi',
  'rasmalai',
  'rasgulla',
  'rabri',
  'chhena',
  'sabzi',
  'tomato',
  'tamatar',
  'palak',
  'dhaniya',
  'coriander',
  'banana',
  'kela',
  'flower',
  'phool',
  'khoya',
  'mawa',
];

const SEMI_PERISHABLE_WORDS = [
  'kaju',
  'katli',
  'ladoo',
  'laddu',
  'barfi',
  'peda',
  'gulab jamun',
  'mithai',
  'sweet',
  'namkeen',
  'farsan',
  'egg',
  'anda',
  'butter',
  'makkhan',
  'cheese',
  'aloo',
  'potato',
  'pyaz',
  'onion',
  'fruit',
  'apple',
  'mango',
  'orange',
  'rusk',
];

const LOOSE_STAPLES_WORDS = [
  'loose',
  'khula',
  'atta',
  'aata',
  'flour',
  'chawal',
  'rice',
  'dal',
  'daal',
  'toor',
  'moong',
  'chana',
  'besan',
  'maida',
  'suji',
  'rava',
  'poha',
  'sugar',
  'cheeni',
  'jaggery',
  'gud',
  'spice',
  'masala',
  'jeera',
  'haldi',
  'mirchi',
];

const PACKAGED_FMCG_MED_WORDS = [
  'branded',
  'biscuit',
  'wafer',
  'chips',
  'maggi',
  'noodle',
  'chocolate',
  'soap',
  'shampoo',
  'detergent',
  'surf',
  'paste',
  'oil',
  'ghee',
  'tea',
  'chai',
  'coffee',
  'syrup',
  'tablet',
  'strip',
  'capsule',
  'ointment',
  'drop',
  'paracetamol',
  'dolo',
  'antibiotic',
  'vitamin',
  'ors',
  'bandage',
];

const DURABLE_WORDS = [
  'shirt',
  't-shirt',
  'tshirt',
  'jeans',
  'trouser',
  'pant',
  'kurta',
  'kurti',
  'saree',
  'sari',
  'dupatta',
  'socks',
  'shoe',
  'sandal',
  'chappal',
  'slipper',
  'jacket',
  'sweater',
  'pipe',
  'pvc',
  'tap',
  'faucet',
  'valve',
  'elbow',
  'cement',
  'paint',
  'primer',
  'brush',
  'wire',
  'cable',
  'switch',
  'socket',
  'bulb',
  'led',
  'screw',
  'nail',
  'bolt',
  'hinge',
  'lock',
  'tala',
  'bucket',
  'mug',
  'plate',
  'steel',
  'utensil',
];

function buildKeywordRegex(words: string[]): RegExp {
  const escaped = words.map((w) =>
    w
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+')
  );
  return new RegExp(`\\b(?:${escaped.join('|')})s?\\b`, 'i');
}

const ULTRA_REGEX = buildKeywordRegex(ULTRA_PERISHABLE_WORDS);
const SEMI_REGEX = buildKeywordRegex(SEMI_PERISHABLE_WORDS);
const LOOSE_REGEX = buildKeywordRegex(LOOSE_STAPLES_WORDS);
const PACKAGED_WORD_REGEX = buildKeywordRegex(PACKAGED_FMCG_MED_WORDS);
const DURABLE_WORD_REGEX = buildKeywordRegex(DURABLE_WORDS);

const STRUCTURAL_FRESH_REGEX = /\b(fresh|hot|daily|raw|kacha|homemade|taza|cold)\b/i;
const STRUCTURAL_DURABLE_REGEX = /\b(pair|set|meter|mtr|inch|mm|cm|ft|size|xl|xxl|plastic|steel|brass|cotton|wood|iron)\b/i;
const STRUCTURAL_PACKAGED_REGEX = /\b(\d+\s?(g|gm|gms|ml|l|ltr)|pack|packet|pouch|box|jar|bottle|tin|can|sachet|strip|tube)\b/i;
const STRUCTURAL_BULK_REGEX = /\b(loose|khula|bora|sack|\d+\s?kg|kg)\b/i;

function normalizeShopCategory(raw?: string): 'kirana' | 'sweet_shop' | 'apparel' | 'hardware' | 'pharmacy' {
  const val = (raw || '').toLowerCase();
  if (val.includes('sweet') || val.includes('cafe') || val.includes('mithai')) return 'sweet_shop';
  if (val.includes('apparel') || val.includes('garment') || val.includes('cloth') || val.includes('foot')) return 'apparel';
  if (val.includes('hardware') || val.includes('sanitary')) return 'hardware';
  if (val.includes('pharm') || val.includes('medical')) return 'pharmacy';
  return 'kirana';
}

function detectKeywordAndStructuralProfile(itemName: string): {
  layer2Match: Omit<InferredItemProfile, 'inferenceSource'> | null;
  layer3Match: Omit<InferredItemProfile, 'inferenceSource'> | null;
  isLooseItem: boolean;
  hasMrp: boolean;
} {
  const name = (itemName || '').trim();
  const hasExplicitBranded = /\bbranded\b/i.test(name);
  const hasExplicitLooseWord = /\b(loose|khula|bora|sack)\b/i.test(name);
  const hasPackagedCue = STRUCTURAL_PACKAGED_REGEX.test(name);
  const hasBulkCue = STRUCTURAL_BULK_REGEX.test(name);

  const matchedLooseWord = LOOSE_REGEX.test(name);
  const matchedPackagedWord = PACKAGED_WORD_REGEX.test(name);

  let layer2Match: Omit<InferredItemProfile, 'inferenceSource'> | null = null;

  if (name) {
    if (ULTRA_REGEX.test(name)) {
      layer2Match = {
        estimatedSpoilageRate: 9,
        isPerishable: true,
        defaultShelfLifeDays: 2,
        isLooseItem: hasExplicitLooseWord,
        hasMrp: matchedPackagedWord || hasExplicitBranded,
        label: 'Fresh dairy / daily perishable',
      };
    } else if (SEMI_REGEX.test(name)) {
      layer2Match = {
        estimatedSpoilageRate: 5,
        isPerishable: true,
        defaultShelfLifeDays: 7,
        isLooseItem: hasExplicitLooseWord,
        hasMrp: matchedPackagedWord || hasExplicitBranded,
        label: 'Semi-perishable / mithai / produce',
      };
    } else if (matchedLooseWord && !hasExplicitBranded) {
      layer2Match = {
        estimatedSpoilageRate: 2.5,
        isPerishable: true,
        defaultShelfLifeDays: 45,
        isLooseItem: true,
        hasMrp: false,
        label: 'Loose staple / grain / spice',
      };
    } else if (matchedPackagedWord) {
      layer2Match = {
        estimatedSpoilageRate: 1.5,
        isPerishable: true,
        defaultShelfLifeDays: 120,
        isLooseItem: false,
        hasMrp: true,
        label: 'Packaged FMCG / medicine',
      };
    } else if (DURABLE_WORD_REGEX.test(name)) {
      layer2Match = {
        estimatedSpoilageRate: 0,
        isPerishable: false,
        defaultShelfLifeDays: null,
        isLooseItem: false,
        hasMrp: false,
        label: 'Durable / apparel / hardware',
      };
    }
  }

  let layer3Match: Omit<InferredItemProfile, 'inferenceSource'> | null = null;
  if (name && !layer2Match) {
    if (STRUCTURAL_FRESH_REGEX.test(name)) {
      layer3Match = {
        estimatedSpoilageRate: 8,
        isPerishable: true,
        defaultShelfLifeDays: 3,
        isLooseItem: hasExplicitLooseWord,
        hasMrp: false,
        label: 'Detected fresh item',
      };
    } else if (STRUCTURAL_DURABLE_REGEX.test(name)) {
      layer3Match = {
        estimatedSpoilageRate: 0,
        isPerishable: false,
        defaultShelfLifeDays: null,
        isLooseItem: false,
        hasMrp: false,
        label: 'Detected durable item',
      };
    } else if (hasPackagedCue) {
      layer3Match = {
        estimatedSpoilageRate: 1.5,
        isPerishable: true,
        defaultShelfLifeDays: 120,
        isLooseItem: false,
        hasMrp: true,
        label: 'Detected packaged item',
      };
    } else if (hasBulkCue) {
      layer3Match = {
        estimatedSpoilageRate: 2.5,
        isPerishable: true,
        defaultShelfLifeDays: 45,
        isLooseItem: true,
        hasMrp: false,
        label: 'Detected loose bulk item',
      };
    }
  }

  const isLooseItem =
    layer2Match?.isLooseItem ??
    layer3Match?.isLooseItem ??
    Boolean((hasExplicitLooseWord || (matchedLooseWord && !hasExplicitBranded) || (hasBulkCue && !hasPackagedCue)));

  const hasMrp =
    layer2Match?.hasMrp ??
    layer3Match?.hasMrp ??
    Boolean(matchedPackagedWord || hasPackagedCue || hasExplicitBranded);

  return { layer2Match, layer3Match, isLooseItem, hasMrp };
}

/**
 * 4-Layer Automatic Item Profile & Spoilage Engine:
 * 1. Explicit Batch Shelf-Life Override
 * 2. English & Hinglish Retail Dictionary
 * 3. Structural Packaging, Freshness & Unit Cues
 * 4. Shop History & Industry Baseline Fallback
 */
export function inferItemProfile({
  itemName = '',
  shopCategory = 'kirana',
  batchShelfLifeDays = null,
  isNonPerishableBatch = false,
  shopAvgWasteRate = null,
  shopLoggedDays,
}: InferItemProfileInput): InferredItemProfile {
  const { layer2Match, layer3Match, isLooseItem, hasMrp } =
    detectKeywordAndStructuralProfile(itemName);
  const category = normalizeShopCategory(shopCategory);
  const categoryHasMrp = category === 'pharmacy';

  // Layer 1: Explicit Batch Shelf-Life Override
  if (isNonPerishableBatch === true) {
    return {
      estimatedSpoilageRate: 0,
      isPerishable: false,
      defaultShelfLifeDays: null,
      isLooseItem,
      hasMrp: hasMrp || categoryHasMrp,
      inferenceSource: 'batch_shelf_life',
      label: 'Non-perishable stock',
    };
  }

  if (
    batchShelfLifeDays !== null &&
    batchShelfLifeDays !== undefined &&
    Number.isFinite(Number(batchShelfLifeDays))
  ) {
    const days = Math.max(1, Number(batchShelfLifeDays));
    if (days <= 3) {
      return {
        estimatedSpoilageRate: 9,
        isPerishable: true,
        defaultShelfLifeDays: days,
        isLooseItem,
        hasMrp: hasMrp || categoryHasMrp,
        inferenceSource: 'batch_shelf_life',
        label: 'Ultra-fresh (1–3d shelf life)',
      };
    }
    if (days <= 14) {
      return {
        estimatedSpoilageRate: 5,
        isPerishable: true,
        defaultShelfLifeDays: days,
        isLooseItem,
        hasMrp: hasMrp || categoryHasMrp,
        inferenceSource: 'batch_shelf_life',
        label: 'Short shelf-life (4–14d)',
      };
    }
    if (days <= 60) {
      return {
        estimatedSpoilageRate: 2.5,
        isPerishable: true,
        defaultShelfLifeDays: days,
        isLooseItem,
        hasMrp: hasMrp || categoryHasMrp,
        inferenceSource: 'batch_shelf_life',
        label: 'Medium shelf-life (15–60d)',
      };
    }
    return {
      estimatedSpoilageRate: 1.5,
      isPerishable: true,
      defaultShelfLifeDays: days,
      isLooseItem,
      hasMrp: hasMrp || categoryHasMrp,
      inferenceSource: 'batch_shelf_life',
      label: 'Long shelf-life (60d+)',
    };
  }

  // Layer 2: English & Hinglish Retail Dictionary
  if (layer2Match) {
    return {
      ...layer2Match,
      hasMrp: layer2Match.hasMrp || categoryHasMrp,
      inferenceSource: 'retail_dictionary',
    };
  }

  // Layer 3: Structural Packaging, Freshness & Unit Cues
  if (layer3Match) {
    return {
      ...layer3Match,
      hasMrp: layer3Match.hasMrp || categoryHasMrp,
      inferenceSource: 'structural_cues',
    };
  }

  // Layer 4: Shop History (>= 7 logged days) & Industry Baseline Fallback
  const hasShopHistory =
    shopAvgWasteRate !== null &&
    shopAvgWasteRate !== undefined &&
    Number.isFinite(Number(shopAvgWasteRate)) &&
    (shopLoggedDays === undefined || shopLoggedDays >= 7);

  if (hasShopHistory) {
    const rate = Math.max(0, Math.min(50, Number(Number(shopAvgWasteRate).toFixed(2))));
    return {
      estimatedSpoilageRate: rate,
      isPerishable: rate > 0,
      defaultShelfLifeDays: rate >= 6 ? 4 : rate > 0 ? 45 : null,
      isLooseItem: false,
      hasMrp: categoryHasMrp,
      inferenceSource: 'shop_history',
      label: 'Shop average estimate',
    };
  }

  if (category === 'sweet_shop') {
    return {
      estimatedSpoilageRate: 7,
      isPerishable: true,
      defaultShelfLifeDays: 4,
      isLooseItem: false,
      hasMrp: false,
      inferenceSource: 'industry_baseline',
      label: 'Sweet shop standard estimate',
    };
  }
  if (category === 'pharmacy') {
    return {
      estimatedSpoilageRate: 1.5,
      isPerishable: true,
      defaultShelfLifeDays: 180,
      isLooseItem: false,
      hasMrp: true,
      inferenceSource: 'industry_baseline',
      label: 'Pharmacy standard estimate',
    };
  }
  if (category === 'hardware') {
    return {
      estimatedSpoilageRate: 0.5,
      isPerishable: false,
      defaultShelfLifeDays: null,
      isLooseItem: false,
      hasMrp: false,
      inferenceSource: 'industry_baseline',
      label: 'Hardware standard estimate',
    };
  }
  if (category === 'apparel') {
    return {
      estimatedSpoilageRate: 0,
      isPerishable: false,
      defaultShelfLifeDays: null,
      isLooseItem: false,
      hasMrp: false,
      inferenceSource: 'industry_baseline',
      label: 'Apparel standard estimate',
    };
  }

  return {
    estimatedSpoilageRate: 2.5,
    isPerishable: true,
    defaultShelfLifeDays: 45,
    isLooseItem: false,
    hasMrp: false,
    inferenceSource: 'industry_baseline',
    label: 'Kirana standard estimate',
  };
}

/**
 * Bayesian self-correction from 30-Second Daily Close logs.
 * Uses PRIOR_UNITS = 50 so one early outlier day does not distort True Cost After Waste,
 * while real shop data smoothly dominates as volume builds.
 */
export function computeEffectiveSpoilageRate(
  estimatedSpoilageRatePct: number,
  totalSoldUnits: number,
  totalSpoiledUnits: number
): number {
  const priorRate = Math.max(0, Math.min(0.95, (Number(estimatedSpoilageRatePct) || 0) / 100));
  const sold = Math.max(0, Number(totalSoldUnits) || 0);
  const spoiled = Math.max(0, Number(totalSpoiledUnits) || 0);
  const effectiveRate = (50 * priorRate + spoiled) / (50 + sold + spoiled);
  return Number((effectiveRate * 100).toFixed(2));
}

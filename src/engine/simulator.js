import { INDUSTRY_PROFILES } from '../data/industryProfiles.js';
import { getConfidenceProfile } from './calibration.js';
import { computeEffectiveCost } from './unitEconomics.js';

export const K_LOCATION = {
  Low: 0.75,
  Medium: 1.0,
  High: 1.30,
};

export const K_ROLE = {
  traffic_driver: 1.25,
  core: 1.0,
  specialty: 0.75,
};

export const K_SEASON = {
  Normal: 1.0,
  Festival: 0.75,
  Slow: 1.2,
};

export const M_PULSE = {
  Slow: 0.85,
  Normal: 1.0,
  Busy: 1.15,
};

export const OVERLAP_TIERS = {
  rarely: { id: 'rarely', label: 'Rarely (15%)', rate: 0.15 },
  sometimes: { id: 'sometimes', label: 'Sometimes (45%)', rate: 0.45 },
  often: { id: 'often', label: 'Often (75%)', rate: 0.75 },
};

const AREA_DEMAND_MULTIPLIERS = {
  'Residential Colony': { Normal: 0.98, Busy: 1.25, Festival: 1.05 },
  'Near College / Office': { Normal: 1.12, Busy: 0.90, Festival: 0.95 },
  'Hospital / Transit Zone': { Normal: 1.03, Busy: 1.03, Festival: 1.0 },
  'Main Market': { Normal: 1.0, Busy: 1.20, Festival: 1.10 },
  'Local Town': { Normal: 1.0, Busy: 1.12, Festival: 1.0 },
};

export function getAreaDemandMultipliers(areaArchetype) {
  return AREA_DEMAND_MULTIPLIERS[areaArchetype] || { Normal: 1.0, Busy: 1.15, Festival: 1.0 };
}

export function getCrowdBatchMultiplier(densityLabel) {
  if (densityLabel === 'High Crowd') return 1.2;
  if (densityLabel === 'Quiet Area') return 0.75;
  return 1.0;
}

export function getBaselineReactionScale(competition) {
  if (competition === 'Low') return 0.85;
  if (competition === 'High') return 1.25;
  return 1.0;
}

/**
 * Dynamic reaction factor:
 * E_eff = E_industry * shop_elasticity_modifier * K_location * K_role * K_direction * K_season
 */
export function computeEffectiveElasticity({ shopContext, item, newPrice, season = 'Normal' }) {
  const profile = INDUSTRY_PROFILES[shopContext?.shop_type] || INDUSTRY_PROFILES.kirana;
  const eInd = profile.E_ind;
  const shopMod = Math.max(0.3, Math.min(2.0, Number(shopContext?.shop_elasticity_modifier) || 1.0));
  const kLocation = K_LOCATION[shopContext?.competition] ?? 1.0;
  const kRole = K_ROLE[item?.item_role] ?? 1.0;

  const p0 = Math.max(0.01, Number(item?.selling_price) || 1);
  const pNew = Math.max(0.01, Number(newPrice) || p0);

  let kDirection = 1.0;
  if (pNew > p0) kDirection = 1.15;
  else if (pNew < p0) kDirection = 0.75;

  let kSeason = K_SEASON[season] ?? 1.0;
  if (season === 'Festival' && item?.is_festival_special) {
    kSeason = 0.65;
  }

  const eEff = eInd * shopMod * kLocation * kRole * kDirection * kSeason;

  return {
    eEff,
    eInd,
    shopMod,
    kLocation,
    kRole,
    kDirection,
    kSeason,
    profile,
  };
}

/**
 * Seasonal demand multiplier S(t) with festival split:
 * - is_festival_special gets 1.8x-2.2x buff (default 2.0x)
 * - regular sibling during festival gets damped seasonal lift: 1 + (S_base - 1) * 0.80
 */
export function computeSeasonalMultiplier(profile, item, season = 'Normal', festivalBuff = 2.0) {
  if (season === 'Slow') return 0.85;
  if (season === 'Festival') {
    if (item?.is_festival_special) {
      return Math.min(2.2, Math.max(1.8, Number(festivalBuff) || 2.0));
    }
    return 1 + (profile.S_peak - 1) * 0.80;
  }
  return 1.0;
}

function formatRupeesPlain(value) {
  const num = Math.round(Number(value) || 0);
  return `${num < 0 ? '-' : ''}₹${new Intl.NumberFormat('en-IN').format(Math.abs(num))}`;
}

/**
 * Flexes E_eff by ±sigma to build a Low-to-High demand & profit range.
 */
function computeFlexedProfitBand({
  qBase,
  sMult,
  mPulse,
  priceRatio,
  eEff,
  sigma,
  unitMargin,
  qCap = null,
  demandMultiplier = 1.0,
  fixedAdjustmentFn = null,
}) {
  const rawMid = qBase * sMult * mPulse * Math.pow(priceRatio, eEff) * demandMultiplier;

  let rawA;
  let rawB;
  if (Math.abs(priceRatio - 1) < 0.001) {
    rawA = rawMid * (1 - sigma * 0.5);
    rawB = rawMid * (1 + sigma * 0.5);
  } else {
    rawA = qBase * sMult * mPulse * Math.pow(priceRatio, eEff * (1 - sigma)) * demandMultiplier;
    rawB = qBase * sMult * mPulse * Math.pow(priceRatio, eEff * (1 + sigma)) * demandMultiplier;
  }

  const capFn = (q) => (qCap ? Math.min(q, qCap) : q);
  const qMid = capFn(rawMid);
  const q1 = capFn(rawA);
  const q2 = capFn(rawB);

  const calcProfit = (q) => {
    const adj = fixedAdjustmentFn ? fixedAdjustmentFn(q) : 0;
    return q * unitMargin + adj;
  };

  const pMid = calcProfit(qMid);
  const p1 = calcProfit(q1);
  const p2 = calcProfit(q2);

  return {
    qRawMid: rawMid,
    qMid,
    qLow: Math.min(q1, q2),
    qHigh: Math.max(q1, q2),
    low: Math.min(p1, p2),
    mid: pMid,
    high: Math.max(p1, p2),
  };
}

/**
 * Mode 1: Price Change
 * Guardrails #1 (Below-cost & >25% swing), #3 (Traffic-driver net walk-in halo & MRP lock),
 * #5 (Capacity wall & helper check), and Loose vs. Branded Price Ceiling.
 */
export function simulatePriceChange({
  shopContext,
  item,
  newPrice,
  season = 'Normal',
  dayPulse = 'Normal',
  festivalBuff = 2.0,
  helperWagePerDay = 400,
  helperExtraCapacity = 40,
  customerReactionScale = 1.0,
}) {
  const p0 = Math.max(0.01, Number(item.selling_price) || 1);
  const mrpLimit = item.is_mrp_capped ? Number(item.mrp) || p0 : Infinity;
  const requestedPrice = Math.max(0.01, Number(newPrice) || p0);
  const effectiveNewPrice = item.is_mrp_capped ? Math.min(requestedPrice, mrpLimit) : requestedPrice;
  const mrpLocked = Boolean(item.is_mrp_capped && requestedPrice >= mrpLimit);

  const cEff = computeEffectiveCost(item.direct_cost, item.spoilage_rate);
  const m0 = p0 - cEff;
  const mNew = effectiveNewPrice - cEff;

  const pctChange = (effectiveNewPrice - p0) / p0;
  const isExtremeMove = Math.abs(pctChange) > 0.25;
  const isBelowCost = effectiveNewPrice <= cEff;

  // Loose vs. Branded Price Ceiling Guardrail
  const isLooseItem = Boolean(item.is_loose_item);
  const brandedEquivalentPrice = isLooseItem
    ? Number(item.branded_equivalent_price) > 0
      ? Number(item.branded_equivalent_price)
      : Math.round(p0 * 1.15)
    : null;
  const isLooseBrandedCeilingHit = Boolean(
    isLooseItem && brandedEquivalentPrice !== null && effectiveNewPrice >= brandedEquivalentPrice
  );
  const looseDemandMultiplier = isLooseBrandedCeilingHit
    ? Math.max(0.25, 0.50 * Math.pow(brandedEquivalentPrice / effectiveNewPrice, 3))
    : 1.0;

  const confidence = getConfidenceProfile(shopContext?.days_active, isExtremeMove);
  const reaction = computeEffectiveElasticity({
    shopContext,
    item,
    newPrice: effectiveNewPrice,
    season,
  });

  const areaMults = getAreaDemandMultipliers(shopContext?.location_profile?.area_archetype);
  const sMult =
    computeSeasonalMultiplier(reaction.profile, item, season, festivalBuff) *
    (season === 'Festival' ? areaMults.Festival : 1.0);
  const mPulse =
    dayPulse === 'Busy'
      ? areaMults.Busy
      : dayPulse === 'Normal'
        ? areaMults.Normal
        : M_PULSE[dayPulse] ?? 1.0;
  const qBase = Math.max(0, Number(item.baseline_daily_units) || 0);
  const qCap = item.daily_capacity ? Math.max(1, Number(item.daily_capacity)) : null;

  const isTrafficDriver = item.item_role === 'traffic_driver';
  const isHike = effectiveNewPrice > p0;
  const companionMargin = Math.max(
    0,
    Number(shopContext?.avg_companion_basket_margin) || reaction.profile.default_companion_margin
  );

  // Guardrail #3: lost_units * 0.60 * avg_companion_basket_margin subtracted on price hike
  const expectedAtOldPrice = qCap ? Math.min(qBase * sMult * mPulse, qCap) : qBase * sMult * mPulse;
  const haloFn = (qReal) => {
    if (!isTrafficDriver || !isHike) return 0;
    const lostUnits = Math.max(0, expectedAtOldPrice - qReal);
    return -(lostUnits * 0.60 * companionMargin);
  };

  const reactionScale = Math.max(
    0.3,
    Math.min(2.0, Number(customerReactionScale) || getBaselineReactionScale(shopContext?.competition))
  );
  const effectiveE = reaction.eEff * reactionScale;

  const profitBand = computeFlexedProfitBand({
    qBase,
    sMult,
    mPulse,
    priceRatio: effectiveNewPrice / p0,
    eEff: effectiveE,
    sigma: confidence.sigma,
    unitMargin: mNew,
    qCap,
    demandMultiplier: looseDemandMultiplier,
    fixedAdjustmentFn: haloFn,
  });

  const walkInBasketLoss = Math.abs(haloFn(profitBand.qMid));
  const lostUnitsOnHike = isHike ? Math.max(0, expectedAtOldPrice - profitBand.qMid) : 0;

  // Guardrail #5: Capacity Wall & Temporary Helper Check
  const capacityHit = qCap !== null && profitBand.qRawMid > qCap;
  const unmetDemand = capacityHit ? profitBand.qRawMid - qCap : 0;
  const helperBreakEvenPlates = mNew > 0 ? Math.ceil(helperWagePerDay / mNew) : Infinity;
  const helperAddedUnits = capacityHit ? Math.min(unmetDemand, helperExtraCapacity) : 0;
  const helperNetGain = capacityHit ? helperAddedUnits * mNew - helperWagePerDay : 0;

  // Pure Break-Even Volume: Q_BE = (Q_base * M_0) / M_new
  const qBreakEven = mNew > 0 ? (qBase * m0) / mNew : Infinity;
  const baselineDailyProfit = qBase * m0;

  // Net Walk-In Basket Profit Change (strictly item profit change minus walk-in basket loss)
  const itemDailyProfitChange = profitBand.qMid * mNew - baselineDailyProfit;
  const netDailyProfitChange = itemDailyProfitChange - walkInBasketLoss;
  const netChangeBand = {
    low: profitBand.low - baselineDailyProfit,
    mid: netDailyProfitChange,
    high: profitBand.high - baselineDailyProfit,
  };

  const isCalibratingOrEstimate = confidence.badge !== 'Trained on Your Shop';
  const walkInEatsOver35Pct =
    walkInBasketLoss > 0 && itemDailyProfitChange > 0 && walkInBasketLoss > 0.35 * itemDailyProfitChange;

  // Zero-Change State Check (when test price equals current price under normal conditions)
  const isZeroPriceChange =
    Math.abs(effectiveNewPrice - p0) < 0.01 && season === 'Normal' && dayPulse === 'Normal';

  if (isZeroPriceChange) {
    return {
      mode: 'price_change',
      isZeroChange: true,
      oldPrice: p0,
      newPrice: p0,
      mrpLocked,
      mrpLimit: item.is_mrp_capped ? mrpLimit : null,
      isLooseItem,
      brandedEquivalentPrice,
      isLooseBrandedCeilingHit: false,
      cEff,
      m0,
      mNew: m0,
      pctChange: 0,
      isBelowCost,
      isExtremeMove: false,
      confidence,
      eEff: effectiveE,
      customerReactionScale: reactionScale,
      sMult,
      qBase,
      qReal: qBase,
      qRaw: qBase,
      qCap,
      capacityHit: false,
      unmetDemand: 0,
      helperCheck: null,
      haloLoss: 0,
      walkInBasketLoss: 0,
      itemDailyProfitChange: 0,
      netDailyProfitChange: 0,
      netChangeBand: { low: 0, mid: 0, high: 0 },
      lostUnitsOnHike: 0,
      qBreakEven: qBase,
      baselineDailyProfit,
      profitBand: {
        qRawMid: qBase,
        qMid: qBase,
        qLow: qBase,
        qHigh: qBase,
        low: baselineDailyProfit,
        mid: baselineDailyProfit,
        high: baselineDailyProfit,
      },
      deltaMid: 0,
      verdictStatus: 'ready',
      verdictLabel: 'MOVE THE SLIDER TO TEST',
      verdict: 'Slide left or right to see how your profit changes.',
      takeaway: 'Slide left or right to test a price cut or price hike.',
    };
  }

  let verdictStatus = 'worth_trying'; // 'worth_trying' | 'risky' | 'bad_call' | 'ready'
  let verdictLabel = 'GOOD IDEA';
  let verdict = '';
  let takeaway = '';

  if (isBelowCost) {
    verdictStatus = 'bad_call';
    verdictLabel = 'NOT A GOOD IDEA';
    verdict = `Selling at ${formatRupeesPlain(effectiveNewPrice)} loses money—your real cost after waste is ₹${cEff.toFixed(1)}.`;
    takeaway = `Keep the price above ₹${Math.ceil(cEff + 1)} so every piece brings cash.`;
  } else if (isLooseBrandedCeilingHit) {
    verdictStatus = 'bad_call';
    verdictLabel = 'NOT A GOOD IDEA';
    verdict = `At ${formatRupeesPlain(effectiveNewPrice)}, loose stock costs more than branded packs (~${formatRupeesPlain(brandedEquivalentPrice)}). Buyers will pick the branded pack instead.`;
    takeaway = `Keep loose price well below ${formatRupeesPlain(brandedEquivalentPrice)} (try ${formatRupeesPlain(Math.max(p0, brandedEquivalentPrice - 15))}) so shoppers still pick loose.`;
  } else if (isTrafficDriver && isHike && (netDailyProfitChange <= 0 || netChangeBand.low < 0)) {
    verdictStatus = 'bad_call';
    verdictLabel = 'NOT A GOOD IDEA';
    verdict = 'Fewer walk-ins cost more on other items than this price hike earns.';
    takeaway = `Keep ${item.name} priced near ${formatRupeesPlain(p0)} to bring buyers in for other items.`;
  } else if (netDailyProfitChange > 0 && walkInEatsOver35Pct && isCalibratingOrEstimate) {
    verdictStatus = 'risky';
    verdictLabel = 'BE CAREFUL';
    verdict = `Loss on other items (${formatRupeesPlain(walkInBasketLoss)}/day) eats over a third of this item's gain.`;
    takeaway = `Try a smaller ₹${Math.max(1, Math.round(Math.abs(effectiveNewPrice - p0) / 2))} step first while DukaanSim learns your shop.`;
  } else if (capacityHit) {
    verdictStatus = netDailyProfitChange > 0 ? 'risky' : 'bad_call';
    verdictLabel = netDailyProfitChange > 0 ? 'BE CAREFUL' : 'NOT A GOOD IDEA';
    verdict = `Hits your ${qCap}/day limit—about ${Math.round(unmetDemand)} buyers/day go away empty-handed.`;
    takeaway =
      helperNetGain > 0
        ? `A ₹${helperWagePerDay}/day helper pays off after ${helperBreakEvenPlates} extra units (+${formatRupeesPlain(helperNetGain)}/day).`
        : `Raise price slightly instead of turning away buyers at the counter.`;
  } else if (netDailyProfitChange > 15) {
    verdictStatus = 'worth_trying';
    verdictLabel = 'GOOD IDEA';
    verdict = `Extra cash rises by ~${formatRupeesPlain(netDailyProfitChange)}/day (${formatRupeesPlain(netDailyProfitChange * 30)}/month).`;
    takeaway = isExtremeMove
      ? `Try this in smaller ₹${Math.max(1, Math.round(Math.abs(effectiveNewPrice - p0) / 2))} steps first.`
      : `Use this price for 14 days and save sales so DukaanSim learns your buyers.`;
  } else if (netDailyProfitChange <= -15) {
    verdictStatus = 'bad_call';
    verdictLabel = 'NOT A GOOD IDEA';
    verdict = `Cash you keep drops by ~${formatRupeesPlain(Math.abs(netDailyProfitChange))}/day (${formatRupeesPlain(Math.abs(netDailyProfitChange) * 30)}/month).`;
    takeaway = `Stick to ${formatRupeesPlain(p0)} or test a gentler ₹${Math.max(1, Math.round(Math.abs(effectiveNewPrice - p0) / 2))} change.`;
  } else {
    verdictStatus = 'risky';
    verdictLabel = 'BE CAREFUL';
    verdict = `Almost no gain: cash you keep changes by only ~${formatRupeesPlain(netDailyProfitChange)}/day.`;
    takeaway = `Not worth upsetting regular buyers unless matching nearby shop prices.`;
  }

  const compCount = shopContext?.location_profile?.competitor_count;
  const highCompLocalNote =
    shopContext?.competition === 'High' && pctChange >= 0.08
      ? `${compCount ?? '7+'} nearby ${reaction.profile.shortLabel.toLowerCase()} shops detected within 1 km—big hikes risk losing regulars.`
      : null;

  return {
    mode: 'price_change',
    isZeroChange: false,
    highCompLocalNote,
    oldPrice: p0,
    newPrice: effectiveNewPrice,
    mrpLocked,
    mrpLimit: item.is_mrp_capped ? mrpLimit : null,
    isLooseItem,
    brandedEquivalentPrice,
    isLooseBrandedCeilingHit,
    cEff,
    m0,
    mNew,
    pctChange,
    isBelowCost,
    isExtremeMove,
    confidence,
    eEff: effectiveE,
    customerReactionScale: reactionScale,
    sMult,
    qBase,
    qReal: profitBand.qMid,
    qRaw: profitBand.qRawMid,
    qCap,
    capacityHit,
    unmetDemand,
    helperCheck: capacityHit
      ? {
          helperWagePerDay,
          helperExtraCapacity,
          helperBreakEvenPlates,
          helperAddedUnits,
          helperNetGain,
          worthHiring: helperNetGain > 0 && mNew > 0,
        }
      : null,
    haloLoss: walkInBasketLoss,
    walkInBasketLoss,
    itemDailyProfitChange,
    netDailyProfitChange,
    netChangeBand,
    lostUnitsOnHike,
    qBreakEven,
    baselineDailyProfit,
    profitBand,
    deltaMid: netDailyProfitChange,
    verdictStatus,
    verdictLabel,
    verdict,
    takeaway,
  };
}

/**
 * Mode 2: Discount / Clearance
 * Guardrails #1, #2 (Grow Regular Sales with alpha=0.20 vs Clear Expiring Stock), #4 (Crowded Bazaar Price-War Split)
 */
export function simulateDiscount({
  shopContext,
  item,
  discountPct = 12,
  intent = 'grow_regular', // 'grow_regular' | 'clear_stock'
  stockToClearUnits = 25,
  alphaCannibalization = 0.20,
}) {
  const p0 = Math.max(0.01, Number(item.selling_price) || 1);
  const disc = Math.min(80, Math.max(1, Number(discountPct) || 10)) / 100;
  const pNew = p0 * (1 - disc);

  const cEff = computeEffectiveCost(item.direct_cost, item.spoilage_rate);
  const m0 = p0 - cEff;
  const mNew = pNew - cEff;

  const isBelowCost = pNew <= cEff;
  const isExtremeMove = disc > 0.25;
  const confidence = getConfidenceProfile(shopContext?.days_active, isExtremeMove);

  if (intent === 'clear_stock') {
    const qCleared = Math.max(1, Number(stockToClearUnits) || 1);
    const cashRecovered = qCleared * pNew;
    const spoilageLossIfUnsold = 0;

    return {
      mode: 'discount',
      intent,
      oldPrice: p0,
      newPrice: pNew,
      discountPct: disc * 100,
      cEff,
      m0,
      mNew,
      isBelowCost,
      isExtremeMove,
      confidence,
      clearStock: {
        qCleared,
        cashRecovered,
        spoilageLossIfUnsold,
      },
      profitBand: {
        low: cashRecovered * (1 - confidence.sigma * 0.4),
        mid: cashRecovered,
        high: cashRecovered,
      },
      verdict: `Clearance recovers ₹${Math.round(cashRecovered)} cash instead of ₹0 from spoiled or dead stock.`,
      takeaway: `Put a quick "Today Only" tag on these ${qCleared} units to turn old stock back into cash.`,
    };
  }

  // Regular sales discount
  const qBase = Math.max(0, Number(item.baseline_daily_units) || 0);
  const qCap = item.daily_capacity ? Math.max(1, Number(item.daily_capacity)) : null;
  const reaction = computeEffectiveElasticity({
    shopContext,
    item,
    newPrice: pNew,
    season: 'Normal',
  });

  // Sibling overlap alpha = 0.20 on extra units
  const siblingOverlapFn = (qReal) => {
    const extra = Math.max(0, qReal - qBase);
    return -(extra * alphaCannibalization * Math.max(0, m0 * 0.85));
  };

  const profitBand = computeFlexedProfitBand({
    qBase,
    sMult: 1.0,
    mPulse: 1.0,
    priceRatio: pNew / p0,
    eEff: reaction.eEff,
    sigma: confidence.sigma,
    unitMargin: mNew,
    qCap,
    fixedAdjustmentFn: siblingOverlapFn,
  });

  const qBreakEven = mNew > 0 ? (qBase * m0) / mNew : Infinity;
  const baselineDailyProfit = qBase * m0;
  const deltaMid = profitBand.mid - baselineDailyProfit;
  const siblingDrag = Math.abs(siblingOverlapFn(profitBand.qMid));

  // Guardrail #4: Crowded Bazaar Price-War Split
  const isPriceWarRisk = shopContext?.competition === 'High' && disc > 0.10;
  let priceWarSplit = null;

  if (isPriceWarRisk) {
    const soloBand = computeFlexedProfitBand({
      qBase,
      sMult: 1.0,
      mPulse: 1.0,
      priceRatio: pNew / p0,
      eEff: -2.5,
      sigma: confidence.sigma,
      unitMargin: mNew,
      qCap,
      fixedAdjustmentFn: siblingOverlapFn,
    });
    const marketBand = computeFlexedProfitBand({
      qBase,
      sMult: 1.0,
      mPulse: 1.0,
      priceRatio: pNew / p0,
      eEff: -0.4,
      sigma: confidence.sigma,
      unitMargin: mNew,
      qCap,
      fixedAdjustmentFn: siblingOverlapFn,
    });

    priceWarSplit = {
      ignore: {
        label: 'If Nearby Shops Ignore You',
        eUsed: -2.5,
        units: soloBand.qMid,
        profitBand: soloBand,
        deltaMid: soloBand.mid - baselineDailyProfit,
      },
      match: {
        label: 'If Nearby Shops Match Price',
        eUsed: -0.4,
        units: marketBand.qMid,
        profitBand: marketBand,
        deltaMid: marketBand.mid - baselineDailyProfit,
      },
    };
  }

  let verdict = '';
  let takeaway = '';

  if (isBelowCost) {
    verdict = `Profit trap: ₹${pNew.toFixed(0)} is below your real cost of ₹${cEff.toFixed(1)}.`;
    takeaway = `Only discount this deep if you are clearing expiring stock—not for regular sales.`;
  } else if (isPriceWarRisk && priceWarSplit.match.deltaMid < 0) {
    verdict = `Price-war warning: if neighbours match your ${Math.round(disc * 100)}% cut, you lose ~₹${Math.round(Math.abs(priceWarSplit.match.deltaMid))}/day.`;
    takeaway = `Keep regular discounts under 10% or offer a bundle instead of a straight price cut.`;
  } else if (deltaMid > 10) {
    verdict = `Extra volume covers the discount: ~₹${Math.round(deltaMid)}/day more take-home profit.`;
    takeaway = `Watch if you sell at least ${Math.ceil(qBreakEven)} units/day during the offer.`;
  } else {
    verdict = `Discount trap: you need ${Number.isFinite(qBreakEven) ? Math.ceil(qBreakEven) : '∞'} units/day just to break even.`;
    takeaway = `Skip the blanket discount—bundle this item with a high-margin product instead.`;
  }

  return {
    mode: 'discount',
    intent,
    oldPrice: p0,
    newPrice: pNew,
    discountPct: disc * 100,
    cEff,
    m0,
    mNew,
    isBelowCost,
    isExtremeMove,
    confidence,
    qBase,
    qReal: profitBand.qMid,
    qBreakEven,
    siblingDrag,
    baselineDailyProfit,
    profitBand,
    deltaMid,
    isPriceWarRisk,
    priceWarSplit,
    verdict,
    takeaway,
  };
}

/**
 * Mode 3: Supplier Cost Shock
 * Guardrail #6: Option A (Absorb Hike) vs Option B (Pass On ₹X) with seasonal reaction damping
 */
export function simulateSupplierCostShock({
  shopContext,
  item,
  newDirectCost,
  passOnAmount = 0,
  season = 'Normal',
}) {
  const p0 = Math.max(0.01, Number(item.selling_price) || 1);
  const cOld = Math.max(0, Number(item.direct_cost) || 0);
  const cNew = Math.max(0, Number(newDirectCost) || cOld);
  const w = Math.min(0.95, Math.max(0, Number(item.spoilage_rate) || 0));

  const cEffOld = computeEffectiveCost(cOld, w);
  const cEffNew = computeEffectiveCost(cNew, w);
  const mOld = p0 - cEffOld;

  const qBase = Math.max(0, Number(item.baseline_daily_units) || 0);
  const qCap = item.daily_capacity ? Math.max(1, Number(item.daily_capacity)) : null;
  const confidence = getConfidenceProfile(shopContext?.days_active, false);

  // Option A: Absorb Hike (keep P0)
  const mAbsorb = p0 - cEffNew;
  const profile = INDUSTRY_PROFILES[shopContext?.shop_type] || INDUSTRY_PROFILES.kirana;
  const sMult = computeSeasonalMultiplier(profile, item, season);
  const absorbBand = computeFlexedProfitBand({
    qBase,
    sMult,
    mPulse: 1.0,
    priceRatio: 1.0,
    eEff: profile.E_ind,
    sigma: confidence.sigma,
    unitMargin: mAbsorb,
    qCap,
  });

  // Option B: Pass On ₹X (subject to MRP cap if applicable)
  const rawPassPrice = p0 + Math.max(0, Number(passOnAmount) || 0);
  const mrpLimit = item.is_mrp_capped ? Number(item.mrp) || p0 : Infinity;
  const pPass = item.is_mrp_capped ? Math.min(rawPassPrice, mrpLimit) : rawPassPrice;
  const mrpLocked = Boolean(item.is_mrp_capped && rawPassPrice > mrpLimit);

  const mPass = pPass - cEffNew;
  const reaction = computeEffectiveElasticity({
    shopContext,
    item,
    newPrice: pPass,
    season,
  });

  const passBand = computeFlexedProfitBand({
    qBase,
    sMult,
    mPulse: 1.0,
    priceRatio: pPass / p0,
    eEff: reaction.eEff,
    sigma: confidence.sigma,
    unitMargin: mPass,
    qCap,
  });

  const beforeShockProfit = qBase * sMult * mOld;
  const winner = passBand.mid >= absorbBand.mid && !mrpLocked ? 'pass_on' : 'absorb';
  const gap = Math.abs(passBand.mid - absorbBand.mid);

  let verdict = '';
  let takeaway = '';

  if (mAbsorb <= 0 && mrpLocked) {
    verdict = `MRP lock blocks raising price above ₹${mrpLimit}, and absorbing ₹${cNew.toFixed(0)} cost loses money.`;
    takeaway = `Negotiate with your supplier or reduce shelf space for this item until MRP updates.`;
  } else if (winner === 'pass_on') {
    verdict = `Passing on ₹${(pPass - p0).toFixed(0)} beats absorbing the hike by ~₹${Math.round(gap)}/day.`;
    takeaway = `Update shelf price to ₹${pPass.toFixed(0)}; ${Math.round(passBand.qMid)} units/day still earn ₹${Math.round(passBand.mid)}/day.`;
  } else {
    verdict = `Better to absorb this cost hike: raising price drives too many buyers away (-₹${Math.round(gap)}/day worse).`;
    takeaway = `Keep price at ₹${p0.toFixed(0)} for now and ask your wholesaler for a bulk rebate.`;
  }

  return {
    mode: 'cost_shock',
    confidence,
    cOld,
    cNew,
    cEffOld,
    cEffNew,
    beforeShockProfit,
    mrpLocked,
    absorb: {
      price: p0,
      unitMargin: mAbsorb,
      units: absorbBand.qMid,
      profitBand: absorbBand,
      isBelowCost: p0 <= cEffNew,
    },
    passOn: {
      price: pPass,
      unitMargin: mPass,
      units: passBand.qMid,
      profitBand: passBand,
      isBelowCost: pPass <= cEffNew,
    },
    winner,
    profitBand: winner === 'pass_on' ? passBand : absorbBand,
    verdict,
    takeaway,
  };
}

/**
 * Mode 4: New Product Launch
 * Guardrails #7 (Perishable Safe Batch + C_limit) & #8 (60-Day Cash-Lock Ceiling for Non-Perishables)
 */
export function simulateNewProductLaunch({
  shopContext,
  sellingPrice,
  bulkDirectCost,
  estimatedDailyUnits,
  bulkOrderUnits,
  spoilageRate = 0.03,
  shelfLifeDays = 10,
  smallOrderPremiumPct = 0.08,
  isNonPerishable = false,
}) {
  const p = Math.max(0.01, Number(sellingPrice) || 1);
  const cBulk = Math.max(0.01, Number(bulkDirectCost) || 1);
  const qEst = Math.max(0.1, Number(estimatedDailyUnits) || 1);
  const qBulk = Math.max(1, Number(bulkOrderUnits) || 1);
  const w = Math.min(0.95, Math.max(0, Number(spoilageRate) || 0));
  const shelfLife = Math.max(1, Number(shelfLifeDays) || 1);
  const premium = Math.min(0.25, Math.max(0, Number(smallOrderPremiumPct) || 0.08));

  const confidence = getConfidenceProfile(shopContext?.days_active, false);
  const qLow = qEst * (1 - confidence.sigma);

  // Guardrail #7 + Crowd Density Scaling: Q_safe = floor(Q_low * shelf_life_days * 0.85 * crowd_mult)
  const densityLabel = shopContext?.location_profile?.density_label || 'Medium Crowd';
  const crowdBatchMultiplier = getCrowdBatchMultiplier(densityLabel);
  const qSafe = Math.max(1, Math.floor(qLow * shelfLife * 0.85 * crowdBatchMultiplier));
  const cSmall = cBulk * (1 + premium);

  const demandCapExpected = qEst * shelfLife;
  const demandCapLow = qLow * shelfLife;

  const bulkSoldExpected = Math.min(qBulk * (1 - w), demandCapExpected);
  const bulkSoldLow = Math.min(qBulk * (1 - w), demandCapLow);
  const bulkCashNeeded = qBulk * cBulk;
  const profitBulk = bulkSoldExpected * p - bulkCashNeeded;
  const profitBulkLow = bulkSoldLow * p - bulkCashNeeded;
  const bulkUnsoldUnits = Math.max(0, qBulk * (1 - w) - demandCapExpected);

  const safeSoldExpected = Math.min(qSafe * (1 - w), demandCapExpected);
  const safeSoldLow = Math.min(qSafe * (1 - w), demandCapLow);
  const safeCashNeeded = qSafe * cSmall;
  const profitSafe = safeSoldExpected * p - safeCashNeeded;
  const profitSafeLow = safeSoldLow * p - safeCashNeeded;

  // Max Worth-It Cost: C_limit = P - (Profit_bulk / Q_safe)
  const rawCLimit = profitBulk > 0 ? p - profitBulk / qSafe : p;
  const cLimit = Math.max(0, Math.min(p, rawCLimit));

  // Guardrail #8: 60-Day Cash-Lock Ceiling for Non-Perishables
  const paybackDays = bulkCashNeeded / Math.max(0.01, qEst * p);
  const triggersCashLockCeiling = Boolean(isNonPerishable && paybackDays > 60);

  let cashLockComparison = null;
  if (triggersCashLockCeiling) {
    const q60 = Math.max(1, Math.floor(qEst * 60));
    const batch60Cost = q60 * cSmall;
    const bulkMonthlyProfit = Math.min(qEst * 30, qBulk * (1 - w)) * (p - cBulk / (1 - w));
    const batch60MonthlyProfit = Math.min(qEst * 30, q60 * (1 - w)) * (p - cSmall / (1 - w));

    const bulkReturnPer1000 = bulkCashNeeded > 0 ? (bulkMonthlyProfit / bulkCashNeeded) * 1000 : 0;
    const batch60ReturnPer1000 = batch60Cost > 0 ? (batch60MonthlyProfit / batch60Cost) * 1000 : 0;

    cashLockComparison = {
      paybackDays,
      q60,
      bulkCashNeeded,
      batch60CashNeeded: batch60Cost,
      cashFreed: Math.max(0, bulkCashNeeded - batch60Cost),
      bulkReturnPer1000,
      batch60ReturnPer1000,
    };
  }

  let verdict = '';
  let takeaway = '';

  if (triggersCashLockCeiling) {
    verdict = `Cash locked for ${Math.round(paybackDays)} days: a 60-day batch earns ₹${Math.round(cashLockComparison.batch60ReturnPer1000)}/mo per ₹1,000 vs ₹${Math.round(cashLockComparison.bulkReturnPer1000)} in bulk.`;
    takeaway = `Order ${cashLockComparison.q60} units instead of ${qBulk} and keep ₹${Math.round(cashLockComparison.cashFreed)} working cash free.`;
  } else if (profitSafe >= profitBulk || profitBulkLow < 0) {
    verdict = `Start with Safe Batch (${qSafe} units): bulk risks losing ₹${Math.round(Math.abs(Math.min(0, profitBulkLow)))} if demand is slow.`;
    takeaway = `Worth paying up to ₹${cLimit.toFixed(1)}/unit for the safe trial batch before committing to bulk.`;
  } else {
    verdict = `Bulk deal adds ~₹${Math.round(profitBulk - profitSafe)} over the safe batch without excess waste.`;
    takeaway = `Even if small-order cost stays under ₹${cLimit.toFixed(1)}/unit, safe trial beats bulk risk.`;
  }

  return {
    mode: 'new_product',
    confidence,
    densityLabel,
    crowdBatchMultiplier,
    isNonPerishable,
    qLow,
    qSafe,
    cBulk,
    cSmall,
    cLimit,
    bulkOrder: {
      units: qBulk,
      cashNeeded: bulkCashNeeded,
      expectedProfit: profitBulk,
      lowProfit: profitBulkLow,
      unsoldUnits: bulkUnsoldUnits,
    },
    safeBatch: {
      units: qSafe,
      cashNeeded: safeCashNeeded,
      expectedProfit: profitSafe,
      lowProfit: profitSafeLow,
    },
    paybackDays,
    triggersCashLockCeiling,
    cashLockComparison,
    profitBand: {
      low: profitSafeLow,
      mid: profitSafe,
      high: Math.max(profitSafe, profitBulk),
    },
    verdict,
    takeaway,
  };
}

/**
 * Mode 5: Multi-Item Combo / Bundle Simulator
 * Supports 2+ items with quantities, special gift box/hamper cost, weighted baseline,
 * bottleneck free-riders, and all 7 multi-item guardrails.
 */
export function simulateCombo({
  shopContext,
  selectedItems = [],
  comboPrice,
  overlapRate = 0.45,
  expectedUpgraders = 20,
  extraBoxCost = 0,
}) {
  const normalized = (selectedItems || [])
    .filter((entry) => entry && entry.item)
    .map((entry) => {
      const item = entry.item;
      const qty = Math.max(1, Math.round(Number(entry.qty) || 1));
      const p = Math.max(0.01, Number(item.selling_price) || 1);
      const cEff = computeEffectiveCost(item.direct_cost, item.spoilage_rate);
      const unitMargin = p - cEff;
      const q0 = Math.max(0, Number(item.baseline_daily_units) || 0);
      const w = Math.min(0.95, Math.max(0, Number(item.spoilage_rate) || 0));
      const mrpUnit = item.is_mrp_capped ? Number(item.mrp) || p : p;
      return { item, qty, p, cEff, unitMargin, q0, w, mrpUnit };
    });

  const boxCost = Math.max(0, Number(extraBoxCost) || 0);
  const parsedOverlap = overlapRate === undefined || overlapRate === null ? 0.45 : Number(overlapRate);
  const overlap = Math.min(0.95, Math.max(0, Number.isFinite(parsedOverlap) ? parsedOverlap : 0.45));
  const upgradersWeekly = Math.max(0, Number(expectedUpgraders) || 0);

  if (normalized.length < 2) {
    const confidence = getConfidenceProfile(shopContext?.days_active, false);
    return {
      mode: 'combo',
      confidence,
      individualTotalPrice: 0,
      effectiveItemsCost: 0,
      effectiveComboCost: boxCost,
      individualTotalMargin: 0,
      comboPrice: Math.max(0, Number(comboPrice) || 0),
      comboDiscount: 0,
      comboMargin: 0,
      mAnchor: 0,
      mBaseline: 0,
      extraMarginPerUpgrader: 0,
      bottleneckWeeklyUnits: 0,
      freeRiders: 0,
      expectedUpgraders: upgradersWeekly,
      netWeeklyProfitDelta: 0,
      breakEvenRatio: Infinity,
      breakEvenRatioText: '',
      profitBand: { low: 0, mid: 0, high: 0 },
      guardrails: {
        isBelowCost: false,
        belowCostLoss: 0,
        isNonDiscount: false,
        isOverDiscounted: false,
        isMixedShelfLife: false,
        spoilageSpread: 0,
        capacityAlerts: [],
        hasCapacityWarning: false,
        hasMrpCap: false,
        mrpCeiling: Infinity,
        mrpLocked: false,
        pharmacyCaution: false,
      },
      verdict: 'Pick at least 2 items to test a combo.',
      takeaway: 'Add a second item to see likely weekly profit.',
    };
  }

  // Combined Totals & Legal MRP Ceiling
  const individualTotalPrice = normalized.reduce((sum, e) => sum + e.qty * e.p, 0);
  const effectiveItemsCost = normalized.reduce((sum, e) => sum + e.qty * e.cEff, 0);
  const effectiveComboCost = effectiveItemsCost + boxCost;
  const individualTotalMargin = individualTotalPrice - effectiveItemsCost;

  const hasMrpCap = normalized.some((e) => Boolean(e.item.is_mrp_capped));
  const mrpCeiling = normalized.reduce((sum, e) => sum + e.qty * e.mrpUnit, 0);

  const requestedPrice = Math.max(0.01, Number(comboPrice) || individualTotalPrice);
  const effectiveComboPrice = hasMrpCap ? Math.min(requestedPrice, mrpCeiling) : requestedPrice;
  const mrpLocked = Boolean(hasMrpCap && requestedPrice > mrpCeiling);

  const comboDiscount = individualTotalPrice - effectiveComboPrice;
  const comboMargin = effectiveComboPrice - effectiveComboCost;

  // Confidence band (force Low if discount/swing > 25%)
  const isExtremeMove =
    individualTotalPrice > 0 && Math.abs(comboDiscount) / individualTotalPrice > 0.25;
  const confidence = getConfidenceProfile(shopContext?.days_active, isExtremeMove);

  // Anchor Item = highest-volume item in selectedItems
  const anchorEntry = normalized.reduce((best, curr) => (curr.q0 > best.q0 ? curr : best), normalized[0]);
  const mAnchor = anchorEntry.unitMargin;

  // Weighted Baseline Margin: M_baseline = M_anchor + overlapRate * (individualTotalMargin - M_anchor)
  const mBaseline = mAnchor + overlap * (individualTotalMargin - mAnchor);
  const extraMarginPerUpgrader = comboMargin - mBaseline;

  // Bottleneck Free-Riders: min((Q0_i * 7) / qty_i) across all selected items
  const bottleneckWeeklyUnits = Math.min(
    ...normalized.map((e) => (e.q0 * 7) / e.qty)
  );
  const freeRiders = bottleneckWeeklyUnits * overlap;

  // Net Weekly Profit Impact
  const upgraderGainWeekly = upgradersWeekly * extraMarginPerUpgrader;
  const freeRiderCostWeekly = freeRiders * comboDiscount;
  const netWeeklyProfitDelta = upgraderGainWeekly - freeRiderCostWeekly;

  const profitBand = {
    low:
      netWeeklyProfitDelta >= 0
        ? netWeeklyProfitDelta * (1 - confidence.sigma)
        : netWeeklyProfitDelta * (1 + confidence.sigma),
    mid: netWeeklyProfitDelta,
    high:
      netWeeklyProfitDelta >= 0
        ? netWeeklyProfitDelta * (1 + confidence.sigma)
        : netWeeklyProfitDelta * (1 - confidence.sigma),
  };

  // Break-Even Ratio
  const breakEvenRatio =
    extraMarginPerUpgrader > 0 && comboDiscount > 0
      ? comboDiscount / extraMarginPerUpgrader
      : Infinity;
  const breakEvenRatioText = Number.isFinite(breakEvenRatio)
    ? `For every 1 regular already buying all these items together, you need ${breakEvenRatio.toFixed(1)} buyers to upgrade to break even.`
    : '';

  // Guardrails 1-7
  const isBelowCost = effectiveComboPrice <= effectiveComboCost;
  const belowCostLoss = isBelowCost ? effectiveComboCost - effectiveComboPrice : 0;
  const isNonDiscount = effectiveComboPrice >= individualTotalPrice;
  const isOverDiscounted = comboMargin <= mBaseline || comboMargin <= mAnchor;

  const spoilages = normalized.map((e) => e.w);
  const spoilageSpread = Math.max(...spoilages) - Math.min(...spoilages);
  const isMixedShelfLife = spoilageSpread >= 0.05;

  // Guardrail 5: Multi-Quantity Capacity Scaling
  const dailyComboUnits = (upgradersWeekly + freeRiders) / 7;
  const capacityAlerts = normalized
    .filter((e) => e.item.daily_capacity && Number(e.item.daily_capacity) > 0)
    .map((e) => {
      const qCap = Number(e.item.daily_capacity);
      const totalDailyDemand = e.q0 + dailyComboUnits * e.qty;
      const pctOfCap = (totalDailyDemand / qCap) * 100;
      return {
        itemId: e.item.id,
        name: e.item.name,
        qty: e.qty,
        qCap,
        totalDailyDemand,
        fulfilledOutput: Math.min(totalDailyDemand, qCap),
        pctOfCap,
        exceeds85Pct: totalDailyDemand > 0.85 * qCap,
        exceeds100Pct: totalDailyDemand > qCap,
      };
    })
    .filter((a) => a.exceeds85Pct);

  const hasCapacityWarning = capacityAlerts.length > 0;

  // Guardrail 7: Pharmacy Regulatory Caution
  const isPharmacy = String(shopContext?.shop_type || '').toLowerCase() === 'pharmacy';
  const hasMedicineStrip = normalized.some(
    (e) =>
      Boolean(e.item.is_medicine_strip) ||
      /strip|tablet|capsule|medicine|paracetamol/i.test(e.item.name)
  );
  const pharmacyCaution = isPharmacy && hasMedicineStrip;

  let verdict = '';
  let takeaway = '';

  if (isBelowCost) {
    verdict = `Loss alert: you lose ₹${belowCostLoss.toFixed(1)} on every combo sold.`;
    takeaway = `Raise combo price above ₹${Math.ceil(effectiveComboCost + 2)} before offering this bundle.`;
  } else if (isNonDiscount) {
    verdict = `Combo price (₹${effectiveComboPrice.toFixed(0)}) is not cheaper than buying items separately (₹${individualTotalPrice.toFixed(0)}).`;
    takeaway = `Offer at least a small ₹5–₹15 saving (or include a gift box value) so buyers switch to the combo.`;
  } else if (isOverDiscounted) {
    verdict = `Over-discounted bundle: combo profit (₹${comboMargin.toFixed(1)}) is less than normal standalone sales (₹${mBaseline.toFixed(1)}).`;
    takeaway = `Cut the combo discount or remove extra box cost so every upgrader adds extra profit.`;
  } else if (netWeeklyProfitDelta > 0) {
    verdict = `Combo adds ~₹${Math.round(netWeeklyProfitDelta)}/week after accounting for ${freeRiders.toFixed(1)} regular multi-item buyers.`;
    takeaway = breakEvenRatioText || `Display the ${normalized.length}-item bundle near billing to convert single-item buyers.`;
  } else {
    verdict = `Free-rider trap: ${freeRiders.toFixed(1)} weekly buyers already buy these items and claim ₹${Math.round(freeRiderCostWeekly)}/week in discounts.`;
    takeaway = breakEvenRatioText || `Pair items that customers rarely buy together today or trim the discount.`;
  }

  return {
    mode: 'combo',
    confidence,
    itemCount: normalized.length,
    individualTotalPrice,
    effectiveItemsCost,
    extraBoxCost: boxCost,
    effectiveComboCost,
    individualTotalMargin,
    comboPrice: effectiveComboPrice,
    comboDiscount,
    comboMargin,
    anchorItemName: anchorEntry.item.name,
    mAnchor,
    mBaseline,
    extraMarginPerUpgrader,
    bottleneckWeeklyUnits,
    overlapRate: overlap,
    freeRiders,
    expectedUpgraders: upgradersWeekly,
    upgraderGainWeekly,
    freeRiderCostWeekly,
    netWeeklyProfitDelta,
    breakEvenRatio,
    breakEvenRatioText,
    profitBand,
    guardrails: {
      isBelowCost,
      belowCostLoss,
      isNonDiscount,
      isOverDiscounted,
      isMixedShelfLife,
      spoilageSpread,
      capacityAlerts,
      hasCapacityWarning,
      hasMrpCap,
      mrpCeiling,
      mrpLocked,
      pharmacyCaution,
    },
    verdict,
    takeaway,
  };
}

/**
 * Backward-compatible wrapper for legacy 2-item signature.
 */
export function simulateComboBundle({
  shopContext,
  itemA,
  itemB,
  comboPrice,
  overlapTier = 'sometimes',
  upgradeRatePct = 25,
  extraBoxCost = 0,
}) {
  const overlapRate = OVERLAP_TIERS[overlapTier]?.rate ?? 0.45;
  const qA = Math.max(0, Number(itemA?.baseline_daily_units) || 0);
  const qB = Math.max(0, Number(itemB?.baseline_daily_units) || 0);
  const weeklySinglePool = Math.max(0, Math.max(qA, qB) * 7 - Math.min(qA, qB) * 7 * overlapRate);
  const expectedUpgraders = weeklySinglePool * (Math.max(0, Math.min(80, upgradeRatePct)) / 100);
  return simulateCombo({
    shopContext,
    selectedItems: [
      { item: itemA, qty: 1 },
      { item: itemB, qty: 1 },
    ],
    comboPrice,
    overlapRate,
    expectedUpgraders,
    extraBoxCost,
  });
}

/**
 * Mode 6: Product Swap + Brand-Trust Cap
 * Guardrail #10: Keep Both & Recommend vs Stop Stocking Original, highlighting when Revenue drops while Net Profit rises
 */
export function simulateProductSwap({
  shopContext,
  itemA,
  itemB,
  requestedSwitchRatePct = 40,
}) {
  const profile = INDUSTRY_PROFILES[shopContext?.shop_type] || INDUSTRY_PROFILES.kirana;
  const trustCap = profile.trust_cap;
  const requestedRate = Math.max(0, Math.min(1, (Number(requestedSwitchRatePct) || 0) / 100));
  const effectiveSwitchRate = Math.min(requestedRate, trustCap);
  const wasTrustCapped = requestedRate > trustCap;

  const pA = Math.max(0.01, Number(itemA.selling_price) || 1);
  const cEffA = computeEffectiveCost(itemA.direct_cost, itemA.spoilage_rate);
  const mA = pA - cEffA;
  const qA = Math.max(0, Number(itemA.baseline_daily_units) || 0);

  const pB = Math.max(0.01, Number(itemB.selling_price) || pA);
  const cEffB = computeEffectiveCost(itemB.direct_cost, itemB.spoilage_rate);
  const mB = pB - cEffB;

  const confidence = getConfidenceProfile(shopContext?.days_active, false);

  const baselineRevenue = qA * pA;
  const baselineProfit = qA * mA;

  const switchUnits = qA * effectiveSwitchRate;
  const loyalUnits = qA * (1 - effectiveSwitchRate);

  // Strategy 1: Keep Both & Recommend (zero walk-aways)
  const keepBothRevenue = switchUnits * pB + loyalUnits * pA;
  const keepBothProfit = switchUnits * mB + loyalUnits * mA;

  // Strategy 2: Stop Stocking Original (non-switchers walk out)
  const stopOriginalRevenue = switchUnits * pB;
  const stopOriginalProfit = switchUnits * mB;
  const walkAwayProfitLost = loyalUnits * mA;

  const revenueDropsWhileProfitRises = keepBothRevenue < baselineRevenue && keepBothProfit > baselineProfit;

  let verdict = '';
  let takeaway = '';

  if (stopOriginalProfit < keepBothProfit) {
    verdict = `Do not drop ${itemA.name}: ${loyalUnits.toFixed(1)} loyal buyers/day walk out (-₹${Math.round(walkAwayProfitLost)}/day).`;
    takeaway = revenueDropsWhileProfitRises
      ? `Keep Both & Recommend: till cash drops slightly, but take-home profit rises by +₹${Math.round(keepBothProfit - baselineProfit)}/day!`
      : `Keep Both on the shelf and actively suggest ${itemB.name} to flexible buyers.`;
  } else {
    verdict = `Swapping works well while keeping both options available.`;
    takeaway = `Brand-trust cap in ${profile.shortLabel} limits switching to ${Math.round(trustCap * 100)}% safely.`;
  }

  return {
    mode: 'product_swap',
    confidence,
    trustCap,
    requestedRate,
    effectiveSwitchRate,
    wasTrustCapped,
    mA,
    mB,
    switchUnits,
    loyalUnits,
    baselineRevenue,
    baselineProfit,
    keepBoth: {
      revenue: keepBothRevenue,
      profit: keepBothProfit,
      deltaProfit: keepBothProfit - baselineProfit,
      deltaRevenue: keepBothRevenue - baselineRevenue,
    },
    stopOriginal: {
      revenue: stopOriginalRevenue,
      profit: stopOriginalProfit,
      deltaProfit: stopOriginalProfit - baselineProfit,
      walkAwayProfitLost,
    },
    revenueDropsWhileProfitRises,
    profitBand: {
      low: keepBothProfit * (1 - confidence.sigma * 0.5),
      mid: keepBothProfit,
      high: keepBothProfit * (1 + confidence.sigma * 0.5),
    },
    verdict,
    takeaway,
  };
}

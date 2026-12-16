import { INDUSTRY_PROFILES } from '../data/industryProfiles.js';
import { computeShrinkageBlend } from './calibration.js';

/**
 * Effective direct cost per sold unit after spoilage/waste:
 * C_eff = C / (1 - w)
 */
export function computeEffectiveCost(directCost, spoilageRate = 0) {
  const c = Math.max(0, Number(directCost) || 0);
  const w = Math.min(0.95, Math.max(0, Number(spoilageRate) || 0));
  return c / (1 - w);
}

/**
 * True unit margin: M = P - C_eff
 */
export function computeUnitMargin(sellingPrice, directCost, spoilageRate = 0) {
  const p = Math.max(0, Number(sellingPrice) || 0);
  return p - computeEffectiveCost(directCost, spoilageRate);
}

export function computeItemEconomics(item) {
  const p = Math.max(0, Number(item.selling_price) || 0);
  const c = Math.max(0, Number(item.direct_cost) || 0);
  const w = Math.min(0.95, Math.max(0, Number(item.spoilage_rate) || 0));
  const q0 = Math.max(0, Number(item.baseline_daily_units) || 0);

  const effectiveCost = computeEffectiveCost(c, w);
  const unitMargin = p - effectiveCost;
  const marginPct = p > 0 ? (unitMargin / p) * 100 : 0;

  const dailySales = p * q0;
  const dailyDirectCost = c * q0;
  const dailyWasteLoss = (effectiveCost - c) * q0;
  const dailyGrossProfit = unitMargin * q0;

  return {
    effectiveCost,
    unitMargin,
    marginPct,
    dailySales,
    dailyDirectCost,
    dailyWasteLoss,
    dailyGrossProfit,
    isBelowCost: p <= effectiveCost,
  };
}

export function computeMedian(values) {
  if (!values || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export const BUCKET_DETAILS = {
  'Top Earners': {
    title: 'Top Earners',
    tag: 'High Sales + Good Margin',
    tip: 'Never let these run out of stock.',
  },
  'Busy Traps': {
    title: 'Busy Traps',
    tag: 'High Sales + Thin Margin',
    tip: 'Brings footfall, but leaves little cash. Test a small price bump or bundle.',
  },
  'Hidden Gems': {
    title: 'Hidden Gems',
    tag: 'Low Sales + Good Margin',
    tip: 'High profit per piece. Display near the counter and suggest to regular buyers.',
  },
  'Dead Weight': {
    title: 'Dead Weight',
    tag: 'Low Sales + Thin Margin',
    tip: 'Blocks shelf space and cash. Clear out or swap for a faster seller.',
  },
};

export function classifyCatalogBuckets(items) {
  if (!items || items.length === 0) {
    return {
      itemsWithBuckets: [],
      buckets: { 'Top Earners': [], 'Busy Traps': [], 'Hidden Gems': [], 'Dead Weight': [] },
      medianDailyUnits: 0,
      medianUnitMargin: 0,
    };
  }

  const enriched = items.map((item) => ({
    ...item,
    economics: computeItemEconomics(item),
  }));

  const medianDailyUnits = computeMedian(enriched.map((i) => Number(i.baseline_daily_units) || 0));
  const medianUnitMargin = computeMedian(enriched.map((i) => i.economics.unitMargin));

  const buckets = {
    'Top Earners': [],
    'Busy Traps': [],
    'Hidden Gems': [],
    'Dead Weight': [],
  };

  const itemsWithBuckets = enriched.map((item) => {
    const highSales = (Number(item.baseline_daily_units) || 0) >= medianDailyUnits;
    const highMargin = item.economics.unitMargin >= medianUnitMargin;

    let bucket = 'Dead Weight';
    if (highSales && highMargin) bucket = 'Top Earners';
    else if (highSales && !highMargin) bucket = 'Busy Traps';
    else if (!highSales && highMargin) bucket = 'Hidden Gems';

    const row = { ...item, bucket };
    buckets[bucket].push(row);
    return row;
  });

  return {
    itemsWithBuckets,
    buckets,
    medianDailyUnits,
    medianUnitMargin,
  };
}

export function computeShopAudit(shopContext, items, dailyLogs = []) {
  const profile = INDUSTRY_PROFILES[shopContext?.shop_type] || INDUSTRY_PROFILES.kirana;
  const { itemsWithBuckets, buckets, medianDailyUnits, medianUnitMargin } = classifyCatalogBuckets(items);

  const totals = itemsWithBuckets.reduce(
    (acc, item) => {
      acc.dailySales += item.economics.dailySales;
      acc.dailyDirectCost += item.economics.dailyDirectCost;
      acc.dailyWasteLoss += item.economics.dailyWasteLoss;
      acc.dailyGrossProfit += item.economics.dailyGrossProfit;
      return acc;
    },
    { dailySales: 0, dailyDirectCost: 0, dailyWasteLoss: 0, dailyGrossProfit: 0 }
  );

  const dailyOverhead = Math.max(0, Number(shopContext?.monthly_overhead) || 0) / 30;
  const dailyTakeHomeProfit = totals.dailyGrossProfit - dailyOverhead;

  const uniqueDates = new Set(dailyLogs.map((l) => l.date));
  const loggedDays = uniqueDates.size;

  const logTotals = dailyLogs.reduce(
    (acc, log) => {
      acc.unitsSold += Number(log.units_sold) || 0;
      acc.unitsWasted += Number(log.units_wasted) || 0;
      if (log.cash_out_stock) acc.cashOutCount += 1;
      return acc;
    },
    { unitsSold: 0, unitsWasted: 0, cashOutCount: 0 }
  );

  const totalHandled = logTotals.unitsSold + logTotals.unitsWasted;
  const observedSpoilageRate = totalHandled > 0 ? logTotals.unitsWasted / totalHandled : profile.default_w;
  const blendedSpoilageRate = computeShrinkageBlend(profile.default_w, observedSpoilageRate, loggedDays);

  return {
    itemsWithBuckets,
    buckets,
    medianDailyUnits,
    medianUnitMargin,
    dailySales: totals.dailySales,
    dailyDirectCost: totals.dailyDirectCost,
    dailyWasteLoss: totals.dailyWasteLoss,
    dailyGrossProfit: totals.dailyGrossProfit,
    dailyOverhead,
    dailyTakeHomeProfit,
    monthlyTakeHomeProfit: dailyTakeHomeProfit * 30,
    monthlyWasteLoss: totals.dailyWasteLoss * 30,
    belowCostItems: itemsWithBuckets.filter((i) => i.economics.isBelowCost),
    loggedDays,
    logTotals,
    blendedSpoilageRate,
  };
}

/**
 * Classifies batch stock into Expiring Soon (<=7d), Watch Closely (8-30d),
 * Cash Locked (>60d on shelf), and Healthy Stock.
 */
export function computeStockExpirySummary(catalog = [], batchStock = []) {
  const catalogById = new Map(catalog.map((c) => [c.id, c]));

  const enrichedBatches = (batchStock || []).map((batch) => {
    const item = catalogById.get(batch.item_id);
    const units = Math.max(0, Number(batch.units_on_hand) || 0);
    const unitCost = Math.max(0, Number(batch.unit_cost) || item?.direct_cost || 0);
    const stockValue = units * unitCost;
    const daysToExpiry =
      batch.days_to_expiry === null || batch.days_to_expiry === undefined
        ? null
        : Math.max(0, Number(batch.days_to_expiry));
    const daysInStock = Math.max(0, Number(batch.days_in_stock) || 0);
    const isNonPerishable = Boolean(batch.is_non_perishable || daysToExpiry === null);

    let status = 'healthy';
    if (!isNonPerishable && daysToExpiry !== null && daysToExpiry <= 7) {
      status = 'expiring_soon';
    } else if (!isNonPerishable && daysToExpiry !== null && daysToExpiry <= 30) {
      status = 'watch_closely';
    } else if (daysInStock > 60) {
      status = 'cash_locked';
    }

    const dailySales = Math.max(0.1, Number(item?.baseline_daily_units) || 1);
    const estDaysToSell = units / dailySales;
    const excessBeforeExpiry =
      !isNonPerishable && daysToExpiry !== null && estDaysToSell > daysToExpiry
        ? Math.max(0, Math.round(units - dailySales * daysToExpiry))
        : 0;

    return {
      ...batch,
      itemName: item?.name || 'Shop Item',
      sellingPrice: item?.selling_price || unitCost,
      units_on_hand: units,
      unit_cost: unitCost,
      stockValue,
      daysToExpiry,
      daysInStock,
      isNonPerishable,
      status,
      estDaysToSell,
      excessBeforeExpiry,
    };
  });

  const priority = { expiring_soon: 0, cash_locked: 1, watch_closely: 2, healthy: 3 };
  enrichedBatches.sort((a, b) => {
    const diff = priority[a.status] - priority[b.status];
    if (diff !== 0) return diff;
    if (a.daysToExpiry !== null && b.daysToExpiry !== null) return a.daysToExpiry - b.daysToExpiry;
    return b.daysInStock - a.daysInStock;
  });

  const expiringSoon = enrichedBatches.filter((b) => b.status === 'expiring_soon');
  const watchClosely = enrichedBatches.filter((b) => b.status === 'watch_closely');
  const cashLocked = enrichedBatches.filter((b) => b.status === 'cash_locked');
  const healthy = enrichedBatches.filter((b) => b.status === 'healthy');

  const totalStockValue = enrichedBatches.reduce((s, b) => s + b.stockValue, 0);
  const cashAtExpiryRisk = expiringSoon.reduce((s, b) => s + b.stockValue, 0);
  const cashLockedOver60Days = cashLocked.reduce((s, b) => s + b.stockValue, 0);

  return {
    enrichedBatches,
    expiringSoon,
    watchClosely,
    cashLocked,
    healthy,
    totalStockValue,
    cashAtExpiryRisk,
    cashLockedOver60Days,
  };
}

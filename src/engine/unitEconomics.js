import { INDUSTRY_PROFILES } from '../data/industryProfiles.js';
import {
  computeEffectiveSpoilageRate,
  inferItemProfile,
} from '../utils/inferItemProfile.ts';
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

  // Apply Bayesian self-correction from 30-Second Daily Close logs per item
  const itemLogStats = new Map();
  (dailyLogs || []).forEach((log) => {
    const prev = itemLogStats.get(log.item_id) || { sold: 0, wasted: 0 };
    prev.sold += Math.max(0, Number(log.units_sold) || 0);
    prev.wasted += Math.max(0, Number(log.units_wasted) || 0);
    itemLogStats.set(log.item_id, prev);
  });

  const calibratedItems = (items || []).map((item) => {
    const stats = itemLogStats.get(item.id);
    if (!stats || stats.sold + stats.wasted <= 0) return item;
    const priorPct = (Number(item.spoilage_rate) || 0) * 100;
    const effectivePct = computeEffectiveSpoilageRate(priorPct, stats.sold, stats.wasted);
    return {
      ...item,
      spoilage_rate: effectivePct / 100,
    };
  });

  const { itemsWithBuckets, buckets, medianDailyUnits, medianUnitMargin } =
    classifyCatalogBuckets(calibratedItems);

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
  const dailyStockAndWasteCost = totals.dailyDirectCost + totals.dailyWasteLoss;
  const monthlyStockAndWasteCost = dailyStockAndWasteCost * 30;
  const dailyTakeHomeProfit = totals.dailyGrossProfit - dailyOverhead;

  // Rounded rupee hierarchy guaranteeing Card 1 - Card 2 - Card 3 === Card 4 to the rupee
  const card1Sales = Math.round(totals.dailySales);
  const card2Stock = Math.round(totals.dailyDirectCost);
  const card2Waste = Math.round(totals.dailyWasteLoss);
  const card2StockAndWaste = card2Stock + card2Waste;
  const card3Bills = Math.round(dailyOverhead);
  const card4TakeHome = card1Sales - card2StockAndWaste - card3Bills;

  const monthlyOverheadTotal = Math.round(Math.max(0, Number(shopContext?.monthly_overhead) || 0));
  const monthSales = Math.round(totals.dailySales * 30);
  const monthStock = Math.round(totals.dailyDirectCost * 30);
  const monthWaste = Math.round(totals.dailyWasteLoss * 30);
  const monthStockAndWaste = monthStock + monthWaste;
  const monthBills = monthlyOverheadTotal;
  const monthTakeHome = monthSales - monthStockAndWaste - monthBills;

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
    dailyStockAndWasteCost,
    monthlyStockAndWasteCost,
    dailyGrossProfit: totals.dailyGrossProfit,
    dailyOverhead,
    dailyTakeHomeProfit,
    monthlyTakeHomeProfit: dailyTakeHomeProfit * 30,
    monthlyWasteLoss: totals.dailyWasteLoss * 30,
    profitHierarchy: {
      card1Sales,
      card2Stock,
      card2Waste,
      card2StockAndWaste,
      card3Bills,
      card4TakeHome,
      monthSales,
      monthStock,
      monthWaste,
      monthStockAndWaste,
      monthBills,
      monthTakeHome,
    },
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

/**
 * Generates strictly the Top 3 ranked Smart Suggestions & Risks for Manage Dashboard.
 */
export function computeSmartSuggestions(shopContext, catalog = [], batchStock = [], dailyLogs = []) {
  const { itemsWithBuckets } = classifyCatalogBuckets(catalog);
  const stockSummary = computeStockExpirySummary(catalog, batchStock);
  const byItemBatch = new Map();
  stockSummary.enrichedBatches.forEach((b) => {
    const prev = byItemBatch.get(b.item_id) || 0;
    byItemBatch.set(b.item_id, prev + b.units_on_hand);
  });

  const loggedDates = [...new Set((dailyLogs || []).map((l) => l.date))].sort();
  const loggedDays = loggedDates.length;
  const alerts = [];

  if (!catalog || catalog.length === 0) {
    alerts.push({
      id: 'empty-catalog-prompt',
      kind: 'empty_catalog',
      tone: 'amber',
      badge: 'Getting Started',
      title: 'No items added yet',
      detail: "Add your first 2–3 items in Items & Profit or save today's sales to track real profit.",
      actionLabel: 'Add Items',
      actionType: 'open_audit',
    });
  } else {
    // 1. Soft Red Card: Expiring Soon (within 7 days) or Sitting Unsold >60 days
    if (stockSummary.expiringSoon.length > 0) {
      const topExpiring = stockSummary.expiringSoon[0];
      alerts.push({
        id: `exp-${topExpiring.id}`,
        kind: 'expiring_soon',
        tone: 'red',
        badge: 'Expiring Soon',
        title: `${topExpiring.units_on_hand} units ${topExpiring.itemName}`,
        detail: `${topExpiring.daysToExpiry}d left • ₹${Math.round(topExpiring.stockValue).toLocaleString('en-IN')} at risk`,
        actionLabel: 'Clear',
        actionType: 'clear',
        itemId: topExpiring.item_id,
        units: topExpiring.units_on_hand,
      });
    } else if (stockSummary.cashLocked.length > 0) {
      const topStuck = stockSummary.cashLocked[0];
      alerts.push({
        id: `stuck-${topStuck.id}`,
        kind: 'cash_locked',
        tone: 'red',
        badge: 'Sitting Unsold >60d',
        title: `${topStuck.units_on_hand} units ${topStuck.itemName}`,
        detail: `In shop ${topStuck.daysInStock}d • ₹${Math.round(topStuck.stockValue).toLocaleString('en-IN')} tied up`,
        actionLabel: 'Clear',
        actionType: 'clear',
        itemId: topStuck.item_id,
        units: topStuck.units_on_hand,
      });
    }

    // 2. Soft Emerald Card: Order More (Best Seller / Good Profit with <= 3 days stock left)
    const winners = itemsWithBuckets
      .filter((i) => i.bucket === 'Top Earners' || i.bucket === 'Hidden Gems')
      .map((i) => {
        const stockUnits = byItemBatch.get(i.id) ?? Math.round(i.baseline_daily_units * 2.5);
        const runwayDays = stockUnits / Math.max(0.5, i.baseline_daily_units);
        return { item: i, stockUnits, runwayDays };
      })
      .sort((a, b) => a.runwayDays - b.runwayDays || b.item.economics.dailyGrossProfit - a.item.economics.dailyGrossProfit);

    const lowWinner = winners.find((w) => w.runwayDays <= 3) || winners[0];
    if (lowWinner) {
      alerts.push({
        id: `restock-${lowWinner.item.id}`,
        kind: 'restock_winner',
        tone: 'emerald',
        badge: 'Order More',
        title: `${lowWinner.item.name} (${lowWinner.runwayDays.toFixed(0)}d left)`,
        detail: `Protects ₹${Math.round(lowWinner.item.economics.dailyGrossProfit).toLocaleString('en-IN')}/day profit`,
        actionLabel: 'Order',
        actionType: 'order',
        itemId: lowWinner.item.id,
      });
    }

    // 3. Soft Amber Card: Don't Order Again or Stop Festival Orders
    const deadLow = itemsWithBuckets
      .filter((i) => i.bucket === 'Dead Weight')
      .map((i) => {
        const stockUnits = byItemBatch.get(i.id) ?? Math.round(i.baseline_daily_units * 3);
        const runwayDays = stockUnits / Math.max(0.5, i.baseline_daily_units);
        return { item: i, runwayDays };
      })
      .sort((a, b) => a.runwayDays - b.runwayDays)[0];

    const festivalItem = itemsWithBuckets.find((i) => i.is_festival_special);

    if (deadLow) {
      alerts.push({
        id: `skip-${deadLow.item.id}`,
        kind: 'skip_reorder',
        tone: 'amber',
        badge: "Don't Order Again",
        title: deadLow.item.name,
        detail: `Almost out—low profit & slow sales. Don't order again.`,
        actionLabel: null,
        actionType: null,
        itemId: deadLow.item.id,
      });
    } else if (festivalItem) {
      alerts.push({
        id: `fest-${festivalItem.id}`,
        kind: 'stop_festive',
        tone: 'amber',
        badge: 'Stop Festival Orders',
        title: festivalItem.name,
        detail: `Festival rush ending—sell current boxes before buying more.`,
        actionLabel: null,
        actionType: null,
        itemId: festivalItem.id,
      });
    }
  }

  // Compute day-over-usual comparison ONLY when the shop has >= 7 logged days
  let salesVsUsualPct = null;
  let stockWasteVsUsualPct = null;
  let wasteVsUsualPct = null;
  let netVsUsualPct = null;

  if (loggedDays >= 7 && itemsWithBuckets.length > 0) {
    const byId = new Map(itemsWithBuckets.map((i) => [i.id, i]));
    const dailyOverhead = Math.max(0, Number(shopContext?.monthly_overhead) || 0) / 30;
    const perDate = new Map();

    dailyLogs.forEach((l) => {
      const item = byId.get(l.item_id);
      if (!item) return;
      const entry = perDate.get(l.date) || { sales: 0, stockWaste: 0, waste: 0 };
      const sold = Number(l.units_sold) || 0;
      const wasted = Number(l.units_wasted) || 0;
      const cost = Number(item.direct_cost) || 0;
      entry.sales += sold * (Number(item.selling_price) || 0);
      entry.stockWaste += (sold + wasted) * cost;
      entry.waste += wasted * cost;
      perDate.set(l.date, entry);
    });

    const latestDate = loggedDates[loggedDates.length - 1];
    const priorDates = loggedDates.slice(0, -1);
    const latest = perDate.get(latestDate);

    if (latest && priorDates.length > 0) {
      let sumSales = 0;
      let sumStockWaste = 0;
      let sumWaste = 0;
      let sumNet = 0;

      priorDates.forEach((d) => {
        const row = perDate.get(d);
        if (!row) return;
        sumSales += row.sales;
        sumStockWaste += row.stockWaste;
        sumWaste += row.waste;
        sumNet += row.sales - row.stockWaste - dailyOverhead;
      });

      const n = priorDates.length;
      const avgSales = sumSales / n;
      const avgStockWaste = sumStockWaste / n;
      const avgWaste = sumWaste / n;
      const avgNet = sumNet / n;
      const latestNet = latest.sales - latest.stockWaste - dailyOverhead;

      if (avgSales > 0) {
        salesVsUsualPct = Math.round(((latest.sales - avgSales) / avgSales) * 100);
      }
      if (avgStockWaste > 0) {
        stockWasteVsUsualPct = Math.round(((latest.stockWaste - avgStockWaste) / avgStockWaste) * 100);
      }
      if (avgWaste > 0) {
        wasteVsUsualPct = Math.round(((latest.waste - avgWaste) / avgWaste) * 100);
      }
      if (Math.abs(avgNet) > 0) {
        netVsUsualPct = Math.round(((latestNet - avgNet) / Math.abs(avgNet)) * 100);
      }
    }
  }

  return {
    alerts: alerts.slice(0, 3),
    loggedDays,
    hasTrendData: loggedDays >= 7,
    salesVsUsualPct,
    stockWasteVsUsualPct,
    wasteVsUsualPct,
    netVsUsualPct,
  };
}

export function getTakeHomeCardTheme(profit) {
  if (profit > 0) {
    return {
      variant: 'positive',
      cardClass:
        'bg-[#EBF7F0] border-2 border-[#2E9E6B] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:bg-[#0D281E] dark:border-[#10B981]/50',
      titleClass: 'text-[#117A4B] dark:text-[#34D399]',
      subtitleClass: 'text-[#117A4B] dark:text-[#34D399]',
      amountClass: 'text-[#117A4B] dark:text-[#34D399]',
      monthlyClass: 'text-[#117A4B] dark:text-[#34D399]',
      pillClass:
        'bg-[#FDF8F3] border border-[#2E9E6B]/40 text-[#117A4B] dark:bg-[#1E1B18] dark:border-[#10B981]/50 dark:text-[#34D399]',
      subtitle: 'Profit in your pocket',
    };
  }
  if (profit < 0) {
    return {
      variant: 'negative',
      cardClass:
        'bg-[#FCECE9] border-2 border-[#D9483B] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:bg-[#2B1416] dark:border-[#EF4444]/50',
      titleClass: 'text-[#B92B20] dark:text-[#F87171]',
      subtitleClass: 'text-[#B92B20] dark:text-[#F87171]',
      amountClass: 'text-[#B92B20] dark:text-[#F87171]',
      monthlyClass: 'text-[#B92B20] dark:text-[#F87171]',
      pillClass:
        'bg-[#FDF8F3] border border-[#D9483B]/40 text-[#B92B20] dark:bg-[#1E1B18] dark:border-[#EF4444]/50 dark:text-[#F87171]',
      subtitle: 'Bills exceed sales',
    };
  }
  return {
    variant: 'zero',
    cardClass:
      'bg-[#FDF8F3] border border-[#E6CEBD] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:bg-[#1E1B18] dark:border-[#322C27]',
    titleClass: 'text-[#26150E] dark:text-[#F5F0EB]',
    subtitleClass: 'text-[#5E4539] dark:text-[#A89F96]',
    amountClass: 'text-[#26150E] dark:text-[#F5F0EB]',
    monthlyClass: 'text-[#5E4539] dark:text-[#A89F96]',
    pillClass:
      'bg-[#FAF0E6] border border-[#DFC4B0] text-[#5E4539] dark:bg-[#27231F] dark:border-[#3A332D] dark:text-[#A89F96]',
    subtitle: 'Not saved yet',
  };
}

export const CREATE_NEW_ITEM_VALUE = '__create_new__';

/**
 * Validates and builds a new stock batch payload, auto-creating a catalog product
 * when adding a batch for a brand-new item name (including 0-product shops).
 */
export function buildBatchAndOptionalProduct({
  existingCatalog = [],
  selectedItemId = '',
  newItemName = '',
  buyingCost = '',
  sellingPrice = '',
  batchCode = 'NEW-01',
  unitsOnHand = 0,
  daysToExpiry = 5,
  nonPerishable = false,
  shopCategory = 'kirana',
  shopAvgWasteRate = null,
  shopLoggedDays = 0,
  now = Date.now(),
}) {
  const parsedUnits = Number(unitsOnHand);
  const parsedDays = nonPerishable ? 1 : Number(daysToExpiry);
  if (!Number.isFinite(parsedUnits) || parsedUnits <= 0) {
    return { valid: false, newItem: null, newBatch: null };
  }
  if (!nonPerishable && (!Number.isFinite(parsedDays) || parsedDays <= 0)) {
    return { valid: false, newItem: null, newBatch: null };
  }

  const isCreatingNew =
    existingCatalog.length === 0 || selectedItemId === CREATE_NEW_ITEM_VALUE;

  if (!isCreatingNew) {
    const existing =
      existingCatalog.find((c) => c.id === selectedItemId) || existingCatalog[0];
    if (!existing) {
      return { valid: false, newItem: null, newBatch: null };
    }
    return {
      valid: true,
      newItem: null,
      newBatch: {
        id: `b-${now}`,
        item_id: existing.id,
        batch_code: String(batchCode || '').trim() || 'BATCH',
        units_on_hand: parsedUnits,
        unit_cost: existing.direct_cost,
        days_in_stock: 1,
        days_to_expiry: nonPerishable ? null : parsedDays,
        is_non_perishable: Boolean(nonPerishable),
      },
    };
  }

  const trimmedName = String(newItemName || '').trim();
  const parsedCost = buyingCost === '' || buyingCost === null ? NaN : Number(buyingCost);
  const parsedPrice = sellingPrice === '' || sellingPrice === null ? NaN : Number(sellingPrice);

  if (
    !trimmedName ||
    !Number.isFinite(parsedCost) ||
    parsedCost < 0 ||
    !Number.isFinite(parsedPrice) ||
    parsedPrice <= 0
  ) {
    return { valid: false, newItem: null, newBatch: null };
  }

  const existingMatch = existingCatalog.find(
    (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase()
  );
  if (existingMatch) {
    return {
      valid: true,
      newItem: null,
      newBatch: {
        id: `b-${now}`,
        item_id: existingMatch.id,
        batch_code: String(batchCode || '').trim() || 'BATCH',
        units_on_hand: parsedUnits,
        unit_cost: parsedCost,
        days_in_stock: 1,
        days_to_expiry: nonPerishable ? null : parsedDays,
        is_non_perishable: Boolean(nonPerishable),
      },
    };
  }

  const newItemId = `custom-${now}`;
  const estDaily = Math.max(
    1,
    Math.min(10, Math.round(parsedUnits / Math.max(1, nonPerishable ? 15 : parsedDays)))
  );
  const inferred = inferItemProfile({
    itemName: trimmedName,
    shopCategory,
    batchShelfLifeDays: nonPerishable ? null : parsedDays,
    isNonPerishableBatch: Boolean(nonPerishable),
    shopAvgWasteRate,
    shopLoggedDays,
  });

  return {
    valid: true,
    newItem: {
      id: newItemId,
      name: trimmedName,
      selling_price: parsedPrice,
      direct_cost: parsedCost,
      spoilage_rate: inferred.estimatedSpoilageRate / 100,
      baseline_daily_units: estDaily,
      item_role: 'core',
      is_mrp_capped: inferred.hasMrp,
      mrp: inferred.hasMrp ? parsedPrice : null,
      daily_capacity: null,
      is_festival_special: false,
      is_loose_item: inferred.isLooseItem,
      branded_equivalent_price: inferred.isLooseItem ? Math.round(parsedPrice * 1.15) : null,
    },
    newBatch: {
      id: `b-${now}`,
      item_id: newItemId,
      batch_code: String(batchCode || '').trim() || 'BATCH',
      units_on_hand: parsedUnits,
      unit_cost: parsedCost,
      days_in_stock: 1,
      days_to_expiry: nonPerishable ? null : parsedDays,
      is_non_perishable: Boolean(nonPerishable),
    },
  };
}

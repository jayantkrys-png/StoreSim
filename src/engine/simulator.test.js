import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { ManageView } from '../components/manage/ManageView.jsx';
import { StockExpiryView } from '../components/stock/StockExpiryView.jsx';
import { CatalogBuckets } from '../components/manage/CatalogBuckets.jsx';
import { SimulateView } from '../components/simulate/SimulateView.jsx';
import { AreaCompetitionDrawer } from '../components/location/AreaCompetitionDrawer.jsx';
import { NewShopModal } from '../components/onboarding/NewShopModal.jsx';
import { LandingPage } from '../components/landing/LandingPage.jsx';
import { THEME_STORAGE_KEY, applyTheme, loadSavedTheme, toggleTheme } from '../utils/theme.js';
import { DEMO_SHOPS, INDUSTRY_PROFILES, scanPinMarket } from '../data/industryProfiles.js';
import { buildShopWorkbook } from '../utils/exportShopExcel.ts';
import { createBrowserHistorySync, goBack, navigateTo } from './navigation.js';
import {
  calibrateFromDecision,
  computeShrinkageBlend,
  getConfidenceProfile,
} from './calibration.js';
import {
  CREATE_NEW_ITEM_VALUE,
  buildBatchAndOptionalProduct,
  classifyCatalogBuckets,
  computeEffectiveCost,
  computeShopAudit,
  computeSmartSuggestions,
  computeStockExpirySummary,
  computeUnitMargin,
  getTakeHomeCardTheme,
} from './unitEconomics.js';
import {
  computeEffectiveElasticity,
  computeSeasonalMultiplier,
  simulateCombo,
  simulateComboBundle,
  simulateDiscount,
  simulateNewProductLaunch,
  simulatePriceChange,
  simulateProductSwap,
  simulateSupplierCostShock,
} from './simulator.js';

describe('Unit Economics & 30-Day Demo Data', () => {
  it('computes C_eff = C / (1 - w), unit margin M, and daily net profit', () => {
    expect(computeEffectiveCost(92, 0.08)).toBeCloseTo(100, 4);
    expect(computeUnitMargin(125, 92, 0.08)).toBeCloseTo(25, 4);

    const kirana = DEMO_SHOPS.kirana;
    expect(kirana.daily_logs.length).toBe(45 * kirana.catalog.length);
    const audit = computeShopAudit(kirana.shop_context, kirana.catalog, kirana.daily_logs);
    expect(audit.loggedDays).toBe(45);
    expect(audit.dailyTakeHomeProfit).toBeCloseTo(
      audit.dailyGrossProfit - kirana.shop_context.monthly_overhead / 30,
      4
    );
  });

  it('summarizes batch stock expiry risk and 60-day cash-locked batches', () => {
    const pharmacy = DEMO_SHOPS.pharmacy;
    const pSummary = computeStockExpirySummary(pharmacy.catalog, pharmacy.batch_stock);
    expect(pSummary.expiringSoon.length).toBeGreaterThan(0);
    expect(pSummary.cashAtExpiryRisk).toBeGreaterThan(0);

    const hardware = DEMO_SHOPS.hardware;
    const hSummary = computeStockExpirySummary(hardware.catalog, hardware.batch_stock);
    expect(hSummary.cashLocked.length).toBeGreaterThan(0);
    expect(hSummary.cashLockedOver60Days).toBeGreaterThan(0);
  });

  it('classifies items into Top Earners, Busy Traps, Hidden Gems, and Dead Weight', () => {
    const items = [
      { id: '1', name: 'Top', selling_price: 200, direct_cost: 100, spoilage_rate: 0, baseline_daily_units: 30 },
      { id: '2', name: 'Busy', selling_price: 110, direct_cost: 100, spoilage_rate: 0, baseline_daily_units: 40 },
      { id: '3', name: 'Gem', selling_price: 200, direct_cost: 100, spoilage_rate: 0, baseline_daily_units: 5 },
      { id: '4', name: 'Dead', selling_price: 110, direct_cost: 100, spoilage_rate: 0, baseline_daily_units: 4 },
    ];
    const res = classifyCatalogBuckets(items);
    expect(res.buckets['Top Earners'].map((i) => i.id)).toEqual(['1']);
    expect(res.buckets['Busy Traps'].map((i) => i.id)).toEqual(['2']);
    expect(res.buckets['Hidden Gems'].map((i) => i.id)).toEqual(['3']);
    expect(res.buckets['Dead Weight'].map((i) => i.id)).toEqual(['4']);
  });
});

describe('Progressive Calibration & Dynamic Demand', () => {
  it('assigns confidence badges & sigma by days_active', () => {
    expect(getConfidenceProfile(5)).toMatchObject({ badge: 'Estimate', sigma: 0.35 });
    expect(getConfidenceProfile(30)).toMatchObject({ badge: 'Calibrating', sigma: 0.20 });
    expect(getConfidenceProfile(90)).toMatchObject({ badge: 'Trained on Your Shop', sigma: 0.10 });
  });

  it('blends shrinkage with W = n / (n + 14)', () => {
    // At n=14, W = 0.5 -> midpoint between 0.03 and 0.09 = 0.06
    expect(computeShrinkageBlend(0.03, 0.09, 14)).toBeCloseTo(0.06, 4);
  });

  it('updates shop modifier via Decision Memory 14-day feedback loop', () => {
    const kirana = DEMO_SHOPS.kirana.shop_context;
    const decision = {
      old_price: 100,
      new_price: 110,
      q_counterfactual: 20,
    };
    // Actual dropped only slightly (19 vs 20) -> less sensitive -> modifier moves down from 1.0
    const cal = calibrateFromDecision({ shopContext: kirana, decision, actual14dUnits: 19 });
    expect(cal.clampedEObs).toBeLessThanOrEqual(-0.2);
    expect(cal.clampedEObs).toBeGreaterThanOrEqual(-3.5);
    expect(cal.newModifier).toBeLessThan(1.0);
  });

  it('applies Festival Special buff (1.8x-2.2x, K_season=0.65) vs Regular Sibling damped lift', () => {
    const sweet = DEMO_SHOPS.sweet_shop;
    const diwaliBox = sweet.catalog.find((i) => i.is_festival_special);
    const kaju = sweet.catalog.find((i) => !i.is_festival_special);

    const giftElast = computeEffectiveElasticity({
      shopContext: sweet.shop_context,
      item: diwaliBox,
      newPrice: diwaliBox.selling_price,
      season: 'Festival',
    });
    expect(giftElast.kSeason).toBe(0.65);
    expect(computeSeasonalMultiplier(INDUSTRY_PROFILES.sweet_shop, diwaliBox, 'Festival', 2.0)).toBe(2.0);

    const siblingMult = computeSeasonalMultiplier(INDUSTRY_PROFILES.sweet_shop, kaju, 'Festival');
    expect(siblingMult).toBeCloseTo(1 + (1.85 - 1) * 0.80, 4);
  });
});

describe('All 10 Mandatory Edge-Case Guardrails', () => {
  it('1. flags below-cost price and forces Estimate (Low) on >25% move', () => {
    const shop = DEMO_SHOPS.kirana.shop_context;
    const dal = DEMO_SHOPS.kirana.catalog[3]; // P=160, C=122, w=0.02 -> C_eff=124.49
    const res = simulatePriceChange({
      shopContext: { ...shop, days_active: 90 },
      item: dal,
      newPrice: 115, // >25% drop & below C_eff
    });
    expect(res.isBelowCost).toBe(true);
    expect(res.isExtremeMove).toBe(true);
    expect(res.confidence.badge).toBe('Estimate (Low)');
    expect(res.confidence.sigma).toBe(0.35);
  });

  it('2. splits Discount Mode into Grow Regular Sales vs Clear Expiring Stock', () => {
    const shop = DEMO_SHOPS.kirana.shop_context;
    const paneer = DEMO_SHOPS.kirana.catalog[4];

    const regular = simulateDiscount({
      shopContext: shop,
      item: paneer,
      discountPct: 15,
      intent: 'grow_regular',
    });
    expect(regular.qBreakEven).toBeGreaterThan(paneer.baseline_daily_units);
    expect(regular.siblingDrag).toBeGreaterThanOrEqual(0);

    const clearance = simulateDiscount({
      shopContext: shop,
      item: paneer,
      discountPct: 40,
      intent: 'clear_stock',
      stockToClearUnits: 20,
    });
    expect(clearance.clearStock.cashRecovered).toBeCloseTo(20 * 95 * 0.6, 2);
    expect(clearance.clearStock.spoilageLossIfUnsold).toBe(0);
  });

  it('3. enforces MRP lock and subtracts Traffic-Driver companion basket halo on hikes', () => {
    const kirana = DEMO_SHOPS.kirana;
    const oil = kirana.catalog.find((i) => i.is_mrp_capped);
    const mrpRes = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: oil,
      newPrice: 200,
    });
    expect(mrpRes.mrpLocked).toBe(true);
    expect(mrpRes.newPrice).toBe(oil.mrp);

    const atta = kirana.catalog.find((i) => i.item_role === 'traffic_driver');
    const haloRes = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: atta,
      newPrice: atta.selling_price + 15,
    });
    expect(haloRes.haloLoss).toBeGreaterThan(0);
  });

  it('4. displays Crowded Bazaar Price-War Split (E_solo=-2.5 vs E_market=-0.4) when competition=High & discount>10%', () => {
    const apparel = DEMO_SHOPS.apparel; // High competition
    const shirt = apparel.catalog[0];
    const res = simulateDiscount({
      shopContext: apparel.shop_context,
      item: shirt,
      discountPct: 15,
      intent: 'grow_regular',
    });
    expect(res.isPriceWarRisk).toBe(true);
    expect(res.priceWarSplit.ignore.eUsed).toBe(-2.5);
    expect(res.priceWarSplit.match.eUsed).toBe(-0.4);
    expect(res.priceWarSplit.ignore.deltaMid).toBeGreaterThan(res.priceWarSplit.match.deltaMid);
  });

  it('5. caps demand at Q_cap and computes temporary helper break-even plates', () => {
    const sweet = DEMO_SHOPS.sweet_shop;
    const platter = sweet.catalog.find((i) => i.id === 's-platter'); // daily_capacity=100, base=78
    const res = simulatePriceChange({
      shopContext: sweet.shop_context,
      item: platter,
      newPrice: 70,
      season: 'Festival',
      helperWagePerDay: 400,
    });
    expect(res.capacityHit).toBe(true);
    expect(res.qReal).toBe(100);
    expect(res.helperCheck.helperBreakEvenPlates).toBe(Math.ceil(400 / res.mNew));
  });

  it('6. compares Absorb Hike vs Pass On ₹X in Supplier Cost Shock mode', () => {
    const kirana = DEMO_SHOPS.kirana;
    const spices = kirana.catalog.find((i) => i.id === 'k-spices');
    const res = simulateSupplierCostShock({
      shopContext: kirana.shop_context,
      item: spices,
      newDirectCost: spices.direct_cost + 15,
      passOnAmount: 15,
    });
    expect(res.absorb.price).toBe(spices.selling_price);
    expect(res.passOn.price).toBe(spices.selling_price + 15);
    expect(['absorb', 'pass_on']).toContain(res.winner);
  });

  it('7. computes Perishable Safe Batch Q_safe, C_small, and Max Worth-It Cost C_limit', () => {
    const sweet = DEMO_SHOPS.sweet_shop.shop_context; // High Crowd (1.2x batch scaling), sigma=0.10
    const res = simulateNewProductLaunch({
      shopContext: sweet,
      sellingPrice: 120,
      bulkDirectCost: 80,
      estimatedDailyUnits: 10,
      bulkOrderUnits: 200,
      spoilageRate: 0.05,
      shelfLifeDays: 5,
      smallOrderPremiumPct: 0.08,
      isNonPerishable: false,
    });
    // qLow = 10 * (1 - 0.10) = 9, Q_safe = floor(9 * 5 * 0.85 * 1.2) = floor(45.9) = 45
    expect(res.qSafe).toBe(45);
    expect(res.crowdBatchMultiplier).toBe(1.2);
    expect(res.cSmall).toBeCloseTo(86.4, 2);
    expect(res.cLimit).toBeLessThanOrEqual(120);
  });

  it('8. triggers 60-Day Cash-Lock Ceiling for Non-Perishables and compares Monthly Return per ₹1,000 Locked', () => {
    const hardware = DEMO_SHOPS.hardware.shop_context;
    const res = simulateNewProductLaunch({
      shopContext: hardware,
      sellingPrice: 1180,
      bulkDirectCost: 720,
      estimatedDailyUnits: 3,
      bulkOrderUnits: 350, // 350*720 = 252,000; rev/day = 3,540 => ~71 days payback (>60)
      spoilageRate: 0.01,
      shelfLifeDays: 180,
      smallOrderPremiumPct: 0.08,
      isNonPerishable: true,
    });
    expect(res.triggersCashLockCeiling).toBe(true);
    expect(res.paybackDays).toBeGreaterThan(60);
    expect(res.cashLockComparison.batch60ReturnPer1000).toBeGreaterThan(
      res.cashLockComparison.bulkReturnPer1000
    );
  });

  it('9. computes Combo Free-Rider Net and Break-Even Ratio via simulateComboBundle wrapper', () => {
    const kirana = DEMO_SHOPS.kirana;
    const [atta, , spices] = kirana.catalog; // spices has high margin so extraMarginPerUpgrader > 0
    const res = simulateComboBundle({
      shopContext: kirana.shop_context,
      itemA: atta,
      itemB: spices,
      comboPrice: atta.selling_price + spices.selling_price - 15,
      overlapTier: 'sometimes', // 45%
      upgradeRatePct: 20,
    });
    expect(res.overlapRate).toBe(0.45);
    expect(res.extraMarginPerUpgrader).toBeGreaterThan(0);
    expect(res.freeRiderCostWeekly).toBeGreaterThan(0);
    expect(res.breakEvenRatio).toBeCloseTo(res.comboDiscount / res.extraMarginPerUpgrader, 4);
  });

  it('10. enforces Brand-Trust Cap in Product Swap Mode and flags Revenue Drop + Profit Rise', () => {
    const pharmacy = DEMO_SHOPS.pharmacy; // trust_cap = 20%
    const branded = pharmacy.catalog[0]; // P=45, C=34
    const generic = pharmacy.catalog[1]; // P=38, C=18
    const res = simulateProductSwap({
      shopContext: pharmacy.shop_context,
      itemA: branded,
      itemB: generic,
      requestedSwitchRatePct: 50,
    });
    expect(res.wasTrustCapped).toBe(true);
    expect(res.effectiveSwitchRate).toBe(0.20);
    expect(res.keepBoth.profit).toBeGreaterThan(res.stopOriginal.profit);
    expect(res.revenueDropsWhileProfitRises).toBe(true);
  });

  it('runs all 5 demo shops and all 6 simulation modes cleanly + PIN market scan', () => {
    Object.values(DEMO_SHOPS).forEach((shop) => {
      const audit = computeShopAudit(shop.shop_context, shop.catalog, shop.daily_logs);
      expect(audit.dailySales).toBeGreaterThan(0);

      const itemA = shop.catalog[0];
      const itemB = shop.catalog[1] || shop.catalog[0];

      expect(simulatePriceChange({ shopContext: shop.shop_context, item: itemA, newPrice: itemA.selling_price * 1.05 }).verdict).toBeTruthy();
      expect(simulateDiscount({ shopContext: shop.shop_context, item: itemA, discountPct: 10 }).verdict).toBeTruthy();
      expect(simulateSupplierCostShock({ shopContext: shop.shop_context, item: itemA, newDirectCost: itemA.direct_cost + 5, passOnAmount: 5 }).verdict).toBeTruthy();
      expect(simulateNewProductLaunch({ shopContext: shop.shop_context, sellingPrice: 120, bulkDirectCost: 80, estimatedDailyUnits: 4, bulkOrderUnits: 100 }).verdict).toBeTruthy();
      expect(simulateComboBundle({ shopContext: shop.shop_context, itemA, itemB, comboPrice: itemA.selling_price + itemB.selling_price - 10 }).verdict).toBeTruthy();
      expect(simulateProductSwap({ shopContext: shop.shop_context, itemA, itemB, requestedSwitchRatePct: 30 }).verdict).toBeTruthy();
    });

    const pin = scanPinMarket('400001');
    expect(['Tier 1', 'Tier 2', 'Tier 3']).toContain(pin.city_tier);
    expect(['Low', 'Medium', 'High']).toContain(pin.competition);
  });
});

describe('Multi-Item Combo / Bundle Guardrails (2+ Items)', () => {
  const kiranaShop = DEMO_SHOPS.kirana.shop_context;

  it('computes 3-item and 4-item combos with extraBoxCost and weighted M_baseline math', () => {
    const [atta, oil, spices, dal] = DEMO_SHOPS.kirana.catalog;
    const threeItem = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: atta, qty: 1 },
        { item: spices, qty: 1 },
        { item: dal, qty: 1 },
      ],
      comboPrice: atta.selling_price + spices.selling_price + dal.selling_price - 25,
      overlapRate: 0.45,
      expectedUpgraders: 30,
      extraBoxCost: 20,
    });
    expect(threeItem.itemCount).toBe(3);
    expect(threeItem.extraBoxCost).toBe(20);
    expect(threeItem.mBaseline).toBeCloseTo(
      threeItem.mAnchor + 0.45 * (threeItem.individualTotalMargin - threeItem.mAnchor),
      4
    );

    const fourItem = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: atta, qty: 1 },
        { item: oil, qty: 1 },
        { item: spices, qty: 1 },
        { item: dal, qty: 2 },
      ],
      comboPrice: 700,
      overlapRate: 0.15,
      expectedUpgraders: 40,
      extraBoxCost: 25,
    });
    expect(fourItem.itemCount).toBe(4);
    expect(fourItem.individualTotalPrice).toBe(
      atta.selling_price + oil.selling_price + spices.selling_price + 2 * dal.selling_price
    );
  });

  it('caps bottleneck free-riders by the slowest-selling item adjusted for qty', () => {
    const [atta, , spices, dal] = DEMO_SHOPS.kirana.catalog; // atta=34/d, spices=11/d, dal=24/d
    const res = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: atta, qty: 1 }, // 238/wk
        { item: spices, qty: 1 }, // 77/wk
        { item: dal, qty: 3 }, // (24 * 7) / 3 = 56/wk <- bottleneck!
      ],
      comboPrice: 600,
      overlapRate: 0.45,
      expectedUpgraders: 20,
    });
    expect(res.bottleneckWeeklyUnits).toBe(56);
    expect(res.freeRiders).toBeCloseTo(56 * 0.45, 4);
  });

  it('flags over-discounted bundle when comboMargin <= M_baseline, below-cost, and non-discount', () => {
    const [atta, , spices, dal] = DEMO_SHOPS.kirana.catalog;
    const overDiscount = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: atta, qty: 1 },
        { item: spices, qty: 1 },
        { item: dal, qty: 1 },
      ],
      comboPrice: 455, // high discount -> comboMargin <= M_baseline
      overlapRate: 0.45,
      expectedUpgraders: 20,
      extraBoxCost: 20,
    });
    expect(overDiscount.comboMargin).toBeLessThanOrEqual(overDiscount.mBaseline);
    expect(overDiscount.guardrails.isOverDiscounted).toBe(true);

    const belowCost = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: atta, qty: 1 },
        { item: dal, qty: 1 },
      ],
      comboPrice: 250,
      overlapRate: 0.15,
      expectedUpgraders: 20,
    });
    expect(belowCost.guardrails.isBelowCost).toBe(true);
    expect(belowCost.verdict).toMatch(/lose/i);

    const nonDiscount = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: atta, qty: 1 },
        { item: dal, qty: 1 },
      ],
      comboPrice: atta.selling_price + dal.selling_price + 10,
      overlapRate: 0.15,
      expectedUpgraders: 20,
    });
    expect(nonDiscount.guardrails.isNonDiscount).toBe(true);
  });

  it('triggers mixed shelf-life alert when max(w_i) - min(w_i) >= 0.05', () => {
    const [, oil, , , paneer] = DEMO_SHOPS.kirana.catalog; // oil w=0.01, paneer w=0.08 -> diff 0.07
    const res = simulateCombo({
      shopContext: kiranaShop,
      selectedItems: [
        { item: oil, qty: 1 },
        { item: paneer, qty: 1 },
      ],
      comboPrice: 240,
      overlapRate: 0.15,
      expectedUpgraders: 20,
    });
    expect(res.guardrails.spoilageSpread).toBeCloseTo(0.07, 4);
    expect(res.guardrails.isMixedShelfLife).toBe(true);
    expect(res.guardrails.isMixedShelfLife).toBe(true);
  });

  it('flags multi-quantity capacity warning when standalone + dailyComboUnits * qty > 85% of Q_cap', () => {
    const sweet = DEMO_SHOPS.sweet_shop;
    const kaju = sweet.catalog[0]; // cap 50, base 28
    const platter = sweet.catalog[1]; // cap 100, base 78 -> already 78% of cap
    const res = simulateCombo({
      shopContext: sweet.shop_context,
      selectedItems: [
        { item: kaju, qty: 1 },
        { item: platter, qty: 2 }, // 2x platter per combo pushes well past 85% and 100% of 100
      ],
      comboPrice: 650,
      overlapRate: 0.45,
      expectedUpgraders: 35,
    });
    expect(res.guardrails.hasCapacityWarning).toBe(true);
    const platterAlert = res.guardrails.capacityAlerts.find((a) => a.itemId === platter.id);
    expect(platterAlert).toBeDefined();
    expect(platterAlert.exceeds85Pct).toBe(true);
    expect(platterAlert.fulfilledOutput).toBe(100);
  });

  it('enforces legal MRP ceiling and Pharmacy regulatory caution on medicine strips', () => {
    const pharmacy = DEMO_SHOPS.pharmacy;
    const [brandedStrip, genericStrip, thermo] = pharmacy.catalog;
    const mrpCeiling = brandedStrip.mrp + 2 * thermo.selling_price;

    const res = simulateCombo({
      shopContext: pharmacy.shop_context,
      selectedItems: [
        { item: brandedStrip, qty: 1 },
        { item: thermo, qty: 2 },
      ],
      comboPrice: mrpCeiling + 50, // tries to exceed MRP ceiling
      overlapRate: 0.15,
      expectedUpgraders: 15,
    });
    expect(res.guardrails.hasMrpCap).toBe(true);
    expect(res.guardrails.mrpLocked).toBe(true);
    expect(res.comboPrice).toBe(mrpCeiling);
    expect(res.guardrails.pharmacyCaution).toBe(true);

    const genericCombo = simulateCombo({
      shopContext: pharmacy.shop_context,
      selectedItems: [
        { item: genericStrip, qty: 2 },
        { item: thermo, qty: 1 },
      ],
      comboPrice: 340,
      overlapRate: 0.15,
      expectedUpgraders: 15,
    });
    expect(genericCombo.guardrails.pharmacyCaution).toBe(true);
  });
});

describe('Net Walk-In Verdict & Loose vs. Branded Ceiling Guardrails', () => {
  it('flips verdict to Bad Call when walk-in basket loss exceeds item profit gain (and Risky when >35% while calibrating)', () => {
    const kirana = DEMO_SHOPS.kirana;
    // Traffic driver with high companion basket margin: small hike loses walk-ins worth more than item gain
    const trafficItem = {
      id: 'td-milk',
      name: 'Fresh Milk (500ml)',
      selling_price: 28,
      direct_cost: 25.5,
      spoilage_rate: 0.02,
      baseline_daily_units: 60,
      item_role: 'traffic_driver',
      is_mrp_capped: false,
      is_loose_item: false,
    };

    const badRes = simulatePriceChange({
      shopContext: { ...kirana.shop_context, competition: 'High', avg_companion_basket_margin: 45, days_active: 30 },
      item: trafficItem,
      newPrice: 33,
    });
    expect(badRes.walkInBasketLoss).toBeGreaterThan(badRes.itemDailyProfitChange);
    expect(badRes.netDailyProfitChange).toBeLessThanOrEqual(0);
    expect(badRes.verdictStatus).toBe('bad_call');
    expect(badRes.verdict).toBe('Fewer walk-ins cost more on other items than this price hike earns.');

    // Calibrating shop where net > 0 but walk-in loss eats >35% of item gain -> Risky
    const riskyRes = simulatePriceChange({
      shopContext: { ...kirana.shop_context, competition: 'Low', avg_companion_basket_margin: 18, days_active: 30 },
      item: { ...trafficItem, selling_price: 100, direct_cost: 80, baseline_daily_units: 30 },
      newPrice: 112,
    });
    expect(riskyRes.netDailyProfitChange).toBeGreaterThan(0);
    expect(riskyRes.walkInBasketLoss).toBeGreaterThan(0.35 * riskyRes.itemDailyProfitChange);
    expect(riskyRes.verdictStatus).toBe('risky');
  });

  it('triggers Bad Call, sharp demand drop, and branded warning when loose price >= branded equivalent', () => {
    const kirana = DEMO_SHOPS.kirana;
    const looseAtta = kirana.catalog.find((i) => i.id === 'k-atta'); // P=210, branded_equivalent_price=240

    const res = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: looseAtta,
      newPrice: 248,
    });
    expect(res.isLooseBrandedCeilingHit).toBe(true);
    expect(res.verdictStatus).toBe('bad_call');
    expect(res.verdict).toBe(
      'At ₹248, loose stock costs more than branded packs (~₹240). Buyers will pick the branded pack instead.'
    );

    // Also defaults branded_equivalent_price to Math.round(selling_price * 1.15) when omitted
    const looseNoBrandPrice = {
      id: 'loose-rice',
      name: 'Loose Rice (1kg)',
      selling_price: 60,
      direct_cost: 48,
      spoilage_rate: 0.02,
      baseline_daily_units: 25,
      item_role: 'core',
      is_loose_item: true,
    };
    const defaultBrandRes = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: looseNoBrandPrice,
      newPrice: 69, // Math.round(60 * 1.15) === 69
    });
    expect(defaultBrandRes.brandedEquivalentPrice).toBe(69);
    expect(defaultBrandRes.isLooseBrandedCeilingHit).toBe(true);
    expect(defaultBrandRes.verdictStatus).toBe('bad_call');
  });

  it('adjusts buyer drop-off live when customerReactionScale changes', () => {
    const kirana = DEMO_SHOPS.kirana;
    const dal = kirana.catalog[3]; // Toor Dal
    const gentle = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: dal,
      newPrice: dal.selling_price + 15,
      customerReactionScale: 0.6,
    });
    const harsh = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: dal,
      newPrice: dal.selling_price + 15,
      customerReactionScale: 1.6,
    });
    expect(gentle.qReal).toBeGreaterThan(harsh.qReal);
    expect(gentle.netDailyProfitChange).toBeGreaterThan(harsh.netDailyProfitChange);
  });
});

describe('In-App Screen History & Back Navigation', () => {
  it('navigates Dashboard -> Product Audit -> What-If Simulator and steps back twice to Dashboard', () => {
    let nav = { currentScreen: 'dashboard', screenHistory: [] };

    nav = navigateTo(nav, 'audit');
    expect(nav).toEqual({ currentScreen: 'audit', screenHistory: ['dashboard'] });

    nav = navigateTo(nav, 'simulator');
    expect(nav).toEqual({ currentScreen: 'simulator', screenHistory: ['dashboard', 'audit'] });

    // Back #1: What-If Simulator -> Product Audit
    nav = goBack(nav);
    expect(nav).toEqual({ currentScreen: 'audit', screenHistory: ['dashboard'] });

    // Back #2: Product Audit -> Dashboard
    nav = goBack(nav);
    expect(nav).toEqual({ currentScreen: 'dashboard', screenHistory: [] });

    // Back #3 on Dashboard with empty stack -> Landing (never leaves/closes app)
    nav = goBack(nav);
    expect(nav).toEqual({ currentScreen: 'landing', screenHistory: [] });

    // Back #4 on Landing -> stays on Landing
    nav = goBack(nav);
    expect(nav).toEqual({ currentScreen: 'landing', screenHistory: [] });
  });

  it('defaults to dashboard when backing out of audit/stock/simulator with an empty stack', () => {
    expect(goBack({ currentScreen: 'stock', screenHistory: [] })).toEqual({
      currentScreen: 'dashboard',
      screenHistory: [],
    });
    expect(goBack({ currentScreen: 'simulator', screenHistory: [] })).toEqual({
      currentScreen: 'dashboard',
      screenHistory: [],
    });
  });

  it('syncs Browser History pushState & popstate across landing -> dashboard -> audit -> simulator and steps back one screen at a time', () => {
    const stack = [{ state: null, hash: '' }];
    let idx = 0;
    const listeners = new Set();
    let pushCount = 0;

    const mockWin = {
      location: { hash: '' },
      history: {
        replaceState(state, _title, url) {
          stack[idx] = { state, hash: url };
          mockWin.location.hash = url;
        },
        pushState(state, _title, url) {
          pushCount += 1;
          stack.splice(idx + 1);
          stack.push({ state, hash: url });
          idx = stack.length - 1;
          mockWin.location.hash = url;
        },
        back() {
          if (idx > 0) {
            idx -= 1;
            const entry = stack[idx];
            mockWin.location.hash = entry.hash;
            listeners.forEach((fn) => fn({ state: entry.state }));
          }
        },
      },
      addEventListener(type, fn) {
        if (type === 'popstate') listeners.add(fn);
      },
      removeEventListener(type, fn) {
        if (type === 'popstate') listeners.delete(fn);
      },
    };

    const observed = [];
    const sync = createBrowserHistorySync(mockWin, (next) => observed.push(next));

    // Initial load on landing uses replaceState (0 pushes)
    sync.init('landing');
    expect(mockWin.location.hash).toBe('#landing');
    expect(pushCount).toBe(0);

    // Navigate: landing -> dashboard -> audit -> simulator (deep-linked)
    sync.push({ screen: 'dashboard' });
    sync.push({ screen: 'audit' });
    sync.push({ screen: 'simulator', simulatorMode: 'discount', itemId: 'k-atta' });

    expect(pushCount).toBe(3);
    expect(mockWin.location.hash).toBe('#simulator');
    expect(stack.map((s) => s.state.screen)).toEqual(['landing', 'dashboard', 'audit', 'simulator']);

    // Press Back 3 times via window.history.back() -> triggers popstate without calling pushState
    const pushesBeforeBack = pushCount;
    sync.back();
    expect(sync.getState().screen).toBe('audit');
    expect(mockWin.location.hash).toBe('#audit');

    sync.back();
    expect(sync.getState().screen).toBe('dashboard');
    expect(mockWin.location.hash).toBe('#dashboard');

    sync.back();
    expect(sync.getState().screen).toBe('landing');
    expect(mockWin.location.hash).toBe('#landing');

    // No duplicate pushState entries were added during popstate handling
    expect(pushCount).toBe(pushesBeforeBack);
    expect(observed.slice(-3).map((o) => ({ screen: o.screen, fromPopstate: o.fromPopstate }))).toEqual([
      { screen: 'audit', fromPopstate: true },
      { screen: 'dashboard', fromPopstate: true },
      { screen: 'landing', fromPopstate: true },
    ]);

    sync.destroy();
  });

  it('seeds base landing history entry when loaded directly on #dashboard so Back returns to landing', () => {
    const stack = [{ state: null, hash: '#dashboard' }];
    let idx = 0;
    const listeners = new Set();

    const mockWin = {
      location: { hash: '#dashboard' },
      history: {
        replaceState(state, _title, url) {
          stack[idx] = { state, hash: url };
          mockWin.location.hash = url;
        },
        pushState(state, _title, url) {
          stack.push({ state, hash: url });
          idx = stack.length - 1;
          mockWin.location.hash = url;
        },
        back() {
          if (idx > 0) {
            idx -= 1;
            const entry = stack[idx];
            mockWin.location.hash = entry.hash;
            listeners.forEach((fn) => fn({ state: entry.state }));
          }
        },
      },
      addEventListener(type, fn) {
        if (type === 'popstate') listeners.add(fn);
      },
      removeEventListener(type, fn) {
        if (type === 'popstate') listeners.delete(fn);
      },
    };

    let currentScreen = 'dashboard';
    const sync = createBrowserHistorySync(mockWin, (next) => {
      currentScreen = next.screen;
    });
    sync.init('landing');

    expect(stack.map((s) => s.state.screen)).toEqual(['landing', 'dashboard']);
    sync.back();
    expect(currentScreen).toBe('landing');
    expect(mockWin.location.hash).toBe('#landing');
    sync.destroy();
  });
});

describe('Zero-Change Simulator State & Smart Suggestions', () => {
  it('returns neutral READY TO TEST state with zero profit range when testPrice === currentPrice', () => {
    const kirana = DEMO_SHOPS.kirana;
    const atta = kirana.catalog[0];
    const res = simulatePriceChange({
      shopContext: kirana.shop_context,
      item: atta,
      newPrice: atta.selling_price,
    });
    expect(res.isZeroChange).toBe(true);
    expect(res.verdictStatus).toBe('ready');
    expect(res.verdictLabel).toBe('MOVE THE SLIDER TO TEST');
    expect(res.netDailyProfitChange).toBe(0);
    expect(res.netChangeBand).toEqual({ low: 0, mid: 0, high: 0 });
  });

  it('computes strictly top 3 Smart Suggestions & Risks (Expiring Soon, Restock Winner, Skip Reorder)', () => {
    const kirana = DEMO_SHOPS.kirana;
    const suggestions = computeSmartSuggestions(
      kirana.shop_context,
      kirana.catalog,
      kirana.batch_stock,
      kirana.daily_logs
    );
    expect(suggestions.alerts.length).toBeLessThanOrEqual(3);
    expect(suggestions.alerts.length).toBeGreaterThanOrEqual(2);
    expect(suggestions.alerts[0].tone).toBe('red');
    expect(suggestions.alerts[1].tone).toBe('emerald');
  });
});

describe('ExcelJS Multi-Sheet Ledger Export', () => {
  it('generates multi-month tabs (newest first) + Product Audit with live formulas and frozen Row 7', async () => {
    const kirana = DEMO_SHOPS.kirana;
    const { workbook, filename, monthLabels, monthSheetCount } = buildShopWorkbook({
      shopContext: kirana.shop_context,
      catalog: kirana.catalog,
      dailyLogs: kirana.daily_logs,
      batchStock: kirana.batch_stock,
    });

    expect(filename).toBe('DukaanSim_Sharma_Kirana_Ledger.xlsx');
    expect(monthSheetCount).toBe(2);
    expect(monthLabels).toEqual(['Dec 2026', 'Nov 2026']);
    expect(workbook.worksheets.map((w) => w.name)).toEqual(['Dec 2026', 'Nov 2026', 'Product Audit']);

    const decSheet = workbook.getWorksheet('Dec 2026');
    expect(decSheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 7 });
    expect(decSheet.getCell('A7').value).toBe('Date');
    expect(decSheet.getCell('J7').value).toBe('Take-Home Profit');
    expect(decSheet.getCell('J8').value).toMatchObject({ formula: 'E8-F8-H8-I8' });
    expect(decSheet.getCell('K8').value).toMatchObject({ formula: 'IF(E8>0,J8/E8,0)' });
    expect(decSheet.getCell('E5').numFmt).toBe('₹#,##,##0');

    // Verify buffer round-trip cleanly
    const buffer = await workbook.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(buffer);
    expect(reloaded.worksheets.map((w) => w.name)).toEqual(['Dec 2026', 'Nov 2026', 'Product Audit']);
  });

  it('automatically creates a new monthly tab when a new calendar month entry is logged', () => {
    const kirana = DEMO_SHOPS.kirana;
    const extraJanLog = {
      date: '2027-01-05',
      item_id: kirana.catalog[0].id,
      units_sold: 40,
      units_wasted: 1,
      cash_out_stock: false,
      day_type: 'weekday',
    };

    const { monthLabels, workbook } = buildShopWorkbook({
      shopContext: kirana.shop_context,
      catalog: kirana.catalog,
      dailyLogs: [extraJanLog, ...kirana.daily_logs],
      batchStock: kirana.batch_stock,
    });

    expect(monthLabels).toEqual(['Jan 2027', 'Dec 2026', 'Nov 2026']);
    expect(workbook.worksheets[0].name).toBe('Jan 2027');
  });
});

describe('Manage Dashboard Profit Identity, New-Shop State & Card 4 Colors', () => {
  it('(a) satisfies Card 1 - Card 2 - Card 3 === Card 4 to the exact rupee across all demo and newly created shops', () => {
    Object.values(DEMO_SHOPS).forEach((shop) => {
      const audit = computeShopAudit(shop.shop_context, shop.catalog, shop.daily_logs);
      const h = audit.profitHierarchy;
      expect(h.card2StockAndWaste).toBe(h.card2Stock + h.card2Waste);
      expect(h.card1Sales - h.card2StockAndWaste - h.card3Bills).toBe(h.card4TakeHome);
      expect(h.monthSales - h.monthStockAndWaste - h.monthBills).toBe(h.monthTakeHome);
    });

    const freshShopAudit = computeShopAudit(
      { id: 'new-1', name: 'Fresh Store', shop_type: 'kirana', monthly_overhead: 15000 },
      [],
      []
    );
    expect(freshShopAudit.profitHierarchy.card1Sales).toBe(0);
    expect(freshShopAudit.profitHierarchy.card2StockAndWaste).toBe(0);
    expect(freshShopAudit.profitHierarchy.card3Bills).toBe(500);
    expect(freshShopAudit.profitHierarchy.card4TakeHome).toBe(-500);
    expect(
      freshShopAudit.profitHierarchy.card1Sales -
        freshShopAudit.profitHierarchy.card2StockAndWaste -
        freshShopAudit.profitHierarchy.card3Bills
    ).toBe(freshShopAudit.profitHierarchy.card4TakeHome);
  });

  it('(b) newly created shop with 0 logged days never renders 30 days or hardcoded 8%/12% pills', () => {
    const emptyShop = {
      shop_context: {
        id: 'new-empty',
        name: 'Kiran General Store',
        shop_type: 'kirana',
        monthly_overhead: 18000,
        days_active: 0,
      },
      catalog: [],
      daily_logs: [],
      batch_stock: [],
      decision_memory: [],
    };

    const suggestions = computeSmartSuggestions(
      emptyShop.shop_context,
      emptyShop.catalog,
      emptyShop.batch_stock,
      emptyShop.daily_logs
    );
    expect(suggestions.hasTrendData).toBe(false);
    expect(suggestions.salesVsUsualPct).toBeNull();
    expect(suggestions.stockWasteVsUsualPct).toBeNull();
    expect(suggestions.netVsUsualPct).toBeNull();

    const html = renderToStaticMarkup(
      React.createElement(ManageView, {
        shopContext: emptyShop.shop_context,
        catalog: emptyShop.catalog,
        dailyLogs: emptyShop.daily_logs,
        batchStock: emptyShop.batch_stock,
        decisionMemory: emptyShop.decision_memory,
        onSaveDailyLog: () => {},
        onSimulate14DaysPassed: () => {},
        onClearExpiring: () => {},
        onOrderWinner: () => {},
        onOpenAudit: () => {},
      })
    );

    expect(html).not.toContain('Based on 30 days of data');
    expect(html).not.toContain('8% less than usual today');
    expect(html).not.toContain('12% higher');
    expect(html).toContain('Starting estimate • Save Day 1 to track real profit');
    expect(html).toContain('Add your first 2–3 items in Items &amp; Profit');
  });

  it('(c) switches Card 4 to red loss style when Take-Home Profit < 0 and neutral when 0', () => {
    expect(getTakeHomeCardTheme(450).variant).toBe('positive');
    expect(getTakeHomeCardTheme(450).cardClass).toContain('bg-[#EBF7F0]');

    expect(getTakeHomeCardTheme(0).variant).toBe('zero');
    expect(getTakeHomeCardTheme(0).cardClass).toContain('bg-[#FDF8F3]');

    const lossTheme = getTakeHomeCardTheme(-500);
    expect(lossTheme.variant).toBe('negative');
    expect(lossTheme.cardClass).toContain('bg-[#FCECE9]');
    expect(lossTheme.cardClass).toContain('border-[#D9483B]');
    expect(lossTheme.amountClass).toContain('text-[#B92B20]');

    const lossHtml = renderToStaticMarkup(
      React.createElement(ManageView, {
        shopContext: { id: 'loss-shop', name: 'Loss Test', shop_type: 'kirana', monthly_overhead: 15000 },
        catalog: [],
        dailyLogs: [],
        batchStock: [],
        decisionMemory: [],
        onSaveDailyLog: () => {},
        onSimulate14DaysPassed: () => {},
        onClearExpiring: () => {},
        onOrderWinner: () => {},
      })
    );
    expect(lossHtml).toContain('bg-[#FCECE9]');
    expect(lossHtml).toContain('border-[#D9483B]');
    expect(lossHtml).toContain('Bills exceed sales');
  });
});

describe('Creatable Stock Batch Form & Empty-Shop Sync', () => {
  it('allows typing a new item in a 0-product shop and syncs it into both Stock & Expiry and Product Audit', () => {
    const emptyShopHtml = renderToStaticMarkup(
      React.createElement(StockExpiryView, {
        catalog: [],
        batchStock: [],
        initialShowForm: true,
        onAddBatch: () => {},
        onClearBatch: () => {},
        onMakeCombo: () => {},
        onTestPrice: () => {},
      })
    );

    // Must render a direct text input instead of an empty <select>, plus cost/price fields & disabled Save
    expect(emptyShopHtml).not.toContain('<select');
    expect(emptyShopHtml).toContain('Type item name (e.g., Basmati Rice 5kg)');
    expect(emptyShopHtml).toContain('Buying Cost (₹/unit)');
    expect(emptyShopHtml).toContain('Selling Price (₹/unit)');
    expect(emptyShopHtml).toContain('disabled=""');

    // Validation blocks Save until valid name, cost, price, and units > 0 are provided
    const incomplete = buildBatchAndOptionalProduct({
      existingCatalog: [],
      selectedItemId: CREATE_NEW_ITEM_VALUE,
      newItemName: 'Basmati Rice 5kg',
      buyingCost: '',
      sellingPrice: '',
      unitsOnHand: 20,
    });
    expect(incomplete.valid).toBe(false);

    // Valid new item entry creates both catalog product and linked batch
    const created = buildBatchAndOptionalProduct({
      existingCatalog: [],
      selectedItemId: CREATE_NEW_ITEM_VALUE,
      newItemName: 'Basmati Rice 5kg',
      buyingCost: 420,
      sellingPrice: 520,
      batchCode: 'RICE-01',
      unitsOnHand: 20,
      daysToExpiry: 90,
      nonPerishable: true,
      shopCategory: 'kirana',
      now: 1700000000000,
    });

    expect(created.valid).toBe(true);
    expect(created.newItem).toMatchObject({
      name: 'Basmati Rice 5kg',
      direct_cost: 420,
      selling_price: 520,
      spoilage_rate: 0,
    });
    expect(created.newBatch).toMatchObject({
      item_id: created.newItem.id,
      units_on_hand: 20,
      unit_cost: 420,
      is_non_perishable: true,
    });

    const updatedCatalog = [created.newItem];
    const updatedBatches = [created.newBatch];

    const stockAfterHtml = renderToStaticMarkup(
      React.createElement(StockExpiryView, {
        catalog: updatedCatalog,
        batchStock: updatedBatches,
        initialShowForm: true,
        onAddBatch: () => {},
        onClearBatch: () => {},
        onMakeCombo: () => {},
        onTestPrice: () => {},
      })
    );
    expect(stockAfterHtml).toContain('Basmati Rice 5kg');
    expect(stockAfterHtml).toContain('+ Add New Item...');

    const audit = computeShopAudit(
      { id: 'fresh-shop', name: 'New Kirana', shop_type: 'kirana', monthly_overhead: 15000 },
      updatedCatalog,
      []
    );
    const auditHtml = renderToStaticMarkup(
      React.createElement(CatalogBuckets, {
        shopContext: { id: 'fresh-shop', name: 'New Kirana', shop_type: 'kirana', monthly_overhead: 15000 },
        catalog: updatedCatalog,
        dailyLogs: [],
        audit,
        batchStock: updatedBatches,
        onAddItem: () => {},
        onEditItem: () => {},
        onDeleteItem: () => {},
        onSimulateItem: () => {},
      })
    );
    expect(auditHtml).toContain('Basmati Rice 5kg');
    expect(auditHtml).toContain('20 left');
  });
});

describe('Plain-English Wording & Warm Storefront Dark Mode', () => {
  it('renders plain shopkeeper English across screens while preserving Customer Reaction', () => {
    const kirana = DEMO_SHOPS.kirana;
    const simHtml = renderToStaticMarkup(
      React.createElement(SimulateView, {
        shopContext: kirana.shop_context,
        catalog: kirana.catalog,
        onApplyDecision: () => {},
      })
    );
    expect(simHtml).toContain('Test a Change');
    expect(simHtml).toContain('Try a New Price');
    expect(simHtml).toContain('Will This Help You?');
    expect(simHtml).toContain('MOVE THE SLIDER TO TEST');
    expect(simHtml).toContain('Customer Reaction');
    expect(simHtml).toContain('Buyers stay');
    expect(simHtml).toContain('Buyers switch easily');
    expect(simHtml).toContain('Min. Sales Needed');
    expect(simHtml).toContain('Extra Cash / Week');
    expect(simHtml).toContain('Accuracy');
    expect(simHtml).toContain('Supplier Raised Cost');
    expect(simHtml).toContain('Swap an Item');
    expect(simHtml).not.toContain('What-If Simulator');
    expect(simHtml).not.toContain('WORTH TRYING');

    const audit = computeShopAudit(kirana.shop_context, kirana.catalog, kirana.daily_logs);
    const auditHtml = renderToStaticMarkup(
      React.createElement(CatalogBuckets, {
        shopContext: kirana.shop_context,
        catalog: kirana.catalog,
        dailyLogs: kirana.daily_logs,
        audit,
        batchStock: kirana.batch_stock,
        onAddItem: () => {},
        onEditItem: () => {},
        onDeleteItem: () => {},
        onSimulateItem: () => {},
      })
    );
    expect(auditHtml).toContain('Items &amp; Profit');
    expect(auditHtml).toContain('Download Excel');
    expect(auditHtml).toContain('Best Sellers');
    expect(auditHtml).toContain('Good Profit');
    expect(auditHtml).toContain('Low Profit');
    expect(auditHtml).toContain('Slow &amp; Low Profit');
    expect(auditHtml).toContain('Try Price');
    expect(auditHtml).not.toContain('Product Audit');

    const areaHtml = renderToStaticMarkup(
      React.createElement(AreaCompetitionDrawer, {
        shopContext: kirana.shop_context,
        onUpdateLocation: () => {},
        onClose: () => {},
      })
    );
    expect(areaHtml).toContain('Your Area');
    expect(areaHtml).toContain('Area Crowd');
    expect(areaHtml).toContain('Similar Shops Nearby');
    expect(areaHtml).toContain('Type of Area');
    expect(areaHtml).toContain('Busy Places Nearby');
    expect(areaHtml).toContain('How Your Area Affects Advice');
    expect(areaHtml).toContain('Update My Location');
  });

  it('toggles dark class on documentElement and persists theme choice in localStorage', () => {
    const classSet = new Set();
    const mockDoc = {
      documentElement: {
        classList: {
          add: (cls) => classSet.add(cls),
          remove: (cls) => classSet.delete(cls),
          contains: (cls) => classSet.has(cls),
        },
      },
    };
    const store = new Map();
    const mockStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
    };

    // Default theme is light
    expect(loadSavedTheme(mockStorage)).toBe('light');
    applyTheme('light', mockDoc, mockStorage);
    expect(classSet.has('dark')).toBe(false);
    expect(mockStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    // Toggle to dark -> sets class on <html> & saves in localStorage
    const afterDark = toggleTheme('light', mockDoc, mockStorage);
    expect(afterDark).toBe('dark');
    expect(classSet.has('dark')).toBe(true);
    expect(mockStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(loadSavedTheme(mockStorage)).toBe('dark');

    // Toggle back to light -> removes class & updates storage
    const afterLight = toggleTheme('dark', mockDoc, mockStorage);
    expect(afterLight).toBe('light');
    expect(classSet.has('dark')).toBe(false);
    expect(mockStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('requires shop name in Add My Shop Step 1 before advancing', () => {
    const html = renderToStaticMarkup(
      React.createElement(NewShopModal, {
        onCreateShop: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('required=""');
    expect(html).toContain('Enter your shop&#x27;s name to move forward');
    expect(html).toContain('disabled=""');
  });

  it('renders LandingPage with warm storefront styling, tall phone mockup, and custom shop illustrations', () => {
    const html = renderToStaticMarkup(
      React.createElement(LandingPage, {
        onAddMyShop: () => {},
        onOpenDemoShop: () => {},
        onExploreDemos: () => {},
      })
    );
    expect(html).toContain('bg-[#963B23]');
    expect(html).toContain('bg-[#D9531E]');
    expect(html).toContain('min-h-[590px]');
    expect(html).toContain('Try dragging slider to test live');
    expect(html).toContain('CHOOSE YOUR SHOP TYPE TO TEST IT');
    expect(html).toContain('Grocery &amp; Daily Essentials');
    expect(html).toContain('Mithai &amp; Snacks');
    expect(html).toContain('Clothes &amp; Shoes');
    expect(html).toContain('Tools &amp; Supplies');
    expect(html).toContain('Medicines &amp; Chemists');
    expect(html).toContain('Try →');
  });
});

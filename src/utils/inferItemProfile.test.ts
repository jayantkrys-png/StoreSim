import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { computeEffectiveSpoilageRate, inferItemProfile } from './inferItemProfile.ts';
import { InventoryEditorModal } from '../components/manage/InventoryEditorModal.jsx';
import { computeShopAudit } from '../engine/unitEconomics.js';

describe('4-Layer Automatic Item Profile & Spoilage Engine', () => {
  it('Layer 1 overrides generic guesses from explicit batch shelf life while retaining loose/MRP flags', () => {
    const nonPerish = inferItemProfile({
      itemName: 'Basmati Rice 5kg',
      shopCategory: 'kirana',
      isNonPerishableBatch: true,
    });
    expect(nonPerish.estimatedSpoilageRate).toBe(0);
    expect(nonPerish.isPerishable).toBe(false);
    expect(nonPerish.inferenceSource).toBe('batch_shelf_life');
    expect(nonPerish.isLooseItem).toBe(true);

    const ultraFresh = inferItemProfile({
      itemName: 'Special Sweet Box',
      shopCategory: 'sweet_shop',
      batchShelfLifeDays: 2,
    });
    expect(ultraFresh.estimatedSpoilageRate).toBe(9);
    expect(ultraFresh.isPerishable).toBe(true);
    expect(ultraFresh.label).toBe('Ultra-fresh (1–3d shelf life)');

    const shortLife = inferItemProfile({
      itemName: 'Dolo 650 Strip',
      shopCategory: 'pharmacy',
      batchShelfLifeDays: 10,
    });
    expect(shortLife.estimatedSpoilageRate).toBe(5);
    expect(shortLife.hasMrp).toBe(true);

    const medLife = inferItemProfile({
      itemName: 'Khoya Pack',
      shopCategory: 'kirana',
      batchShelfLifeDays: 30,
    });
    expect(medLife.estimatedSpoilageRate).toBe(2.5);

    const longLife = inferItemProfile({
      itemName: 'Biscuit Tin',
      shopCategory: 'kirana',
      batchShelfLifeDays: 120,
    });
    expect(longLife.estimatedSpoilageRate).toBe(1.5);
  });

  it('Layer 2 matches English & Hinglish retail dictionary items accurately', () => {
    const doodh = inferItemProfile({ itemName: 'Amul Doodh Pouch', shopCategory: 'kirana' });
    expect(doodh.estimatedSpoilageRate).toBe(9);
    expect(doodh.defaultShelfLifeDays).toBe(2);
    expect(doodh.inferenceSource).toBe('retail_dictionary');

    const kaju = inferItemProfile({ itemName: 'Kaju Katli', shopCategory: 'sweet_shop' });
    expect(kaju.estimatedSpoilageRate).toBe(5);
    expect(kaju.defaultShelfLifeDays).toBe(7);

    const atta = inferItemProfile({ itemName: 'Loose Atta', shopCategory: 'kirana' });
    expect(atta.estimatedSpoilageRate).toBe(2.5);
    expect(atta.isLooseItem).toBe(true);
    expect(atta.hasMrp).toBe(false);

    const dolo = inferItemProfile({ itemName: 'Dolo Tablet Strip', shopCategory: 'pharmacy' });
    expect(dolo.estimatedSpoilageRate).toBe(1.5);
    expect(dolo.hasMrp).toBe(true);

    const shirt = inferItemProfile({ itemName: 'Casual Cotton Shirt', shopCategory: 'apparel' });
    expect(shirt.estimatedSpoilageRate).toBe(0);
    expect(shirt.isPerishable).toBe(false);
  });

  it('Layer 3 classifies unfamiliar local/regional names via structural freshness, sizing, packaging & bulk cues', () => {
    const freshLocal = inferItemProfile({ itemName: 'Raju Fresh Mix', shopCategory: 'kirana' });
    expect(freshLocal.estimatedSpoilageRate).toBe(8);
    expect(freshLocal.defaultShelfLifeDays).toBe(3);
    expect(freshLocal.inferenceSource).toBe('structural_cues');

    const durableLocal = inferItemProfile({ itemName: 'Brass Clamp 2 inch', shopCategory: 'hardware' });
    expect(durableLocal.estimatedSpoilageRate).toBe(0);
    expect(durableLocal.isPerishable).toBe(false);
    expect(durableLocal.inferenceSource).toBe('structural_cues');

    const packagedLocal = inferItemProfile({ itemName: 'Shreeji Khakhra 250g', shopCategory: 'kirana' });
    expect(packagedLocal.estimatedSpoilageRate).toBe(1.5);
    expect(packagedLocal.hasMrp).toBe(true);
    expect(packagedLocal.inferenceSource).toBe('structural_cues');

    const bulkLocal = inferItemProfile({ itemName: 'Desi Dana 5kg', shopCategory: 'kirana' });
    expect(bulkLocal.estimatedSpoilageRate).toBe(2.5);
    expect(bulkLocal.isLooseItem).toBe(true);
    expect(bulkLocal.inferenceSource).toBe('structural_cues');
  });

  it('Layer 4 uses shop average when >=7 days exist, otherwise falls back to industry baselines', () => {
    const historyItem = inferItemProfile({
      itemName: 'Gond',
      shopCategory: 'kirana',
      shopAvgWasteRate: 4.2,
      shopLoggedDays: 10,
    });
    expect(historyItem.estimatedSpoilageRate).toBe(4.2);
    expect(historyItem.inferenceSource).toBe('shop_history');

    const noHistoryKirana = inferItemProfile({
      itemName: 'Gond',
      shopCategory: 'kirana',
      shopAvgWasteRate: 4.2,
      shopLoggedDays: 3,
    });
    expect(noHistoryKirana.estimatedSpoilageRate).toBe(2.5);
    expect(noHistoryKirana.inferenceSource).toBe('industry_baseline');

    expect(inferItemProfile({ itemName: 'Gond', shopCategory: 'sweet_shop' }).estimatedSpoilageRate).toBe(7);
    expect(inferItemProfile({ itemName: 'Gond', shopCategory: 'pharmacy' }).hasMrp).toBe(true);
    expect(inferItemProfile({ itemName: 'Gond', shopCategory: 'hardware' }).estimatedSpoilageRate).toBe(0.5);
    expect(inferItemProfile({ itemName: 'Gond', shopCategory: 'apparel' }).estimatedSpoilageRate).toBe(0);
  });

  it('Bayesian self-correction resists Day 1 outliers and converges cleanly at high volume', () => {
    // 1 sold, 1 spoiled on Day 1 should NOT blow up to 50%
    const day1Outlier = computeEffectiveSpoilageRate(2.5, 1, 1);
    expect(day1Outlier).toBeCloseTo(4.33, 2);

    // High volume (500 sold, 45 spoiled) smoothly adapts toward real ~8.3% waste
    const highVol = computeEffectiveSpoilageRate(2.5, 500, 45);
    expect(highVol).toBeGreaterThan(7.5);
    expect(highVol).toBeLessThan(8.5);

    // Wired into computeShopAudit True Cost After Waste
    const audit = computeShopAudit(
      { id: 'test-shop', name: 'Test', shop_type: 'kirana', monthly_overhead: 0 },
      [
        {
          id: 'item-1',
          name: 'Dahi',
          selling_price: 50,
          direct_cost: 40,
          spoilage_rate: 0.025,
          baseline_daily_units: 20,
        },
      ],
      [
        { date: '2026-12-15', item_id: 'item-1', units_sold: 200, units_wasted: 20, day_type: 'weekday' },
      ]
    );
    // Prior 2.5% shifted upward by 20 wasted / 220 handled -> effectiveCost > 40/(1-0.025)
    expect(audit.itemsWithBuckets[0].economics.effectiveCost).toBeGreaterThan(40 / (1 - 0.025));
  });

  it('removes manual Spoilage / Waste % input from InventoryEditorModal and displays auto-detected preview', () => {
    const html = renderToStaticMarkup(
      React.createElement(InventoryEditorModal, {
        item: {
          id: 'k-atta',
          name: 'Loose Atta (5kg)',
          selling_price: 210,
          direct_cost: 185,
          spoilage_rate: 0.025,
          baseline_daily_units: 18,
          item_role: 'traffic_driver',
        },
        shopContext: { shop_type: 'kirana' },
        onSave: () => {},
        onClose: () => {},
      })
    );

    expect(html).not.toContain('Spoilage / Waste %');
    expect(html).toContain('Estimated waste: ~2.5% (updates automatically from your daily sales)');
  });
});

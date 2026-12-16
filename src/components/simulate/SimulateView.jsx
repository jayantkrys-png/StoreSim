import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Flame,
  Gift,
  Lightbulb,
  Lock,
  PackagePlus,
  Percent,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { INDUSTRY_PROFILES } from '../../data/industryProfiles.js';
import {
  OVERLAP_TIERS,
  simulateCombo,
  simulateDiscount,
  simulateNewProductLaunch,
  simulatePriceChange,
  simulateProductSwap,
  simulateSupplierCostShock,
} from '../../engine/simulator.js';
import { formatINR, formatSignedINR, formatUnits } from '../../utils/formatters.js';
import { VerdictCard } from './VerdictCard.jsx';

const MODES = [
  { id: 'price_change', label: 'Change Price', icon: Sliders },
  { id: 'discount', label: 'Clearance Sale', icon: Percent },
  { id: 'cost_shock', label: 'Cost Went Up', icon: TrendingUp },
  { id: 'new_product', label: 'Add New Item', icon: PackagePlus },
  { id: 'combo', label: 'Make Combo', icon: Gift },
  { id: 'product_swap', label: 'Replace Item', icon: ArrowRightLeft },
];

const DAY_TYPE_OPTIONS = [
  { id: 'Normal Week', season: 'Normal', dayPulse: 'Normal' },
  { id: 'Weekend', season: 'Normal', dayPulse: 'Busy' },
  { id: 'Festival', season: 'Festival', dayPulse: 'Normal' },
];

export function SimulateView({
  shopContext,
  catalog,
  initialItemId,
  initialMode = 'price_change',
  initialDiscountIntent = 'grow_regular',
  initialClearUnits = null,
  onApplyDecision,
}) {
  const profile = INDUSTRY_PROFILES[shopContext?.shop_type] || INDUSTRY_PROFILES.kirana;
  const [mode, setMode] = useState(initialMode);
  const [selectedId, setSelectedId] = useState(initialItemId || catalog[0]?.id || '');

  const item = catalog.find((i) => i.id === selectedId) || catalog[0];
  const fallbackSecond = catalog.find((i) => i.id !== item?.id) || catalog[0];

  // Mode 1: Change Price
  const [newPrice, setNewPrice] = useState(item?.selling_price || 100);
  const [dayType, setDayType] = useState('Normal Week');
  const [customerReactionScale, setCustomerReactionScale] = useState(1.0);
  const [season, setSeason] = useState('Normal');
  const [helperWage, setHelperWage] = useState(400);

  // Mode 2: Discount / Clearance
  const [discIntent, setDiscIntent] = useState(initialDiscountIntent);
  const [discountPct, setDiscountPct] = useState(12);
  const [clearUnits, setClearUnits] = useState(
    initialClearUnits || Math.max(10, Math.round((item?.baseline_daily_units || 15) * 1.5))
  );

  // Mode 3: Supplier Cost Hike
  const [shockCost, setShockCost] = useState(Math.round((item?.direct_cost || 80) * 1.12));
  const [passOnRupees, setPassOnRupees] = useState(
    Math.max(5, Math.round((item?.direct_cost || 80) * 0.12))
  );

  // Mode 4: New Product Launch
  const [isNonPerishable, setIsNonPerishable] = useState(
    shopContext?.shop_type === 'hardware' || shopContext?.shop_type === 'apparel'
  );
  const [newProdPrice, setNewProdPrice] = useState(1180);
  const [newProdBulkCost, setNewProdBulkCost] = useState(720);
  const [newProdDaily, setNewProdDaily] = useState(3);
  const [newProdBulkQty, setNewProdBulkQty] = useState(350);
  const [newProdShelfLife, setNewProdShelfLife] = useState(profile.typical_shelf_life_days || 10);
  const [newProdSpoilage, setNewProdSpoilage] = useState(Math.round(profile.default_w * 100));
  const [smallPremiumPct, setSmallPremiumPct] = useState(8);

  // Mode 5: Multi-Item Combo / Bundle
  const [comboRows, setComboRows] = useState([
    { rowId: 1, itemId: item?.id || catalog[0]?.id || '', qty: 1 },
    { rowId: 2, itemId: fallbackSecond?.id || catalog[0]?.id || '', qty: 1 },
  ]);
  const [nextRowId, setNextRowId] = useState(3);
  const [extraBoxCost, setExtraBoxCost] = useState(0);
  const [boxCostEdited, setBoxCostEdited] = useState(false);
  const [comboPrice, setComboPrice] = useState(
    Math.round(((item?.selling_price || 50) + (fallbackSecond?.selling_price || 50)) * 0.9)
  );
  const [comboPriceEdited, setComboPriceEdited] = useState(false);
  const [overlapRate, setOverlapRate] = useState(0.45);
  const [expectedUpgraders, setExpectedUpgraders] = useState(25);

  // Mode 6: Swap Product
  const [swapTargetId, setSwapTargetId] = useState(fallbackSecond?.id || '');
  const swapItemB = catalog.find((i) => i.id === swapTargetId) || fallbackSecond;
  const [switchPct, setSwitchPct] = useState(35);

  const [appliedTag, setAppliedTag] = useState('');

  function computeSuggestedComboPrice(rows) {
    const total = rows.reduce((sum, r) => {
      const found = catalog.find((c) => c.id === r.itemId);
      return sum + (found ? Number(found.selling_price) * r.qty : 0);
    }, 0);
    return Math.max(1, Math.round(total * 0.9));
  }

  function handleItemSelect(nextId) {
    setSelectedId(nextId);
    const next = catalog.find((i) => i.id === nextId);
    if (!next) return;
    setNewPrice(next.selling_price);
    setCustomerReactionScale(1.0);
    setClearUnits(Math.max(10, Math.round(next.baseline_daily_units * 1.5)));
    const bump = Math.max(5, Math.round(next.direct_cost * 0.12));
    setShockCost(Math.round(next.direct_cost + bump));
    setPassOnRupees(bump);
    const alt = catalog.find((i) => i.id !== nextId) || next;
    setSwapTargetId(alt.id);
    setAppliedTag('');
  }

  function handleAddComboRow() {
    const usedIds = new Set(comboRows.map((r) => r.itemId));
    const nextChoice = catalog.find((c) => !usedIds.has(c.id)) || catalog[0];
    if (!nextChoice) return;
    const updated = [...comboRows, { rowId: nextRowId, itemId: nextChoice.id, qty: 1 }];
    setComboRows(updated);
    setNextRowId((n) => n + 1);
    if (updated.length >= 3 && !boxCostEdited && Number(extraBoxCost) === 0) {
      setExtraBoxCost(20);
    }
    if (!comboPriceEdited) {
      setComboPrice(computeSuggestedComboPrice(updated));
    }
  }

  function handleRemoveComboRow(rowId) {
    if (comboRows.length <= 2) return;
    const updated = comboRows.filter((r) => r.rowId !== rowId);
    setComboRows(updated);
    if (updated.length < 3 && !boxCostEdited) {
      setExtraBoxCost(0);
    }
    if (!comboPriceEdited) {
      setComboPrice(computeSuggestedComboPrice(updated));
    }
  }

  function handleUpdateComboRow(rowId, patch) {
    const updated = comboRows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r));
    setComboRows(updated);
    if (!comboPriceEdited) {
      setComboPrice(computeSuggestedComboPrice(updated));
    }
  }

  if (!item) return null;

  const priceMin = Math.max(1, Math.round(item.selling_price * 0.5));
  const priceMax = item.is_mrp_capped
    ? Number(item.mrp) || item.selling_price
    : Math.max(priceMin + 5, Math.round(item.selling_price * 1.6));

  const activeDayOpt = DAY_TYPE_OPTIONS.find((d) => d.id === dayType) || DAY_TYPE_OPTIONS[0];

  const priceSim = simulatePriceChange({
    shopContext,
    item,
    newPrice,
    season: activeDayOpt.season,
    dayPulse: activeDayOpt.dayPulse,
    helperWagePerDay: Number(helperWage) || 400,
    customerReactionScale,
  });

  const expectedUnitsAtBase =
    priceSim.qBase * priceSim.sMult * (activeDayOpt.dayPulse === 'Busy' ? 1.15 : 1.0);
  const dropFraction =
    expectedUnitsAtBase > 0 ? (expectedUnitsAtBase - priceSim.qReal) / expectedUnitsAtBase : 0;

  let reactionSummaryText = 'No price change';
  if (priceSim.newPrice > priceSim.oldPrice) {
    if (dropFraction >= 0.03) {
      reactionSummaryText = `1 in ${Math.max(2, Math.round(1 / dropFraction))} might leave`;
    } else {
      reactionSummaryText = 'Very few leave (<1 in 30)';
    }
  } else if (priceSim.newPrice < priceSim.oldPrice) {
    const gainPct = Math.max(0, Math.round(-dropFraction * 100));
    reactionSummaryText = `+${gainPct}% more buyers may come`;
  }

  const priceVerdictBannerStyle =
    priceSim.verdictStatus === 'bad_call'
      ? {
          box: 'bg-rose-50 border-rose-300 text-rose-950',
          tag: 'text-[#DC2626]',
          amount: 'text-[#DC2626]',
        }
      : priceSim.verdictStatus === 'risky'
        ? {
            box: 'bg-amber-50 border-amber-300 text-amber-950',
            tag: 'text-[#D97706]',
            amount: 'text-[#D97706]',
          }
        : {
            box: 'bg-emerald-50 border-emerald-200 text-[#1C1917]',
            tag: 'text-[#059669]',
            amount: 'text-[#059669]',
          };

  const discSim = simulateDiscount({
    shopContext,
    item,
    discountPct,
    intent: discIntent,
    stockToClearUnits: clearUnits,
  });

  const shockSim = simulateSupplierCostShock({
    shopContext,
    item,
    newDirectCost: shockCost,
    passOnAmount: passOnRupees,
    season,
  });

  const launchSim = simulateNewProductLaunch({
    shopContext,
    sellingPrice: newProdPrice,
    bulkDirectCost: newProdBulkCost,
    estimatedDailyUnits: newProdDaily,
    bulkOrderUnits: newProdBulkQty,
    spoilageRate: (Number(newProdSpoilage) || 0) / 100,
    shelfLifeDays: newProdShelfLife,
    smallOrderPremiumPct: (Number(smallPremiumPct) || 8) / 100,
    isNonPerishable,
  });

  const selectedComboItems = comboRows
    .map((r) => ({
      item: catalog.find((c) => c.id === r.itemId) || catalog[0],
      qty: r.qty,
    }))
    .filter((entry) => Boolean(entry.item));

  const comboSim = simulateCombo({
    shopContext,
    selectedItems: selectedComboItems,
    comboPrice,
    overlapRate,
    expectedUpgraders,
    extraBoxCost,
  });

  const swapSim = simulateProductSwap({
    shopContext,
    itemA: item,
    itemB: swapItemB || item,
    requestedSwitchRatePct: switchPct,
  });

  function triggerApply(payload) {
    onApplyDecision(payload);
    setAppliedTag(payload.mode);
    setTimeout(() => setAppliedTag(''), 2500);
  }

  return (
    <div className="space-y-5">
      {/* 6 Simplified Mode Pills */}
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setAppliedTag('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold border transition ${
                active
                  ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                  : 'bg-white text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {m.label}
            </button>
          );
        })}
      </div>

      {/* MODE 1: CHANGE PRICE */}
      {mode === 'price_change' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Card: Test Your Move */}
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-[#E7E2DA] space-y-5">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#EA580C]" />
              <h2 className="text-base font-extrabold text-[#1C1917]">Test Your Move</h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1">Choose Item</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-[#E7E2DA] px-3 py-2 text-sm font-semibold text-[#1C1917] bg-white focus:border-[#EA580C] focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatINR(c.selling_price)})
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[#57534E]">
                Current: <strong className="text-[#1C1917]">{formatINR(item.selling_price)}</strong> · True Cost:{' '}
                <strong className="text-[#1C1917]">{formatINR(priceSim.cEff, 1)}</strong> · Margin:{' '}
                <strong className="text-[#059669]">{formatINR(priceSim.m0, 1)}/unit</strong>
              </p>
            </div>

            <div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#1C1917] mb-2.5">
                New Price:{' '}
                <span className="text-[#059669]">{formatINR(priceSim.newPrice)}</span>{' '}
                <span className="text-sm font-bold text-[#57534E]">
                  ({priceSim.newPrice - priceSim.oldPrice >= 0 ? '+' : ''}
                  {formatINR(priceSim.newPrice - priceSim.oldPrice)} /{' '}
                  {priceSim.pctChange >= 0 ? '+' : ''}
                  {Math.round(priceSim.pctChange * 100)}%)
                </span>
              </div>
              <input
                type="range"
                min={priceMin}
                max={priceMax}
                value={Math.min(priceMax, Math.max(priceMin, Number(newPrice) || item.selling_price))}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                aria-label="New Price Slider"
                style={{ accentColor: '#059669' }}
                className="w-full accent-[#059669]"
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-[#78716C]">
                <span>{formatINR(priceMin)}</span>
                {item.is_mrp_capped && (
                  <span className="inline-flex items-center gap-1 font-bold text-[#C2410C]">
                    <Lock className="h-3 w-3" /> MRP Max {formatINR(priceMax)}
                  </span>
                )}
                <span>{formatINR(priceMax)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">Day Type</label>
              <div className="grid grid-cols-3 gap-1.5">
                {DAY_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDayType(opt.id)}
                    className={`rounded-xl py-2 text-xs font-bold border transition ${
                      dayType === opt.id
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
                    }`}
                  >
                    {opt.id}
                  </button>
                ))}
              </div>
            </div>

            {item.daily_capacity && (
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  Temp Helper Daily Wage (₹)
                </label>
                <input
                  type="number"
                  min="100"
                  step="50"
                  value={helperWage}
                  onChange={(e) => setHelperWage(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E2DA] px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {/* Right Card: Simulation Verdict */}
          <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-[#E7E2DA] space-y-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#EA580C]" />
              <h2 className="text-base font-extrabold text-[#1C1917]">Simulation Verdict</h2>
            </div>

            {/* Top Highlighted Verdict Banner */}
            <div className={`rounded-2xl border p-4 space-y-1.5 ${priceVerdictBannerStyle.box}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className={`text-xs font-extrabold uppercase tracking-wider ${priceVerdictBannerStyle.tag}`}>
                  VERDICT: {priceSim.verdictLabel}
                </span>
                <span className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${priceVerdictBannerStyle.amount}`}>
                  {formatSignedINR(priceSim.netDailyProfitChange)}/day
                  <span className="text-xs font-bold text-[#57534E] ml-1.5">
                    ({formatSignedINR(priceSim.netDailyProfitChange * 7)}/wk)
                  </span>
                </span>
              </div>
              <p className="text-sm font-bold">{priceSim.verdict}</p>
            </div>

            {/* Customer Reaction Interactive Slider */}
            <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1C1917]">Customer Reaction</span>
                <span className="font-bold text-[#C2410C]">{reactionSummaryText}</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.8"
                step="0.05"
                value={customerReactionScale}
                onChange={(e) => setCustomerReactionScale(Number(e.target.value))}
                aria-label="Customer Reaction Slider"
                className="w-full"
              />
              <div className="flex justify-between text-[10px] font-medium text-[#78716C]">
                <span>Loyal buyers</span>
                <span>Normal</span>
                <span>Quick to switch</span>
              </div>
            </div>

            {/* Single Compact Guardrail Note (never repeated) */}
            {(priceSim.mrpLocked ||
              priceSim.isExtremeMove ||
              (priceSim.walkInBasketLoss > 0 && !priceSim.isLooseBrandedCeilingHit) ||
              (priceSim.capacityHit && priceSim.helperCheck)) && (
              <div className="rounded-xl bg-[#FFF7ED] border border-[#E7E2DA] px-3.5 py-2.5 text-xs text-[#57534E] space-y-1">
                {priceSim.mrpLocked && (
                  <div className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#EA580C] shrink-0" />
                    <span>Price capped at printed MRP ({formatINR(priceSim.mrpLimit)}).</span>
                  </div>
                )}
                {priceSim.isExtremeMove && (
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
                    <span>Big jump (&gt;25%)—consider testing in smaller steps.</span>
                  </div>
                )}
                {priceSim.walkInBasketLoss > 0 && !priceSim.isLooseBrandedCeilingHit && (
                  <div>
                    <strong>Walk-In Basket Impact:</strong> Item gain {formatSignedINR(priceSim.itemDailyProfitChange)}/day minus{' '}
                    <strong>{formatINR(priceSim.walkInBasketLoss)}/day</strong> companion loss ={' '}
                    <strong>{formatSignedINR(priceSim.netDailyProfitChange)}/day net</strong>.
                  </div>
                )}
                {priceSim.capacityHit && priceSim.helperCheck && (
                  <div>
                    <strong>Capacity ({priceSim.qCap}/day):</strong> A ₹{priceSim.helperCheck.helperWagePerDay}/day helper breaks even at{' '}
                    <strong>{priceSim.helperCheck.helperBreakEvenPlates} extra units</strong>.
                  </div>
                )}
              </div>
            )}

            {/* Action Row: Apply New Price + Reset */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  triggerApply({
                    mode: 'price_change',
                    item_id: item.id,
                    old_price: priceSim.oldPrice,
                    new_price: priceSim.newPrice,
                    q_counterfactual: priceSim.qBase,
                    predicted_band: {
                      low: Math.round(priceSim.profitBand.low * 14),
                      mid: Math.round(priceSim.profitBand.mid * 14),
                      high: Math.round(priceSim.profitBand.high * 14),
                      q_base: priceSim.qBase,
                    },
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition ${
                  appliedTag === 'price_change'
                    ? 'bg-[#059669]'
                    : 'bg-[#8B3A2B] hover:bg-[#732E21]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {appliedTag === 'price_change' ? 'Applied to Shop!' : 'Apply New Price'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewPrice(item.selling_price);
                  setDayType('Normal Week');
                  setCustomerReactionScale(1.0);
                  setAppliedTag('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-white px-4 py-2.5 text-xs font-bold text-[#57534E] hover:bg-[#FAF9F6]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            {/* 3 Mini Summary Boxes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                <div className="text-[11px] font-semibold text-[#059669]">Break-Even Sales</div>
                <div className="mt-1 text-lg font-extrabold text-[#1C1917]">
                  {formatUnits(priceSim.qBreakEven)} units/day
                </div>
                <div className="text-[11px] text-[#57534E]">
                  Now: {item.baseline_daily_units} units/day
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#E7E2DA] p-3.5">
                <div className="text-[11px] font-semibold text-[#57534E]">Est. Weekly Profit</div>
                <div className={`mt-1 text-lg font-extrabold ${priceSim.netDailyProfitChange >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
                  {formatSignedINR(priceSim.netDailyProfitChange * 7)}/wk
                </div>
                <div className="text-[11px] text-[#78716C]">
                  {formatSignedINR(priceSim.netChangeBand.low * 7)} to {formatSignedINR(priceSim.netChangeBand.high * 7)}
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#E7E2DA] p-3.5">
                <div className="text-[11px] font-semibold text-[#57534E]">Shop Learning</div>
                <div className="mt-1 text-lg font-extrabold text-[#1C1917]">
                  {shopContext.days_active} days
                </div>
                <div className="text-[11px] text-[#C2410C] font-semibold">
                  {priceSim.confidence.badge}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: DISCOUNT / CLEARANCE */}
      {mode === 'discount' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-[#E7E2DA] space-y-4 h-fit">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDiscIntent('grow_regular')}
                className={`rounded-xl p-3 text-left border ${
                  discIntent === 'grow_regular'
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
                }`}
              >
                <div className="text-xs font-bold">Grow Regular Sales</div>
              </button>
              <button
                type="button"
                onClick={() => setDiscIntent('clear_stock')}
                className={`rounded-xl p-3 text-left border ${
                  discIntent === 'clear_stock'
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
                }`}
              >
                <div className="text-xs font-bold">Clear Expiring / Old Stock</div>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Item</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatINR(c.selling_price)})</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Discount</span>
                <span className="text-orange-700 font-bold">{discountPct}% off ({formatINR(discSim.newPrice)})</span>
              </div>
              <input
                type="range"
                min="5"
                max="60"
                value={discountPct}
                onChange={(e) => setDiscountPct(Number(e.target.value))}
                className="w-full"
              />
            </div>

            {discIntent === 'clear_stock' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Old / Expiring Units</label>
                <input
                  type="number"
                  min="1"
                  value={clearUnits}
                  onChange={(e) => setClearUnits(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <VerdictCard
              confidence={discSim.confidence}
              verdict={discSim.verdict}
              takeaway={discSim.takeaway}
              profitBand={discSim.profitBand}
              bandLabel={discIntent === 'clear_stock' ? 'Cash Recovered vs ₹0 Spoilage Loss' : 'Likely Daily Item Profit'}
              bandSuffix={discIntent === 'clear_stock' ? ' cash' : '/day'}
              appliedLabel={appliedTag === 'discount'}
              onApply={() =>
                triggerApply({
                  mode: 'discount',
                  item_id: item.id,
                  old_price: discSim.oldPrice,
                  new_price: discSim.newPrice,
                  q_counterfactual: item.baseline_daily_units,
                  predicted_band: {
                    low: Math.round(discSim.profitBand.low * 14),
                    mid: Math.round(discSim.profitBand.mid * 14),
                    high: Math.round(discSim.profitBand.high * 14),
                    q_base: item.baseline_daily_units,
                  },
                })
              }
            />

            {discIntent === 'grow_regular' && discSim.isPriceWarRisk && discSim.priceWarSplit && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                  <ShieldAlert className="h-4 w-4 text-rose-600" />
                  Crowded Market Split Outcome
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                    <div className="text-xs font-bold text-slate-800">{discSim.priceWarSplit.ignore.label}</div>
                    <div className="mt-1 text-xl font-extrabold text-slate-900">
                      {formatINR(discSim.priceWarSplit.ignore.profitBand.mid)}/d
                    </div>
                    <div className="text-xs text-slate-600">
                      {formatSignedINR(discSim.priceWarSplit.ignore.deltaMid)}/day ({formatUnits(discSim.priceWarSplit.ignore.units)} sold)
                    </div>
                  </div>
                  <div className="rounded-xl bg-white p-3.5 border border-rose-200">
                    <div className="text-xs font-bold text-rose-900">{discSim.priceWarSplit.match.label}</div>
                    <div className="mt-1 text-xl font-extrabold text-rose-700">
                      {formatINR(discSim.priceWarSplit.match.profitBand.mid)}/d
                    </div>
                    <div className="text-xs text-rose-700">
                      {formatSignedINR(discSim.priceWarSplit.match.deltaMid)}/day ({formatUnits(discSim.priceWarSplit.match.units)} sold)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 3: SUPPLIER COST HIKE */}
      {mode === 'cost_shock' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 space-y-4 h-fit">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Item</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Cost {formatINR(c.direct_cost)} → Price {formatINR(c.selling_price)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Supplier Cost (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={shockCost}
                  onChange={(e) => setShockCost(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pass On to Buyer (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={passOnRupees}
                  onChange={(e) => setPassOnRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {['Normal', 'Festival', 'Slow'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeason(s)}
                  className={`rounded-xl py-2 text-xs font-bold border ${
                    season === s
                      ? 'bg-[#EA580C] text-white border-[#EA580C]'
                      : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <VerdictCard
              confidence={shockSim.confidence}
              verdict={shockSim.verdict}
              takeaway={shockSim.takeaway}
              profitBand={shockSim.profitBand}
              appliedLabel={appliedTag === 'cost_shock'}
              onApply={
                shockSim.winner === 'pass_on'
                  ? () =>
                      triggerApply({
                        mode: 'cost_shock',
                        item_id: item.id,
                        old_price: item.selling_price,
                        new_price: shockSim.passOn.price,
                        q_counterfactual: item.baseline_daily_units,
                        predicted_band: {
                          low: Math.round(shockSim.passOn.profitBand.low * 14),
                          mid: Math.round(shockSim.passOn.profitBand.mid * 14),
                          high: Math.round(shockSim.passOn.profitBand.high * 14),
                          q_base: item.baseline_daily_units,
                        },
                      })
                  : null
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={`rounded-2xl p-4 border ${shockSim.winner === 'absorb' ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'}`}>
                <div className="text-xs font-bold text-slate-800">Option A: Absorb Hike (Keep {formatINR(shockSim.absorb.price)})</div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {formatINR(shockSim.absorb.profitBand.mid)}/d
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Margin: {formatINR(shockSim.absorb.unitMargin, 1)}/pc · {formatUnits(shockSim.absorb.units)}/d
                </div>
              </div>

              <div className={`rounded-2xl p-4 border ${shockSim.winner === 'pass_on' ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'}`}>
                <div className="text-xs font-bold text-slate-800">Option B: Pass On (Sell at {formatINR(shockSim.passOn.price)})</div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {formatINR(shockSim.passOn.profitBand.mid)}/d
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Margin: {formatINR(shockSim.passOn.unitMargin, 1)}/pc · {formatUnits(shockSim.passOn.units)}/d
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 4: NEW PRODUCT LAUNCH */}
      {mode === 'new_product' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 space-y-4 h-fit">
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <span className="text-xs font-bold text-slate-800">Non-Perishable / Long Shelf Life</span>
              <input
                type="checkbox"
                checked={isNonPerishable}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsNonPerishable(checked);
                  if (checked && Number(newProdShelfLife) < 90) setNewProdShelfLife(180);
                }}
                className="h-4 w-4 accent-orange-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹)</label>
                <input type="number" min="1" value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bulk Unit Cost (₹)</label>
                <input type="number" min="1" value={newProdBulkCost} onChange={(e) => setNewProdBulkCost(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Est. Daily Sales</label>
                <input type="number" min="0.5" step="0.5" value={newProdDaily} onChange={(e) => setNewProdDaily(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Planned Bulk Qty</label>
                <input type="number" min="1" value={newProdBulkQty} onChange={(e) => setNewProdBulkQty(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shelf Life (Days)</label>
                <input type="number" min="1" value={newProdShelfLife} onChange={(e) => setNewProdShelfLife(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Spoilage %</label>
                <input type="number" min="0" max="50" value={newProdSpoilage} onChange={(e) => setNewProdSpoilage(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Small-Order Extra Cost</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[6, 8, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSmallPremiumPct(pct)}
                    className={`rounded-xl py-1.5 text-xs font-bold border ${
                      smallPremiumPct === pct
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
                    }`}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <VerdictCard
              confidence={launchSim.confidence}
              verdict={launchSim.verdict}
              takeaway={launchSim.takeaway}
              profitBand={launchSim.profitBand}
              bandLabel="Safe Trial Batch Profit Range"
              bandSuffix=" total"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                <div className="text-[11px] font-semibold text-emerald-800">Safe Trial Batch</div>
                <div className="mt-1 text-xl font-extrabold text-emerald-700">{launchSim.qSafe} units</div>
                <div className="text-[11px] text-emerald-700">Cash: {formatINR(launchSim.safeBatch.cashNeeded)}</div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
                <div className="text-[11px] text-slate-500">Planned Bulk Profit</div>
                <div className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatSignedINR(launchSim.bulkOrder.expectedProfit)}
                </div>
                <div className="text-[11px] text-slate-500">Cash locked: {formatINR(launchSim.bulkOrder.cashNeeded)}</div>
              </div>

              <div className="rounded-2xl bg-[#FFF7ED] border border-[#FDBA74] text-[#1C1917] p-3.5">
                <div className="text-[11px] font-semibold text-[#C2410C]">Max Worth-It Unit Cost</div>
                <div className="mt-1 text-xl font-extrabold">{formatINR(launchSim.cLimit, 1)}</div>
                <div className="text-[11px] text-[#57534E]">Small batch: {formatINR(launchSim.cSmall, 1)}</div>
              </div>
            </div>

            {launchSim.triggersCashLockCeiling && launchSim.cashLockComparison && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                  <Wallet className="h-4 w-4 text-amber-700" />
                  60-Day Cash-Lock Alert ({Math.round(launchSim.paybackDays)} days payback)
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-white p-3 border border-amber-200">
                    <div className="text-slate-500">Bulk Monthly Return / ₹1,000</div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {formatINR(launchSim.cashLockComparison.bulkReturnPer1000)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200">
                    <div className="text-emerald-800">60-Day Batch Return / ₹1,000</div>
                    <div className="text-lg font-extrabold text-emerald-700">
                      {formatINR(launchSim.cashLockComparison.batch60ReturnPer1000)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 5: MULTI-ITEM COMBO / BUNDLE */}
      {mode === 'combo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Build Your Combo ({comboRows.length} Items)
              </h3>
              <button
                type="button"
                onClick={handleAddComboRow}
                className="inline-flex items-center gap-1 rounded-xl bg-[#8B3A2B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#732E21]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item to Combo
              </button>
            </div>

            <div className="space-y-2.5">
              {comboRows.map((row, idx) => (
                <div
                  key={row.rowId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400 w-4">#{idx + 1}</span>
                    <select
                      aria-label={`Combo item ${idx + 1}`}
                      value={row.itemId}
                      onChange={(e) => handleUpdateComboRow(row.rowId, { itemId: e.target.value })}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                    >
                      {catalog.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({formatINR(c.selling_price)})
                        </option>
                      ))}
                    </select>
                    {comboRows.length > 2 && (
                      <button
                        type="button"
                        aria-label={`Remove combo item ${idx + 1}`}
                        onClick={() => handleRemoveComboRow(row.rowId)}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between pl-6">
                    <span className="text-[11px] font-medium text-slate-500">Quantity</span>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white overflow-hidden">
                      {[1, 2, 3].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleUpdateComboRow(row.rowId, { qty: q })}
                          className={`px-2.5 py-1 text-[11px] font-bold transition ${
                            row.qty === q
                              ? 'bg-[#EA580C] text-white'
                              : 'text-[#57534E] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          {q}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Combo Price (₹)</span>
                  {comboSim.guardrails.hasMrpCap && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                      <Lock className="h-2.5 w-2.5 text-orange-600" /> Max {formatINR(comboSim.guardrails.mrpCeiling)}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  max={comboSim.guardrails.hasMrpCap ? comboSim.guardrails.mrpCeiling : undefined}
                  value={comboSim.guardrails.mrpLocked ? comboSim.guardrails.mrpCeiling : comboPrice}
                  onChange={(e) => {
                    setComboPriceEdited(true);
                    setComboPrice(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Special Gift Box / Hamper (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={extraBoxCost}
                  onChange={(e) => {
                    setBoxCostEdited(true);
                    setExtraBoxCost(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Live Summary Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] text-[#1C1917] p-3 text-center">
              <div>
                <div className="text-[10px] font-semibold text-[#78716C]">Separate Total</div>
                <div className="text-sm font-extrabold">{formatINR(comboSim.individualTotalPrice)}</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-[#78716C]">Cost + Box</div>
                <div className="text-sm font-extrabold">{formatINR(comboSim.effectiveComboCost, 1)}</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-[#78716C]">Combo Margin</div>
                <div
                  className={`text-sm font-extrabold ${
                    comboSim.comboMargin > 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatINR(comboSim.comboMargin, 1)}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Do customers already buy all these items together?
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.values(OVERLAP_TIERS).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setOverlapRate(tier.rate)}
                    className={`rounded-xl py-2 text-xs font-bold border ${
                      overlapRate === tier.rate
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Weekly Buyers Upgrading to Combo</span>
                <span className="font-bold text-orange-700">{expectedUpgraders} / week</span>
              </div>
              <input
                type="range"
                min="0"
                max="150"
                step="1"
                value={expectedUpgraders}
                onChange={(e) => setExpectedUpgraders(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Multi-Item Guardrail Alerts */}
            {comboSim.guardrails.isBelowCost && (
              <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-center gap-2.5 text-sm text-rose-900">
                <AlertOctagon className="h-5 w-5 text-rose-600 shrink-0" />
                <span>
                  <strong>Below Cost:</strong> You lose {formatINR(comboSim.guardrails.belowCostLoss, 1)} on every combo sold.
                </span>
              </div>
            )}

            {comboSim.guardrails.isNonDiscount && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Combo price ({formatINR(comboSim.comboPrice)}) is not lower than buying these items separately ({formatINR(comboSim.individualTotalPrice)}).
                </span>
              </div>
            )}

            {!comboSim.guardrails.isBelowCost && comboSim.guardrails.isOverDiscounted && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Over-Discounted Bundle:</strong> This bundle earns less profit ({formatINR(comboSim.comboMargin, 1)}) than normal standalone sales ({formatINR(comboSim.mBaseline, 1)}).
                </span>
              </div>
            )}

            {comboSim.guardrails.isMixedShelfLife && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Mixes fast-spoiling and long-life items—assemble combos daily instead of pre-packing bulk boxes.
                </span>
              </div>
            )}

            {comboSim.guardrails.hasCapacityWarning && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950 space-y-1">
                <div className="font-bold">Daily Kitchen / Stock Limit Warning</div>
                {comboSim.guardrails.capacityAlerts.map((alert) => (
                  <div key={alert.itemId}>
                    <strong>{alert.name}</strong> ({alert.qty}x per combo): total daily need reaches{' '}
                    <strong>{Math.round(alert.totalDailyDemand)}</strong> vs {alert.qCap}/day cap (
                    {Math.round(alert.pctOfCap)}%) — fulfilled output capped at {alert.fulfilledOutput}/day.
                  </div>
                ))}
              </div>
            )}

            {comboSim.guardrails.mrpLocked && (
              <div className="rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 flex items-center gap-2 text-xs text-slate-800">
                <Lock className="h-4 w-4 text-orange-600 shrink-0" />
                <span>
                  <strong>Legal MRP Ceiling:</strong> Bundle price is capped at {formatINR(comboSim.guardrails.mrpCeiling)} because one or more items carry a printed MRP.
                </span>
              </div>
            )}

            {comboSim.guardrails.pharmacyCaution && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center gap-2 text-xs text-rose-900">
                <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  <strong>Regulatory Caution:</strong> Promotional discount bundles on medicine strips may violate pharmacy pricing rules.
                </span>
              </div>
            )}

            <VerdictCard
              confidence={comboSim.confidence}
              verdict={comboSim.verdict}
              takeaway={comboSim.takeaway}
              profitBand={comboSim.profitBand}
              bandLabel="Likely Weekly Profit Change from Combo"
              bandSuffix="/week"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                <div className="text-[11px] font-semibold text-emerald-800">Upgraders Gain</div>
                <div className="mt-1 text-lg font-extrabold text-emerald-700">
                  {formatSignedINR(comboSim.upgraderGainWeekly)}/wk
                </div>
              </div>
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5">
                <div className="text-[11px] font-semibold text-rose-800">Free-Rider Cost</div>
                <div className="mt-1 text-lg font-extrabold text-rose-700">
                  -{formatINR(comboSim.freeRiderCostWeekly)}/wk
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
                <div className="text-[11px] text-slate-500">Bottleneck Cap</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900">
                  {Math.round(comboSim.bottleneckWeeklyUnits)}/wk
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
                <div className="text-[11px] text-slate-500">Break-Even Ratio</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900">
                  {Number.isFinite(comboSim.breakEvenRatio) ? `${comboSim.breakEvenRatio.toFixed(1)} : 1` : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 6: SWAP PRODUCT */}
      {mode === 'product_swap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 space-y-4 h-fit">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Original Item (e.g., Branded)</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatINR(c.selling_price)})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alternative Item (e.g., Generic / Loose)</label>
              <select
                value={swapItemB?.id || ''}
                onChange={(e) => setSwapTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatINR(c.selling_price)})</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Buyers Willing to Switch</span>
                <span className="text-orange-700 font-bold">
                  {Math.round(swapSim.effectiveSwitchRate * 100)}% used
                  {swapSim.wasTrustCapped && ` (capped at ${Math.round(swapSim.trustCap * 100)}%)`}
                </span>
              </div>
              <input type="range" min="5" max="80" value={switchPct} onChange={(e) => setSwitchPct(Number(e.target.value))} className="w-full" />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <VerdictCard
              confidence={swapSim.confidence}
              verdict={swapSim.verdict}
              takeaway={swapSim.takeaway}
              profitBand={swapSim.profitBand}
              bandLabel="Keep Both Strategy Daily Profit"
            />

            {swapSim.revenueDropsWhileProfitRises && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-xs text-emerald-950 flex items-center gap-2">
                <Flame className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Higher Profit on Lower Cash Flow:</strong> Daily register sales dip by{' '}
                  {formatINR(Math.abs(swapSim.keepBoth.deltaRevenue))}, while take-home profit rises by{' '}
                  <strong>+{formatINR(swapSim.keepBoth.deltaProfit)}/day</strong>.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                  <span>Keep Both & Recommend</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-emerald-700">
                  {formatINR(swapSim.keepBoth.profit)}/d
                </div>
                <div className="text-xs text-emerald-800 mt-1">
                  Zero walk-aways ({formatSignedINR(swapSim.keepBoth.deltaProfit)}/d)
                </div>
              </div>

              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-rose-900">
                  <span>Stop Stocking Original</span>
                  <Users className="h-4 w-4 text-rose-600" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-rose-700">
                  {formatINR(swapSim.stopOriginal.profit)}/d
                </div>
                <div className="text-xs text-rose-800 mt-1">
                  {swapSim.loyalUnits.toFixed(1)} buyers walk out (-{formatINR(swapSim.stopOriginal.walkAwayProfitLost)}/d)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

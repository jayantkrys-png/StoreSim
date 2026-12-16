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
  getBaselineReactionScale,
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
  { id: 'cost_shock', label: 'Supplier Raised Cost', icon: TrendingUp },
  { id: 'new_product', label: 'Add New Item', icon: PackagePlus },
  { id: 'combo', label: 'Make Combo', icon: Gift },
  { id: 'product_swap', label: 'Swap an Item', icon: ArrowRightLeft },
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
  const [customerReactionScale, setCustomerReactionScale] = useState(() =>
    getBaselineReactionScale(shopContext?.competition),
  );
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
    setCustomerReactionScale(getBaselineReactionScale(shopContext?.competition));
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

  const priceVerdictBannerStyle = priceSim.isZeroChange
    ? {
        box: 'bg-[#FAF0E6] border-[#E6CEBD] text-[#26150E] dark:bg-[#27231F] dark:border-[#3A332D] dark:text-[#F5F0EB]',
        pill: 'bg-[#FDF8F3] border-[#DFC4B0] text-[#5E4539] dark:bg-[#1E1B18] dark:border-[#3A332D] dark:text-[#A89F96]',
        amount: 'text-[#5E4539] dark:text-[#A89F96]',
      }
    : priceSim.verdictStatus === 'bad_call'
      ? {
          box: 'bg-[#FCECE9] border-[#D9483B] text-[#7A1E17] dark:bg-[#2B1416] dark:border-[#EF4444]/50 dark:text-[#F87171]',
          pill: 'bg-[#FDF8F3] border-[#F2BEB8] text-[#B92B20] dark:bg-[#1E1B18] dark:border-[#EF4444]/50 dark:text-[#F87171]',
          amount: 'text-[#B92B20] dark:text-[#F87171]',
        }
      : priceSim.verdictStatus === 'risky'
        ? {
            box: 'bg-[#FDF3DF] border-[#D97706] text-[#6B3B0A] dark:bg-[#2A1F10] dark:border-[#F59E0B]/50 dark:text-[#FBBF24]',
            pill: 'bg-[#FDF8F3] border-[#E7C284] text-[#B45309] dark:bg-[#1E1B18] dark:border-[#F59E0B]/50 dark:text-[#FBBF24]',
            amount: 'text-[#B45309] dark:text-[#FBBF24]',
          }
        : {
            box: 'bg-[#EBF7F0] border-[#2E9E6B] text-[#26150E] dark:bg-[#0D281E] dark:border-[#10B981]/50 dark:text-[#F5F0EB]',
            pill: 'bg-[#FDF8F3] border-[#9AD6B8] text-[#117A4B] dark:bg-[#1E1B18] dark:border-[#10B981]/50 dark:text-[#34D399]',
            amount: 'text-[#117A4B] dark:text-[#34D399]',
          };

  const accuracyLabel =
    priceSim.confidence.badge === 'Trained on Your Shop' ? 'Based on your shop' : 'Still learning';

  const weeklyNetLow = Math.round(priceSim.netChangeBand.low * 7);
  const weeklyNetHigh = Math.round(priceSim.netChangeBand.high * 7);
  const weeklyNetMid = Math.round(priceSim.netDailyProfitChange * 7);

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
      {/* Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] tracking-tight">
          Test a Change
        </h1>
        <p className="text-xs sm:text-sm text-[#5E4539] dark:text-[#A89F96] mt-0.5">
          Check if a new price, discount, or item will earn more before trying it in your shop.
        </p>
      </div>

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
                  ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316] shadow-xs'
                  : 'bg-[#FDF8F3] dark:bg-[#1E1B18] text-[#5E4539] dark:text-[#A89F96] border-[#E6CEBD] dark:border-[#322C27] hover:bg-[#FAF0E6] dark:hover:bg-[#27231F]'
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
          {/* Left Card: Try a New Price */}
          <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-5">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#D9531E] dark:text-[#F97316]" />
              <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                Try a New Price
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Choose Item
              </label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] px-3 py-2 text-sm font-semibold text-[#26150E] dark:text-[#F5F0EB] bg-[#FAF0E6] dark:bg-[#27231F] focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatINR(c.selling_price)})
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[#5E4539] dark:text-[#A89F96]">
                Current: <strong className="text-[#26150E] dark:text-[#F5F0EB]">{formatINR(item.selling_price)}</strong> · Real Cost:{' '}
                <strong className="text-[#26150E] dark:text-[#F5F0EB]">{formatINR(priceSim.cEff, 1)}</strong> · Profit:{' '}
                <strong className="text-[#117A4B] dark:text-[#34D399]">{formatINR(priceSim.m0, 1)}/piece</strong>
              </p>
            </div>

            <div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] mb-2.5">
                New Price:{' '}
                <span className="text-[#117A4B] dark:text-[#34D399]">{formatINR(priceSim.newPrice)}</span>{' '}
                <span className="text-sm font-bold text-[#5E4539] dark:text-[#A89F96]">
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
              <div className="mt-1.5 flex justify-between text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                <span>{formatINR(priceMin)}</span>
                {item.is_mrp_capped && (
                  <span className="inline-flex items-center gap-1 font-bold text-[#9A3B1B] dark:text-[#F97316]">
                    <Lock className="h-3 w-3" /> MRP Limit {formatINR(priceMax)}
                  </span>
                )}
                <span>{formatINR(priceMax)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1.5">
                Day Type
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {DAY_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDayType(opt.id)}
                    className={`rounded-xl py-2 text-xs font-bold border transition ${
                      dayType === opt.id
                        ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                        : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#F5E7DB] dark:hover:bg-[#322C27]'
                    }`}
                  >
                    {opt.id}
                  </button>
                ))}
              </div>
            </div>

            {item.daily_capacity && (
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Extra Helper Daily Pay (₹)
                </label>
                <input
                  type="number"
                  min="100"
                  step="50"
                  value={helperWage}
                  onChange={(e) => setHelperWage(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Right Card: Will This Help You? */}
          <div className="lg:col-span-7 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#D9531E] dark:text-[#F97316]" />
              <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                Will This Help You?
              </h2>
            </div>

            {/* Top Highlighted Verdict Banner */}
            <div className={`rounded-2xl border p-4 space-y-2 ${priceVerdictBannerStyle.box}`}>
              <div>
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${priceVerdictBannerStyle.pill}`}
                >
                  {priceSim.isZeroChange ? 'MOVE THE SLIDER TO TEST' : priceSim.verdictLabel}
                </span>
              </div>

              {priceSim.isZeroChange ? (
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#5E4539] dark:text-[#A89F96]">
                    ₹0 / week
                  </div>
                  <div className="text-xs font-medium text-[#856A5C] dark:text-[#A89F96] mt-0.5">
                    Range: ₹0 to ₹0 • Slide left or right to see how your profit changes.
                  </div>
                </div>
              ) : (
                <div>
                  <div className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${priceVerdictBannerStyle.amount}`}>
                    {formatSignedINR(weeklyNetLow)} to {formatSignedINR(weeklyNetHigh)}{' '}
                    <span className="text-sm font-bold text-[#5E4539] dark:text-[#A89F96]">/ week</span>
                  </div>
                  <div className="text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mt-0.5">
                    {weeklyNetMid >= 0 ? 'Extra cash in your pocket' : 'Expected change in cash you keep'}
                  </div>
                  <p className="text-sm font-bold mt-2">{priceSim.verdict}</p>
                </div>
              )}
            </div>

            {/* Customer Reaction Interactive Slider (Label Preserved) */}
            <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#26150E] dark:text-[#F5F0EB]">Customer Reaction</span>
                <span className="font-bold text-[#5E4539] dark:text-[#A89F96]">{reactionSummaryText}</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.8"
                step="0.05"
                value={customerReactionScale}
                onChange={(e) => setCustomerReactionScale(Number(e.target.value))}
                aria-label="Customer Reaction Slider"
                style={{ accentColor: '#8A361F' }}
                className="w-full accent-[#8A361F]"
              />
              <div className="flex justify-between text-[10px] font-medium text-[#856A5C] dark:text-[#A89F96]">
                <span>Buyers stay</span>
                <span>Normal</span>
                <span>Buyers switch easily</span>
              </div>
            </div>

            {/* Single Compact Guardrail Note (never repeated) */}
            {(priceSim.mrpLocked ||
              priceSim.isExtremeMove ||
              priceSim.highCompLocalNote ||
              (priceSim.walkInBasketLoss > 0 && !priceSim.isLooseBrandedCeilingHit) ||
              (priceSim.capacityHit && priceSim.helperCheck)) && (
              <div className="rounded-xl bg-[#FDF3DF] dark:bg-[#2A1F10] border border-[#E7C284] dark:border-[#F59E0B]/40 px-3.5 py-2.5 text-xs text-[#6B3B0A] dark:text-[#FBBF24] space-y-1">
                {priceSim.highCompLocalNote && (
                  <div className="font-semibold text-[#9A3B1B] dark:text-[#F97316]">
                    {priceSim.highCompLocalNote}
                  </div>
                )}
                {priceSim.mrpLocked && (
                  <div className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316] shrink-0" />
                    <span>Price capped at printed MRP ({formatINR(priceSim.mrpLimit)}).</span>
                  </div>
                )}
                {priceSim.isExtremeMove && (
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                    <span>Big jump (&gt;25%)—try a smaller change first.</span>
                  </div>
                )}
                {priceSim.walkInBasketLoss > 0 && !priceSim.isLooseBrandedCeilingHit && (
                  <div>
                    <strong>Loss on Other Items:</strong> Fewer buyers coming in also cuts ~
                    <strong>{formatINR(priceSim.walkInBasketLoss)}/day</strong> from other items they buy.
                  </div>
                )}
                {priceSim.capacityHit && priceSim.helperCheck && (
                  <div>
                    <strong>Daily limit ({priceSim.qCap}/day):</strong> A ₹{priceSim.helperCheck.helperWagePerDay}/day helper pays off after{' '}
                    <strong>{priceSim.helperCheck.helperBreakEvenPlates} extra units</strong>.
                  </div>
                )}
              </div>
            )}

            {/* Action Row: Use New Price + Reset */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={priceSim.isZeroChange}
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
                  priceSim.isZeroChange
                    ? 'bg-[#963B23]/40 dark:bg-[#A84432]/40 cursor-not-allowed'
                    : appliedTag === 'price_change'
                      ? 'bg-[#117A4B]'
                      : 'bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {appliedTag === 'price_change' ? 'Applied to Shop!' : 'Use New Price'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewPrice(item.selling_price);
                  setDayType('Normal Week');
                  setCustomerReactionScale(getBaselineReactionScale(shopContext?.competition));
                  setAppliedTag('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] px-4 py-2.5 text-xs font-bold text-[#8A361F] dark:text-[#A89F96] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            {/* 3 Mini Summary Boxes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="rounded-xl bg-[#EBF7F0] border border-[#9AD6B8] dark:bg-[#0D281E] dark:border-[#10B981]/50 p-3.5">
                <div className="text-[11px] font-semibold text-[#117A4B] dark:text-[#34D399]">
                  Min. Sales Needed
                </div>
                <div className="mt-1 text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                  Sell {formatUnits(priceSim.qBreakEven)}/day to earn the same
                </div>
                <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96] mt-0.5">
                  Now: {item.baseline_daily_units}/day
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-3.5">
                <div className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]">
                  Extra Cash / Week
                </div>
                <div
                  className={`mt-1 text-lg font-extrabold ${
                    priceSim.isZeroChange
                      ? 'text-[#5E4539] dark:text-[#A89F96]'
                      : weeklyNetMid >= 0
                        ? 'text-[#117A4B] dark:text-[#34D399]'
                        : 'text-[#B92B20] dark:text-[#F87171]'
                  }`}
                >
                  {priceSim.isZeroChange ? '₹0/wk' : `${formatSignedINR(weeklyNetMid)}/wk`}
                </div>
                <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                  {priceSim.isZeroChange
                    ? 'Range: ₹0 to ₹0'
                    : `${formatSignedINR(weeklyNetLow)} to ${formatSignedINR(weeklyNetHigh)}`}
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-3.5">
                <div className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]">
                  Accuracy
                </div>
                <div className="mt-1 text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                  {accuracyLabel}
                </div>
                <div className="text-[11px] text-[#9A3B1B] dark:text-[#F97316] font-semibold mt-0.5">
                  {shopContext.days_active} days saved
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: DISCOUNT / CLEARANCE */}
      {mode === 'discount' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-4 h-fit">
            <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Try a Discount</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDiscIntent('grow_regular')}
                className={`rounded-xl p-3 text-left border ${
                  discIntent === 'grow_regular'
                    ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                    : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#F5E7DB] dark:hover:bg-[#322C27]'
                }`}
              >
                <div className="text-xs font-bold">Sell More Every Day</div>
              </button>
              <button
                type="button"
                onClick={() => setDiscIntent('clear_stock')}
                className={`rounded-xl p-3 text-left border ${
                  discIntent === 'clear_stock'
                    ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                    : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#F5E7DB] dark:hover:bg-[#322C27]'
                }`}
              >
                <div className="text-xs font-bold">Clear Old / Expiring Stock</div>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Item</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] px-3 py-2 text-sm bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatINR(c.selling_price)})</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                <span>Discount</span>
                <span className="text-[#9A3B1B] dark:text-[#F97316] font-bold">{discountPct}% off ({formatINR(discSim.newPrice)})</span>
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
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Old / Expiring Units</label>
                <input
                  type="number"
                  min="1"
                  value={clearUnits}
                  onChange={(e) => setClearUnits(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none"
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
              bandLabel={discIntent === 'clear_stock' ? 'Cash You Save vs ₹0 Spoiled Loss' : 'Extra cash per day'}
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
              <div className="rounded-2xl border border-[#F2BEB8] bg-[#FCECE9] dark:border-[#EF4444]/50 dark:bg-[#2B1416] p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#7A1E17] dark:text-[#F87171]">
                  <ShieldAlert className="h-4 w-4 text-[#B92B20] dark:text-[#F87171]" />
                  What If Nearby Shops Copy Your Discount?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-3.5 border border-[#E6CEBD] dark:border-[#322C27]">
                    <div className="text-xs font-bold text-[#26150E] dark:text-[#F5F0EB]">{discSim.priceWarSplit.ignore.label}</div>
                    <div className="mt-1 text-xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                      {formatINR(discSim.priceWarSplit.ignore.profitBand.mid)}/d
                    </div>
                    <div className="text-xs text-[#5E4539] dark:text-[#A89F96]">
                      {formatSignedINR(discSim.priceWarSplit.ignore.deltaMid)}/day ({formatUnits(discSim.priceWarSplit.ignore.units)} sold)
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-3.5 border border-[#F2BEB8] dark:border-[#EF4444]/50">
                    <div className="text-xs font-bold text-[#7A1E17] dark:text-[#F87171]">{discSim.priceWarSplit.match.label}</div>
                    <div className="mt-1 text-xl font-extrabold text-[#B92B20] dark:text-[#F87171]">
                      {formatINR(discSim.priceWarSplit.match.profitBand.mid)}/d
                    </div>
                    <div className="text-xs text-[#B92B20] dark:text-[#F87171]">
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
          <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-4 h-fit">
            <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">When Supplier Raises Cost</h2>
            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Item</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] px-3 py-2 text-sm bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] focus:border-[#D9531E] focus:outline-none"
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
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">New Supplier Cost (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={shockCost}
                  onChange={(e) => setShockCost(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Add to Buyer Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={passOnRupees}
                  onChange={(e) => setPassOnRupees(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none"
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
                      ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                      : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#F5E7DB] dark:hover:bg-[#322C27]'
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
              <div className={`rounded-2xl p-4 border ${shockSim.winner === 'absorb' ? 'bg-[#EBF7F0] border-[#2E9E6B] dark:bg-[#0D281E] dark:border-[#10B981]/50' : 'bg-[#FDF8F3] border-[#E6CEBD] dark:bg-[#1E1B18] dark:border-[#322C27]'}`}>
                <div className="text-xs font-bold text-[#26150E] dark:text-[#F5F0EB]">Option A: Keep Price Same ({formatINR(shockSim.absorb.price)})</div>
                <div className="mt-1 text-2xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                  {formatINR(shockSim.absorb.profitBand.mid)}/d
                </div>
                <div className="text-xs text-[#5E4539] dark:text-[#A89F96] mt-1">
                  Profit: {formatINR(shockSim.absorb.unitMargin, 1)}/pc · {formatUnits(shockSim.absorb.units)}/d
                </div>
              </div>

              <div className={`rounded-2xl p-4 border ${shockSim.winner === 'pass_on' ? 'bg-[#EBF7F0] border-[#2E9E6B] dark:bg-[#0D281E] dark:border-[#10B981]/50' : 'bg-[#FDF8F3] border-[#E6CEBD] dark:bg-[#1E1B18] dark:border-[#322C27]'}`}>
                <div className="text-xs font-bold text-[#26150E] dark:text-[#F5F0EB]">Option B: Raise Price ({formatINR(shockSim.passOn.price)})</div>
                <div className="mt-1 text-2xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                  {formatINR(shockSim.passOn.profitBand.mid)}/d
                </div>
                <div className="text-xs text-[#5E4539] dark:text-[#A89F96] mt-1">
                  Profit: {formatINR(shockSim.passOn.unitMargin, 1)}/pc · {formatUnits(shockSim.passOn.units)}/d
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 4: NEW PRODUCT LAUNCH */}
      {mode === 'new_product' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-4 h-fit">
            <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Add New Item</h2>
            <label className="flex items-center justify-between rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] p-3 cursor-pointer">
              <span className="text-xs font-bold text-[#26150E] dark:text-[#F5F0EB]">Does not expire / Long shelf life</span>
              <input
                type="checkbox"
                checked={isNonPerishable}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsNonPerishable(checked);
                  if (checked && Number(newProdShelfLife) < 90) setNewProdShelfLife(180);
                }}
                className="h-4 w-4 accent-[#D9531E] dark:accent-[#F97316]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Selling Price (₹)</label>
                <input type="number" min="1" value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Bulk Buying Cost (₹)</label>
                <input type="number" min="1" value={newProdBulkCost} onChange={(e) => setNewProdBulkCost(e.target.value)} className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Expected Daily Sales</label>
                <input type="number" min="0.5" step="0.5" value={newProdDaily} onChange={(e) => setNewProdDaily(e.target.value)} className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Bulk Order Qty</label>
                <input type="number" min="1" value={newProdBulkQty} onChange={(e) => setNewProdBulkQty(e.target.value)} className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Shelf Life (Days)</label>
                <input type="number" min="1" value={newProdShelfLife} onChange={(e) => setNewProdShelfLife(e.target.value)} className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Expected Waste %</label>
                <input type="number" min="0" max="50" value={newProdSpoilage} onChange={(e) => setNewProdSpoilage(e.target.value)} className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1.5">Small-Order Extra Cost</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[6, 8, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSmallPremiumPct(pct)}
                    className={`rounded-xl py-1.5 text-xs font-bold border ${
                      smallPremiumPct === pct
                        ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                        : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#F5E7DB] dark:hover:bg-[#322C27]'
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
              bandLabel="Safe Trial Order Profit Range"
              bandSuffix=" total"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#EBF7F0] border border-[#9AD6B8] dark:bg-[#0D281E] dark:border-[#10B981]/50 p-3.5">
                <div className="text-[11px] font-semibold text-[#117A4B] dark:text-[#34D399]">Safe Trial Order</div>
                <div className="mt-1 text-xl font-extrabold text-[#117A4B] dark:text-[#34D399]">{launchSim.qSafe} units</div>
                <div className="text-[11px] text-[#117A4B] dark:text-[#34D399]">
                  Cash: {formatINR(launchSim.safeBatch.cashNeeded)} · {launchSim.crowdBatchMultiplier}x
                </div>
              </div>

              <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
                <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96]">Planned Bulk Profit</div>
                <div className="mt-1 text-xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                  {formatSignedINR(launchSim.bulkOrder.expectedProfit)}
                </div>
                <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">Cash tied up: {formatINR(launchSim.bulkOrder.cashNeeded)}</div>
              </div>

              <div className="rounded-2xl bg-[#FDF3DF] dark:bg-[#2A1F10] border border-[#E7C284] dark:border-[#F59E0B]/50 text-[#26150E] dark:text-[#F5F0EB] p-3.5">
                <div className="text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24]">Max Worth-It Cost</div>
                <div className="mt-1 text-xl font-extrabold">{formatINR(launchSim.cLimit, 1)}</div>
                <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96]">Small order: {formatINR(launchSim.cSmall, 1)}</div>
              </div>
            </div>

            {launchSim.triggersCashLockCeiling && launchSim.cashLockComparison && (
              <div className="rounded-2xl border border-[#D97706] bg-[#FDF3DF] dark:border-[#F59E0B]/50 dark:bg-[#2A1F10] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#6B3B0A] dark:text-[#FBBF24]">
                  <Wallet className="h-4 w-4 text-[#B45309] dark:text-[#FBBF24]" />
                  60-Day Cash-Stuck Alert ({Math.round(launchSim.paybackDays)} days to recover cash)
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-3 border border-[#E7C284] dark:border-[#322C27]">
                    <div className="text-[#5E4539] dark:text-[#A89F96]">Bulk Monthly Return / ₹1,000</div>
                    <div className="text-lg font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                      {formatINR(launchSim.cashLockComparison.bulkReturnPer1000)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#EBF7F0] dark:bg-[#0D281E] p-3 border border-[#9AD6B8] dark:border-[#10B981]/50">
                    <div className="text-[#117A4B] dark:text-[#34D399]">60-Day Batch Return / ₹1,000</div>
                    <div className="text-lg font-extrabold text-[#117A4B] dark:text-[#34D399]">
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
          <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                Try a Combo ({comboRows.length} Items)
              </h2>
              <button
                type="button"
                onClick={handleAddComboRow}
                className="inline-flex items-center gap-1 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2.5">
              {comboRows.map((row, idx) => (
                <div
                  key={row.rowId}
                  className="rounded-xl border border-[#E6CEBD] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-[#856A5C] dark:text-[#A89F96] w-4">#{idx + 1}</span>
                    <select
                      aria-label={`Combo item ${idx + 1}`}
                      value={row.itemId}
                      onChange={(e) => handleUpdateComboRow(row.rowId, { itemId: e.target.value })}
                      className="flex-1 rounded-lg border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#1E1B18] px-2.5 py-1.5 text-xs font-semibold text-[#26150E] dark:text-[#F5F0EB]"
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
                        className="rounded-lg p-1.5 text-[#B92B20] hover:bg-[#FCECE9] dark:hover:bg-[#2B1416]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between pl-6">
                    <span className="text-[11px] font-medium text-[#5E4539] dark:text-[#A89F96]">Quantity</span>
                    <div className="inline-flex rounded-lg border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#1E1B18] overflow-hidden">
                      {[1, 2, 3].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleUpdateComboRow(row.rowId, { qty: q })}
                          className={`px-2.5 py-1 text-[11px] font-bold transition ${
                            row.qty === q
                              ? 'bg-[#D9531E] dark:bg-[#F97316] text-white'
                              : 'text-[#5E4539] dark:text-[#A89F96] hover:bg-[#FAF0E6] dark:hover:bg-[#322C27]'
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
                <div className="flex justify-between text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  <span>Combo Price (₹)</span>
                  {comboSim.guardrails.hasMrpCap && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-[#856A5C] dark:text-[#A89F96]">
                      <Lock className="h-2.5 w-2.5 text-[#D9531E]" /> Max {formatINR(comboSim.guardrails.mrpCeiling)}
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
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm font-bold focus:border-[#D9531E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Gift Box / Tray Cost (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={extraBoxCost}
                  onChange={(e) => {
                    setBoxCostEdited(true);
                    setExtraBoxCost(e.target.value);
                  }}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] focus:outline-none"
                />
              </div>
            </div>

            {/* Live Summary Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF0E6] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] text-[#26150E] dark:text-[#F5F0EB] p-3 text-center">
              <div>
                <div className="text-[10px] font-semibold text-[#856A5C] dark:text-[#A89F96]">Separate Total</div>
                <div className="text-sm font-extrabold">{formatINR(comboSim.individualTotalPrice)}</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-[#856A5C] dark:text-[#A89F96]">Cost + Box</div>
                <div className="text-sm font-extrabold">{formatINR(comboSim.effectiveComboCost, 1)}</div>
              </div>
              <div>
                <div className="text-[10px] font-semibold text-[#856A5C] dark:text-[#A89F96]">Combo Profit</div>
                <div
                  className={`text-sm font-extrabold ${
                    comboSim.comboMargin > 0 ? 'text-[#117A4B] dark:text-[#34D399]' : 'text-[#B92B20] dark:text-[#F87171]'
                  }`}
                >
                  {formatINR(comboSim.comboMargin, 1)}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1.5">
                Do buyers already buy all these together?
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.values(OVERLAP_TIERS).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setOverlapRate(tier.rate)}
                    className={`rounded-xl py-2 text-xs font-bold border ${
                      overlapRate === tier.rate
                        ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                        : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#F5E7DB] dark:hover:bg-[#322C27]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                <span>Weekly Buyers Upgrading to Combo</span>
                <span className="font-bold text-[#9A3B1B] dark:text-[#F97316]">{expectedUpgraders} / week</span>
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
            {comboSim.guardrails.isBelowCost && (
              <div className="rounded-2xl border border-[#D9483B] bg-[#FCECE9] dark:border-[#EF4444]/50 dark:bg-[#2B1416] px-4 py-3 flex items-center gap-2.5 text-sm text-[#7A1E17] dark:text-[#F87171]">
                <AlertOctagon className="h-5 w-5 text-[#B92B20] dark:text-[#F87171] shrink-0" />
                <span>
                  <strong>Below Cost:</strong> You lose {formatINR(comboSim.guardrails.belowCostLoss, 1)} on every combo sold.
                </span>
              </div>
            )}

            {comboSim.guardrails.isNonDiscount && (
              <div className="rounded-2xl border border-[#E7C284] bg-[#FDF3DF] dark:border-[#F59E0B]/50 dark:bg-[#2A1F10] px-4 py-3 flex items-center gap-2.5 text-xs text-[#6B3B0A] dark:text-[#FBBF24]">
                <AlertTriangle className="h-4 w-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                <span>
                  Combo price ({formatINR(comboSim.comboPrice)}) is not lower than buying these items separately ({formatINR(comboSim.individualTotalPrice)}).
                </span>
              </div>
            )}

            {!comboSim.guardrails.isBelowCost && comboSim.guardrails.isOverDiscounted && (
              <div className="rounded-2xl border border-[#E7C284] bg-[#FDF3DF] dark:border-[#F59E0B]/50 dark:bg-[#2A1F10] px-4 py-3 flex items-center gap-2.5 text-xs text-[#6B3B0A] dark:text-[#FBBF24]">
                <AlertTriangle className="h-4 w-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                <span>
                  <strong>Too Much Discount:</strong> This combo earns less ({formatINR(comboSim.comboMargin, 1)}) than selling items normally ({formatINR(comboSim.mBaseline, 1)}).
                </span>
              </div>
            )}

            {comboSim.guardrails.isMixedShelfLife && (
              <div className="rounded-2xl border border-[#E7C284] bg-[#FDF3DF] dark:border-[#F59E0B]/50 dark:bg-[#2A1F10] px-4 py-3 flex items-center gap-2.5 text-xs text-[#6B3B0A] dark:text-[#FBBF24]">
                <AlertTriangle className="h-4 w-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                <span>
                  Mixes fresh and long-life items—pack combos daily instead of pre-packing boxes ahead.
                </span>
              </div>
            )}

            {comboSim.guardrails.hasCapacityWarning && (
              <div className="rounded-2xl border border-[#C98E6B] bg-[#FAF0E6] dark:border-sky-500/40 dark:bg-[#16222B] px-4 py-3 text-xs text-[#26150E] dark:text-sky-200 space-y-1">
                <div className="font-bold">Daily Kitchen / Stock Limit Warning</div>
                {comboSim.guardrails.capacityAlerts.map((alert) => (
                  <div key={alert.itemId}>
                    <strong>{alert.name}</strong> ({alert.qty}x per combo): daily need hits{' '}
                    <strong>{Math.round(alert.totalDailyDemand)}</strong> vs {alert.qCap}/day limit (
                    {Math.round(alert.pctOfCap)}%) — fulfilled output capped at {alert.fulfilledOutput}/day.
                  </div>
                ))}
              </div>
            )}

            {comboSim.guardrails.mrpLocked && (
              <div className="rounded-2xl border border-[#E6CEBD] bg-[#FAF0E6] dark:border-[#3A332D] dark:bg-[#27231F] px-4 py-3 flex items-center gap-2 text-xs text-[#26150E] dark:text-[#F5F0EB]">
                <Lock className="h-4 w-4 text-[#D9531E] dark:text-[#F97316] shrink-0" />
                <span>
                  <strong>MRP Limit:</strong> Combo price capped at {formatINR(comboSim.guardrails.mrpCeiling)} because an item has printed MRP.
                </span>
              </div>
            )}

            {comboSim.guardrails.pharmacyCaution && (
              <div className="rounded-2xl border border-[#F2BEB8] bg-[#FCECE9] dark:border-[#EF4444]/50 dark:bg-[#2B1416] px-4 py-3 flex items-center gap-2 text-xs text-[#7A1E17] dark:text-[#F87171]">
                <ShieldAlert className="h-4 w-4 text-[#B92B20] dark:text-[#F87171] shrink-0" />
                <span>
                  <strong>Medicine Rule Notice:</strong> Discount bundles on medicine strips may break pharmacy pricing rules.
                </span>
              </div>
            )}

            <VerdictCard
              confidence={comboSim.confidence}
              verdict={comboSim.verdict}
              takeaway={comboSim.takeaway}
              profitBand={comboSim.profitBand}
              bandLabel="Extra Cash / Week from Combo"
              bandSuffix="/week"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#EBF7F0] border border-[#9AD6B8] dark:bg-[#0D281E] dark:border-[#10B981]/50 p-3.5">
                <div className="text-[11px] font-semibold text-[#117A4B] dark:text-[#34D399]">Gain from Upgraders</div>
                <div className="mt-1 text-lg font-extrabold text-[#117A4B] dark:text-[#34D399]">
                  {formatSignedINR(comboSim.upgraderGainWeekly)}/wk
                </div>
              </div>
              <div className="rounded-2xl bg-[#FCECE9] border border-[#F2BEB8] dark:bg-[#2B1416] dark:border-[#EF4444]/50 p-3.5">
                <div className="text-[11px] font-semibold text-[#B92B20] dark:text-[#F87171]">Discount Given Away</div>
                <div className="mt-1 text-lg font-extrabold text-[#B92B20] dark:text-[#F87171]">
                  -{formatINR(comboSim.freeRiderCostWeekly)}/wk
                </div>
              </div>
              <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
                <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96]">Slowest Item Limit</div>
                <div className="mt-1 text-lg font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                  {Math.round(comboSim.bottleneckWeeklyUnits)}/wk
                </div>
              </div>
              <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
                <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96]">Min. Upgraders Needed</div>
                <div className="mt-1 text-lg font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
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
          <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] dark:shadow-none space-y-4 h-fit">
            <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Swap an Item</h2>
            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Original Item (e.g., Branded)</label>
              <select
                value={item.id}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] px-3 py-2 text-sm bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] focus:border-[#D9531E] focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatINR(c.selling_price)})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">Alternative Item (e.g., Generic / Loose)</label>
              <select
                value={swapItemB?.id || ''}
                onChange={(e) => setSwapTargetId(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] px-3 py-2 text-sm bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] focus:border-[#D9531E] focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatINR(c.selling_price)})</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                <span>Buyers Willing to Switch</span>
                <span className="text-[#9A3B1B] dark:text-[#F97316] font-bold">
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
              <div className="rounded-2xl bg-[#EBF7F0] border border-[#2E9E6B] dark:bg-[#0D281E] dark:border-[#10B981]/50 px-4 py-3 text-xs text-[#117A4B] dark:text-[#34D399] flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#117A4B] dark:text-[#34D399] shrink-0" />
                <span>
                  <strong>More Profit on Lower Counter Total:</strong> Daily sales dip by{' '}
                  {formatINR(Math.abs(swapSim.keepBoth.deltaRevenue))}, while cash you keep rises by{' '}
                  <strong>+{formatINR(swapSim.keepBoth.deltaProfit)}/day</strong>.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#EBF7F0] border border-[#9AD6B8] dark:bg-[#0D281E] dark:border-[#10B981]/50 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#117A4B] dark:text-[#34D399]">
                  <span>Keep Both &amp; Suggest</span>
                  <CheckCircle2 className="h-4 w-4 text-[#117A4B] dark:text-[#34D399]" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-[#117A4B] dark:text-[#34D399]">
                  {formatINR(swapSim.keepBoth.profit)}/d
                </div>
                <div className="text-xs text-[#117A4B] dark:text-[#34D399] mt-1">
                  No buyer walks away ({formatSignedINR(swapSim.keepBoth.deltaProfit)}/d)
                </div>
              </div>

              <div className="rounded-2xl bg-[#FCECE9] border border-[#F2BEB8] dark:bg-[#2B1416] dark:border-[#EF4444]/50 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#B92B20] dark:text-[#F87171]">
                  <span>Stop Stocking Original</span>
                  <Users className="h-4 w-4 text-[#B92B20] dark:text-[#F87171]" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-[#B92B20] dark:text-[#F87171]">
                  {formatINR(swapSim.stopOriginal.profit)}/d
                </div>
                <div className="text-xs text-[#B92B20] dark:text-[#F87171] mt-1">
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

import { useState } from 'react';
import {
  ArrowRight,
  Hammer,
  Pill,
  Plus,
  Shirt,
  ShoppingBasket,
  Sparkles,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { DEMO_SHOPS, INDUSTRY_PROFILES } from '../../data/industryProfiles.js';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';
import { formatCompetitionLabel } from '../../utils/theme.js';

const SHOP_CARDS = [
  { key: 'kirana', icon: ShoppingBasket, tagline: 'Daily staples & dairy' },
  { key: 'sweet_shop', icon: UtensilsCrossed, tagline: 'Fresh sweets & gift boxes' },
  { key: 'apparel', icon: Shirt, tagline: 'Seasonal clothes & discounts' },
  { key: 'hardware', icon: Hammer, tagline: 'Pipes, taps & slow stock' },
  { key: 'pharmacy', icon: Pill, tagline: 'MRP caps & expiry batches' },
];

export function LandingPage({ onAddMyShop, onOpenDemoShop, onExploreDemos }) {
  const [previewTab, setPreviewTab] = useState('raise'); // 'raise' | 'discount' | 'stock'
  const [raisePrice, setRaisePrice] = useState(850);
  const [discountPct, setDiscountPct] = useState(15);
  const [bulkQty, setBulkQty] = useState(320);

  // Live Preview Math: Raise Price (Sweet Shop · Kaju Katli ₹800/kg, cost ₹550, 30 kg/week)
  const kajuP0 = 800;
  const kajuCost = 550;
  const kajuQ0 = 30;
  const kajuM0 = kajuP0 - kajuCost; // 250
  const kajuMNew = raisePrice - kajuCost;
  const kajuBreakEven = kajuMNew > 0 ? Math.round((kajuQ0 * kajuM0) / kajuMNew) : Infinity;
  const kajuE = raisePrice >= kajuP0 ? -1.12 : -0.82;
  const kajuQMid = kajuQ0 * Math.pow(raisePrice / kajuP0, kajuE);
  const kajuQLow = kajuQ0 * Math.pow(raisePrice / kajuP0, kajuE * 1.2);
  const kajuQHigh = kajuQ0 * Math.pow(raisePrice / kajuP0, kajuE * 0.8);
  const raiseDeltaMid = kajuQMid * kajuMNew - kajuQ0 * kajuM0;
  const raiseDeltaA = kajuQLow * kajuMNew - kajuQ0 * kajuM0;
  const raiseDeltaB = kajuQHigh * kajuMNew - kajuQ0 * kajuM0;
  const raiseLow = Math.round(Math.min(raiseDeltaA, raiseDeltaB));
  const raiseHigh = Math.round(Math.max(raiseDeltaA, raiseDeltaB));

  // Live Preview Math: Give Discount (Vastra Garments · Casual Shirt ₹999, cost ₹583, 98/week)
  const shirtP0 = 999;
  const shirtCost = 583;
  const shirtQ0 = 98;
  const shirtM0 = shirtP0 - shirtCost;
  const shirtPNew = Math.round(shirtP0 * (1 - discountPct / 100));
  const shirtMNew = shirtPNew - shirtCost;
  const shirtBreakEven = shirtMNew > 0 ? Math.ceil((shirtQ0 * shirtM0) / shirtMNew) : Infinity;
  const shirtQMid = shirtQ0 * Math.pow(shirtPNew / shirtP0, -1.2);
  const shirtQMatch = shirtQ0 * Math.pow(shirtPNew / shirtP0, -0.4);
  const discDeltaIgnore = Math.round(shirtQMid * shirtMNew - shirtQ0 * shirtM0);
  const discDeltaMatch = Math.round(shirtQMatch * shirtMNew - shirtQ0 * shirtM0);

  // Live Preview Math: Buy New Stock (Gupta Hardware · Brass Faucet ₹720 cost, sells ₹1180, 3/day)
  const cashLocked = bulkQty * 720;
  const paybackDays = Math.round(cashLocked / (3 * 1180));
  const safe60Qty = 180;
  const bulkReturn1000 = Math.round(((Math.min(90, bulkQty) * 460) / cashLocked) * 1000);
  const safeReturn1000 = Math.round(((90 * (1180 - 778)) / (safe60Qty * 778)) * 1000);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pt-8 pb-16 lg:pt-10 lg:pb-24">
        {/* Left Hero */}
        <div className="lg:col-span-6 space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] dark:border-[#322C27] bg-white dark:bg-[#1E1B18] px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-[#8B3A2B] dark:text-[#F97316] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Easy Shop Helper
          </span>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1C1917] dark:text-[#F5F0EB] leading-[1.1]">
            Know your real profit. Test any price first.
          </h1>

          <p className="text-base sm:text-lg text-[#57534E] dark:text-[#A89F96] leading-relaxed max-w-xl">
            30-second daily sales check. Try new prices, discounts, and stock orders without losing money.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onAddMyShop}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8B3A2B] hover:bg-[#732E21] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-5 py-3 text-sm font-bold text-white transition shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Add My Shop
            </button>

            <button
              type="button"
              onClick={onExploreDemos}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] dark:border-[#322C27] bg-white dark:bg-[#1E1B18] px-5 py-3 text-sm font-bold text-[#1C1917] dark:text-[#F5F0EB] hover:bg-[#F5EFE6] dark:hover:bg-[#27231F] transition"
            >
              Try 5 Sample Shops
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs font-medium text-[#78716C] dark:text-[#A89F96]">
            Free • Works on any phone or laptop • 1-minute setup
          </p>
        </div>

        {/* Right Hero: Tall Realistic Smartphone Mockup (~9:19 portrait ratio) */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="relative w-full max-w-[300px] sm:max-w-[308px] min-h-[550px] sm:min-h-[590px] rounded-[44px] p-[10px] bg-[#1C1917] shadow-[0_24px_60px_rgba(28,25,23,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] ring-1 ring-white/15 flex flex-col">
            {/* Subtle hardware side buttons */}
            <div
              className="hidden sm:block absolute -left-[3px] top-28 w-[3px] h-9 rounded-l bg-[#2E2A27]"
              aria-hidden="true"
            />
            <div
              className="hidden sm:block absolute -left-[3px] top-40 w-[3px] h-9 rounded-l bg-[#2E2A27]"
              aria-hidden="true"
            />
            <div
              className="hidden sm:block absolute -right-[3px] top-32 w-[3px] h-12 rounded-r bg-[#2E2A27]"
              aria-hidden="true"
            />

            {/* Inner Phone Screen */}
            <div className="flex-1 rounded-[34px] bg-[#FAF9F6] dark:bg-[#141210] overflow-hidden flex flex-col justify-between border border-black/10 dark:border-white/5">
              {/* Top Status Bar + Dynamic Island */}
              <div>
                <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between bg-white dark:bg-[#1E1B18]">
                  <span className="text-[10px] font-bold text-[#1C1917] dark:text-[#F5F0EB]">9:41</span>
                  <div className="w-20 h-4 rounded-full bg-[#1C1917] dark:bg-black flex items-center justify-end px-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#3A332D]" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-1.5 rounded-xs bg-[#1C1917]/75 dark:bg-[#F5F0EB]/75" />
                    <span className="w-3.5 h-2 rounded-xs border border-[#1C1917]/70 dark:border-[#F5F0EB]/70 flex items-center p-[1px]">
                      <span className="w-2 h-full bg-[#059669] rounded-[1px]" />
                    </span>
                  </div>
                </div>

                {/* Mini Mobile Storefront Top Bar */}
                <div className="px-4 py-2 bg-white dark:bg-[#1E1B18] border-b border-[#EFEAE4] dark:border-[#322C27] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Store className="h-3.5 w-3.5 text-[#E25822] dark:text-[#F97316]" />
                    <span className="text-xs font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                      DukaanSim
                    </span>
                  </div>
                  <span className="rounded-full bg-[#FFF7ED] dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#C2410C] dark:text-[#F97316]">
                    Test a Change
                  </span>
                </div>
              </div>

              {/* Screen Main Body */}
              <div className="flex-1 p-3.5 flex flex-col justify-between gap-3">
                {/* 3 Clickable Scenario Tabs */}
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-white dark:bg-[#1E1B18] p-1 border border-[#E7E2DA] dark:border-[#322C27]">
                  {[
                    { id: 'raise', label: 'Raise Price' },
                    { id: 'discount', label: 'Discount' },
                    { id: 'stock', label: 'New Stock' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPreviewTab(t.id)}
                      className={`rounded-lg py-1.5 text-[10px] font-bold transition ${
                        previewTab === t.id
                          ? 'bg-[#EA580C] dark:bg-[#F97316] text-white shadow-2xs'
                          : 'text-[#57534E] dark:text-[#A89F96] hover:text-[#1C1917] dark:hover:text-[#F5F0EB]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {previewTab === 'raise' && (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    {/* Item & Price Slider Card */}
                    <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                            Sweet Shop · Kaju Katli
                          </div>
                          <div className="text-[11px] text-[#57534E] dark:text-[#A89F96]">
                            Now: ₹800/kg · 30 kg/wk
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xl font-extrabold text-[#8B3A2B] dark:text-[#F97316]">
                            {formatINR(raisePrice)}
                          </span>
                          <span className="block text-[10px] font-bold text-[#57534E] dark:text-[#A89F96]">
                            ({raisePrice - kajuP0 >= 0 ? '+' : ''}
                            {formatINR(raisePrice - kajuP0)})
                          </span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min="740"
                        max="960"
                        step="10"
                        value={raisePrice}
                        onChange={(e) => setRaisePrice(Number(e.target.value))}
                        aria-label="Preview price slider"
                        style={{ accentColor: '#059669' }}
                        className="w-full accent-[#059669]"
                      />

                      <div className="flex justify-between text-[10px] text-[#78716C] dark:text-[#A89F96]">
                        <span>₹740</span>
                        <span>Slide to test</span>
                        <span>₹960</span>
                      </div>
                    </div>

                    {/* Verdict Card */}
                    <div
                      className={`rounded-2xl border p-3.5 space-y-2 ${
                        kajuMNew <= 0
                          ? 'bg-rose-50 border-rose-200 dark:bg-[#2B1416] dark:border-[#EF4444]/50'
                          : raiseDeltaMid >= 0
                            ? 'bg-emerald-50 border-emerald-200 dark:bg-[#0D281E] dark:border-[#10B981]/50'
                            : 'bg-amber-50 border-amber-200 dark:bg-[#2A1F10] dark:border-[#F59E0B]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-extrabold tracking-wider uppercase ${
                            kajuMNew <= 0
                              ? 'text-[#DC2626] dark:text-[#F87171]'
                              : raiseDeltaMid >= 0
                                ? 'text-[#059669] dark:text-[#34D399]'
                                : 'text-[#D97706] dark:text-[#FBBF24]'
                          }`}
                        >
                          {kajuMNew <= 0
                            ? 'NOT A GOOD IDEA'
                            : raiseDeltaMid >= 0
                              ? 'GOOD IDEA'
                              : 'BE CAREFUL'}
                        </span>
                        <span className="rounded-full bg-white dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#1C1917] dark:text-[#F5F0EB]">
                          Still learning
                        </span>
                      </div>

                      <div className="text-xl font-extrabold text-[#1C1917] dark:text-[#F5F0EB] leading-tight">
                        {formatSignedINR(raiseLow)} to {formatSignedINR(raiseHigh)}
                        <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A89F96]"> / week</span>
                      </div>

                      <div className="text-[11px] text-[#57534E] dark:text-[#A89F96] leading-snug">
                        Extra cash in pocket • Min. needed:{' '}
                        <strong className="text-[#1C1917] dark:text-[#F5F0EB]">
                          {Number.isFinite(kajuBreakEven) ? `${kajuBreakEven} kg` : 'Impossible'}
                        </strong>
                      </div>
                    </div>

                    {/* Mini Metrics Strip to Fill Tall Screen */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-2.5">
                        <div className="text-[10px] text-[#78716C] dark:text-[#A89F96]">Profit / kg</div>
                        <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB] mt-0.5">
                          {formatINR(Math.max(0, kajuMNew))}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-2.5">
                        <div className="text-[10px] text-[#78716C] dark:text-[#A89F96]">Extra / Month</div>
                        <div
                          className={`text-sm font-extrabold mt-0.5 ${
                            raiseDeltaMid >= 0
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#DC2626] dark:text-[#F87171]'
                          }`}
                        >
                          {formatSignedINR(Math.round(raiseDeltaMid * 4.3))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === 'discount' && (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                            Apparel · Casual Shirt
                          </div>
                          <div className="text-[11px] text-[#57534E] dark:text-[#A89F96]">
                            Now: ₹999 · 98 shirts/wk
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xl font-extrabold text-[#8B3A2B] dark:text-[#F97316]">
                            {discountPct}% off
                          </span>
                          <span className="block text-[10px] font-bold text-[#57534E] dark:text-[#A89F96]">
                            {formatINR(shirtPNew)}
                          </span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min="5"
                        max="35"
                        step="1"
                        value={discountPct}
                        onChange={(e) => setDiscountPct(Number(e.target.value))}
                        aria-label="Preview discount slider"
                        className="w-full"
                      />

                      <div className="flex justify-between text-[10px] text-[#78716C] dark:text-[#A89F96]">
                        <span>5% off</span>
                        <span>Slide to test</span>
                        <span>35% off</span>
                      </div>
                    </div>

                    <div
                      className={`rounded-2xl border p-3.5 space-y-2 ${
                        discDeltaMatch >= 0
                          ? 'bg-emerald-50 border-emerald-200 dark:bg-[#0D281E] dark:border-[#10B981]/50'
                          : 'bg-rose-50 border-rose-200 dark:bg-[#2B1416] dark:border-[#EF4444]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider ${
                            discDeltaMatch >= 0
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#DC2626] dark:text-[#F87171]'
                          }`}
                        >
                          {discDeltaMatch >= 0 ? 'GOOD IDEA' : 'NOT A GOOD IDEA'}
                        </span>
                        <span className="rounded-full bg-white dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#1C1917] dark:text-[#F5F0EB]">
                          Rough guess
                        </span>
                      </div>
                      <div className="text-xl font-extrabold text-[#1C1917] dark:text-[#F5F0EB] leading-tight">
                        {formatSignedINR(discDeltaMatch)} to {formatSignedINR(discDeltaIgnore)}
                        <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A89F96]"> / week</span>
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A89F96] leading-snug">
                        If nearby shops copy vs. ignore • Min. sales:{' '}
                        <strong className="text-[#1C1917] dark:text-[#F5F0EB]">
                          {Number.isFinite(shirtBreakEven) ? `${shirtBreakEven}/wk` : 'Impossible'}
                        </strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-2.5">
                        <div className="text-[10px] text-[#78716C] dark:text-[#A89F96]">Offer Price</div>
                        <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB] mt-0.5">
                          {formatINR(shirtPNew)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-2.5">
                        <div className="text-[10px] text-[#78716C] dark:text-[#A89F96]">Profit / Piece</div>
                        <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB] mt-0.5">
                          {formatINR(shirtMNew)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === 'stock' && (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                            Hardware · Brass Faucet
                          </div>
                          <div className="text-[11px] text-[#57534E] dark:text-[#A89F96]">
                            Cost: ₹720/pc · 3 sold/day
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xl font-extrabold text-[#8B3A2B] dark:text-[#F97316]">
                            {bulkQty} pcs
                          </span>
                          <span className="block text-[10px] font-bold text-[#57534E] dark:text-[#A89F96]">
                            {formatINR(cashLocked)} tied up
                          </span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min="90"
                        max="400"
                        step="10"
                        value={bulkQty}
                        onChange={(e) => setBulkQty(Number(e.target.value))}
                        aria-label="Preview stock order slider"
                        className="w-full"
                      />

                      <div className="flex justify-between text-[10px] text-[#78716C] dark:text-[#A89F96]">
                        <span>90 pcs</span>
                        <span>Slide order size</span>
                        <span>400 pcs</span>
                      </div>
                    </div>

                    <div
                      className={`rounded-2xl border p-3.5 space-y-2 ${
                        paybackDays > 60
                          ? 'bg-amber-50 border-amber-200 dark:bg-[#2A1F10] dark:border-[#F59E0B]/50'
                          : 'bg-emerald-50 border-emerald-200 dark:bg-[#0D281E] dark:border-[#10B981]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider ${
                            paybackDays > 60
                              ? 'text-[#D97706] dark:text-[#FBBF24]'
                              : 'text-[#059669] dark:text-[#34D399]'
                          }`}
                        >
                          {paybackDays > 60 ? 'BE CAREFUL: CASH STUCK' : 'GOOD IDEA: SAFE BATCH'}
                        </span>
                        <span className="rounded-full bg-white dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#1C1917] dark:text-[#F5F0EB]">
                          Still learning
                        </span>
                      </div>
                      <div className="text-xl font-extrabold text-[#1C1917] dark:text-[#F5F0EB] leading-tight">
                        {formatINR(safeReturn1000)} vs {formatINR(bulkReturn1000)}
                        <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A89F96]"> / ₹1k</span>
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A89F96] leading-snug">
                        Cash returns in <strong className="text-[#1C1917] dark:text-[#F5F0EB]">{paybackDays} days</strong> • Safe order: {safe60Qty} pcs
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-2.5">
                        <div className="text-[10px] text-[#78716C] dark:text-[#A89F96]">Safe Order</div>
                        <div className="text-sm font-extrabold text-[#059669] dark:text-[#34D399] mt-0.5">
                          {safe60Qty} pcs
                        </div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-2.5">
                        <div className="text-[10px] text-[#78716C] dark:text-[#A89F96]">Money Returns</div>
                        <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB] mt-0.5">
                          {paybackDays} days
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Mobile App Bar + Home Indicator */}
              <div className="bg-white dark:bg-[#1E1B18] border-t border-[#EFEAE4] dark:border-[#322C27] pt-2 pb-2 px-4">
                <div className="grid grid-cols-3 text-center text-[10px] font-bold text-[#78716C] dark:text-[#A89F96] mb-2">
                  <span>My Shop</span>
                  <span>Items</span>
                  <span className="text-[#C2410C] dark:text-[#F97316]">Test</span>
                </div>
                <div className="w-24 h-1 rounded-full bg-[#1C1917]/20 dark:bg-white/20 mx-auto" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Strip: 5 Clickable Shop Type Cards (Pushed Cleanly Downward) */}
      <section className="space-y-4 mt-8 lg:mt-12 pb-16">
        <div className="text-[11px] font-extrabold tracking-widest text-[#78716C] dark:text-[#A89F96] uppercase">
          CHOOSE YOUR SHOP TYPE TO TEST IT
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {SHOP_CARDS.map((card) => {
            const Icon = card.icon;
            const profile = INDUSTRY_PROFILES[card.key];
            const demo = DEMO_SHOPS[card.key];
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onOpenDemoShop(card.key)}
                className="group rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] p-4 text-left hover:border-[#8B3A2B] dark:hover:border-[#F97316] hover:shadow-xs transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] p-2 text-[#8B3A2B] dark:text-[#F97316] group-hover:bg-[#8B3A2B] dark:group-hover:bg-[#A84432] group-hover:text-white transition shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold text-[#78716C] dark:text-[#A89F96] text-right leading-tight">
                    {formatCompetitionLabel(demo.shop_context.competition)}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                    {profile.label}
                  </div>
                  <div className="text-xs font-semibold text-[#8B3A2B] dark:text-[#F97316] mt-0.5">
                    {demo.shop_context.name}
                  </div>
                  <div className="text-[11px] text-[#78716C] dark:text-[#A89F96] mt-1">
                    {card.tagline}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

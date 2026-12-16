import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Package,
  Plus,
  Sliders,
  Sparkles,
  Store,
} from 'lucide-react';
import { DEMO_SHOPS, INDUSTRY_PROFILES } from '../../data/industryProfiles.js';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';
import { formatCompetitionLabel } from '../../utils/theme.js';
import { StorefrontAwning } from '../StorefrontAwning.jsx';
import { ShopIllustration } from './ShopIllustrations.jsx';

const SHOP_CARDS = [
  { key: 'kirana', tagline: 'Grocery & Daily Essentials' },
  { key: 'sweet_shop', tagline: 'Mithai & Snacks' },
  { key: 'apparel', tagline: 'Clothes & Shoes' },
  { key: 'hardware', tagline: 'Tools & Supplies' },
  { key: 'pharmacy', tagline: 'Medicines & Chemists' },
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
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FADBC5] border border-[#EABFA0] text-[#9A3B1B] dark:bg-[#2A1F10] dark:border-[#F59E0B]/40 dark:text-[#F97316] px-3.5 py-1 text-[11px] font-extrabold tracking-wider uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Easy Shop Helper
          </span>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#26150E] dark:text-[#F5F0EB] leading-[1.08]">
            Know your real profit. Test any price first.
          </h1>

          <p className="text-base sm:text-lg text-[#5E4539] dark:text-[#A89F96] leading-relaxed max-w-xl">
            30-second daily sales check. Try new prices, discounts, and stock orders without losing money.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onAddMyShop}
              className="inline-flex items-center gap-2 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-5 py-3 text-sm font-bold text-white transition shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Add My Shop
            </button>

            <button
              type="button"
              onClick={onExploreDemos}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FDF7F2] border border-[#C98E6B] text-[#8A361F] hover:bg-[#FAECE0] dark:bg-[#1E1B18] dark:border-[#3A332D] dark:text-[#F5F0EB] dark:hover:bg-[#27231F] px-5 py-3 text-sm font-bold transition"
            >
              Try 5 Sample Shops
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs font-medium text-[#6B5043] dark:text-[#A89F96]">
            Free • Works on any phone or laptop • 1-minute setup
          </p>
        </div>

        {/* Right Hero: Tall Interactive Smartphone Mockup */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="relative w-full max-w-[300px] sm:max-w-[308px] min-h-[550px] sm:min-h-[590px] rounded-[44px] p-[10px] bg-[#1C1917] shadow-[0_24px_60px_rgba(68,36,20,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] ring-1 ring-white/15 flex flex-col">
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
            <div className="flex-1 rounded-[34px] bg-[#FBF5EE] dark:bg-[#141210] overflow-hidden flex flex-col justify-between border border-black/10 dark:border-white/5">
              {/* Top Status Bar + Dynamic Island + Mini Storefront Awning */}
              <div>
                <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between bg-[#FDF7F2] dark:bg-[#1E1B18]">
                  <span className="text-[10px] font-bold text-[#26150E] dark:text-[#F5F0EB]">9:41</span>
                  <div className="w-20 h-4 rounded-full bg-[#1C1917] dark:bg-black flex items-center justify-end px-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#3A332D]" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-2.5 h-1.5 rounded-xs bg-[#26150E]/75 dark:bg-[#F5F0EB]/75" />
                    <span className="w-3.5 h-2 rounded-xs border border-[#26150E]/70 dark:border-[#F5F0EB]/70 flex items-center p-[1px]">
                      <span className="w-2 h-full bg-[#059669] rounded-[1px]" />
                    </span>
                  </div>
                </div>

                {/* Mini 14px Scalloped Awning inside Phone Viewport */}
                <StorefrontAwning
                  height={14}
                  patternId="dukaan-phone-awning-stripes"
                  className="w-full overflow-hidden leading-none select-none bg-[#FDF7F2] dark:bg-[#141210]"
                />

                {/* Compact Mobile Header */}
                <div className="px-4 py-2 bg-[#FDF7F2] dark:bg-[#1E1B18] border-b border-[#EBD7C8] dark:border-[#322C27] flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#2A1810] dark:text-[#F5F0EB]">
                    DukaanSim
                  </span>
                  <span className="rounded-full bg-[#FADBC5] dark:bg-[#27231F] border border-[#EABFA0] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#9A3B1B] dark:text-[#F97316]">
                    Mithaiwala
                  </span>
                </div>
              </div>

              {/* Screen Main Body */}
              <div className="flex-1 p-3.5 flex flex-col justify-between gap-2.5">
                {/* Single-Row 3-Tab Segmented Control */}
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F2E5D9] dark:bg-[#27231F] p-1 border border-[#E6CEBD] dark:border-[#322C27]">
                  {[
                    { id: 'raise', label: 'Raise Price' },
                    { id: 'discount', label: 'Give Discount' },
                    { id: 'stock', label: 'Buy New Stock' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPreviewTab(t.id)}
                      className={`rounded-lg py-1.5 px-1 text-[9.5px] font-bold leading-tight transition whitespace-nowrap ${
                        previewTab === t.id
                          ? 'bg-[#D9531E] dark:bg-[#F97316] text-white shadow-2xs'
                          : 'text-[#5E4539] dark:text-[#A89F96] hover:text-[#26150E] dark:hover:text-[#F5F0EB]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {previewTab === 'raise' && (
                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    {/* Item & Price Slider Card */}
                    <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                            Sweet Shop · Kaju Katli
                          </div>
                          <div className="text-[11px] text-[#6B5043] dark:text-[#A89F96]">
                            Now: ₹800/kg · 30 kg/wk
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xl font-extrabold text-[#963B23] dark:text-[#F97316]">
                            {formatINR(raisePrice)}
                          </span>
                          <span className="block text-[10px] font-bold text-[#963B23] dark:text-[#F97316]">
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
                        style={{ accentColor: '#D9531E' }}
                        className="w-full accent-[#D9531E]"
                      />

                      <div className="flex justify-between text-[10px] text-[#6B5043] dark:text-[#A89F96]">
                        <span>₹740</span>
                        <span>₹800 now</span>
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
                        <span className="rounded-full bg-white dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#26150E] dark:text-[#F5F0EB]">
                          Still learning
                        </span>
                      </div>

                      <div className="text-xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] leading-tight">
                        {formatSignedINR(raiseLow)} to {formatSignedINR(raiseHigh)}
                        <span className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]"> /week</span>
                      </div>

                      <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96] leading-snug">
                        Extra cash in pocket • Min. needed:{' '}
                        <strong className="text-[#26150E] dark:text-[#F5F0EB]">
                          {Number.isFinite(kajuBreakEven) ? `${kajuBreakEven} kg` : 'Impossible'}
                        </strong>
                      </div>
                    </div>

                    {/* Centered Hint in Vertical Breathing Space */}
                    <div className="flex-1 flex items-center justify-center py-2">
                      <span className="text-[11px] font-semibold text-[#8A361F]/80 dark:text-[#A89F96] text-center">
                        Try dragging slider to test live ↑
                      </span>
                    </div>
                  </div>
                )}

                {previewTab === 'discount' && (
                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                            Apparel · Casual Shirt
                          </div>
                          <div className="text-[11px] text-[#6B5043] dark:text-[#A89F96]">
                            Now: ₹999 · 98 shirts/wk
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xl font-extrabold text-[#963B23] dark:text-[#F97316]">
                            {discountPct}% off
                          </span>
                          <span className="block text-[10px] font-bold text-[#963B23] dark:text-[#F97316]">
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
                        style={{ accentColor: '#D9531E' }}
                        className="w-full accent-[#D9531E]"
                      />

                      <div className="flex justify-between text-[10px] text-[#6B5043] dark:text-[#A89F96]">
                        <span>5% off</span>
                        <span>15% default</span>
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
                        <span className="rounded-full bg-white dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#26150E] dark:text-[#F5F0EB]">
                          Still learning
                        </span>
                      </div>
                      <div className="text-xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] leading-tight">
                        {formatSignedINR(discDeltaMatch)} to {formatSignedINR(discDeltaIgnore)}
                        <span className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]"> /week</span>
                      </div>
                      <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96] leading-snug">
                        If nearby shops copy vs. ignore • Min. sales:{' '}
                        <strong className="text-[#26150E] dark:text-[#F5F0EB]">
                          {Number.isFinite(shirtBreakEven) ? `${shirtBreakEven}/wk` : 'Impossible'}
                        </strong>
                      </div>
                    </div>

                    <div className="flex-1 flex items-center justify-center py-2">
                      <span className="text-[11px] font-semibold text-[#8A361F]/80 dark:text-[#A89F96] text-center">
                        Try dragging slider to test live ↑
                      </span>
                    </div>
                  </div>
                )}

                {previewTab === 'stock' && (
                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                            Hardware · Brass Faucet
                          </div>
                          <div className="text-[11px] text-[#6B5043] dark:text-[#A89F96]">
                            Cost: ₹720/pc · 3 sold/day
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xl font-extrabold text-[#963B23] dark:text-[#F97316]">
                            {bulkQty} pcs
                          </span>
                          <span className="block text-[10px] font-bold text-[#963B23] dark:text-[#F97316]">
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
                        style={{ accentColor: '#D9531E' }}
                        className="w-full accent-[#D9531E]"
                      />

                      <div className="flex justify-between text-[10px] text-[#6B5043] dark:text-[#A89F96]">
                        <span>90 pcs</span>
                        <span>Safe vs bulk</span>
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
                        <span className="rounded-full bg-white dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#26150E] dark:text-[#F5F0EB]">
                          Still learning
                        </span>
                      </div>
                      <div className="text-xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] leading-tight">
                        {formatINR(safeReturn1000)} vs {formatINR(bulkReturn1000)}
                        <span className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]"> /₹1k</span>
                      </div>
                      <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96] leading-snug">
                        Cash returns in <strong className="text-[#26150E] dark:text-[#F5F0EB]">{paybackDays} days</strong> • Safe order: {safe60Qty} pcs
                      </div>
                    </div>

                    <div className="flex-1 flex items-center justify-center py-2">
                      <span className="text-[11px] font-semibold text-[#8A361F]/80 dark:text-[#A89F96] text-center">
                        Try dragging slider to test live ↑
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Pinned 4-Icon Bottom Mobile Nav Bar + Slim Home Indicator */}
              <div className="bg-[#FDF7F2] dark:bg-[#1E1B18] border-t border-[#EBD7C8] dark:border-[#322C27] pt-2 pb-2 px-3">
                <div className="grid grid-cols-4 text-center gap-1 mb-2">
                  <div className="flex flex-col items-center gap-0.5 text-[#6B5043] dark:text-[#A89F96]">
                    <Store className="h-3.5 w-3.5" />
                    <span className="text-[9.5px] font-bold">My Shop</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 text-[#6B5043] dark:text-[#A89F96]">
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span className="text-[9.5px] font-bold">Items</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 text-[#6B5043] dark:text-[#A89F96]">
                    <Package className="h-3.5 w-3.5" />
                    <span className="text-[9.5px] font-bold">Stock</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 text-[#D9531E] dark:text-[#F97316]">
                    <Sliders className="h-3.5 w-3.5" />
                    <span className="text-[9.5px] font-extrabold">Test</span>
                  </div>
                </div>
                <div className="w-24 h-1 rounded-full bg-[#26150E]/20 dark:bg-white/25 mx-auto" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Strip: 5 Hand-Illustrated Clickable Shop Type Cards */}
      <section className="space-y-4 mt-10 lg:mt-14 pb-16">
        <div className="text-[11px] font-extrabold tracking-widest text-[#6B5043] dark:text-[#A89F96] uppercase">
          CHOOSE YOUR SHOP TYPE TO TEST IT
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {SHOP_CARDS.map((card) => {
            const profile = INDUSTRY_PROFILES[card.key];
            const demo = DEMO_SHOPS[card.key];
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onOpenDemoShop(card.key)}
                className="group rounded-2xl bg-[#FDF8F3] border border-[#E6CEBD] hover:border-[#C97B53] hover:shadow-md dark:bg-[#1E1B18] dark:border-[#322C27] dark:hover:border-[#F97316] p-4 text-left transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="shrink-0 transition-transform group-hover:scale-105">
                    <ShopIllustration shopType={card.key} className="w-11 h-11" />
                  </div>
                  <span className="text-[10px] font-bold text-[#6B5043] dark:text-[#A89F96] text-right leading-tight">
                    {formatCompetitionLabel(demo.shop_context.competition)}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                    {profile.label}
                  </div>
                  <div className="text-[11px] font-medium text-[#6B5043] dark:text-[#A89F96] mt-0.5">
                    {card.tagline}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#5E4539] dark:text-[#A89F96] truncate">
                      {demo.shop_context.name}
                    </span>
                    <span className="font-extrabold text-[#B8451F] dark:text-[#F97316] shrink-0 group-hover:translate-x-0.5 transition-transform">
                      Try →
                    </span>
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

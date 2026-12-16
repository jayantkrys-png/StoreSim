import { useState } from 'react';
import {
  ArrowRight,
  Hammer,
  Pill,
  Plus,
  Shirt,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { DEMO_SHOPS, INDUSTRY_PROFILES } from '../../data/industryProfiles.js';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';

const SHOP_CARDS = [
  { key: 'kirana', icon: ShoppingBasket, tagline: 'Daily staples & dairy' },
  { key: 'sweet_shop', icon: UtensilsCrossed, tagline: 'Fresh sweets & gift boxes' },
  { key: 'apparel', icon: Shirt, tagline: 'Seasonal wear & discounts' },
  { key: 'hardware', icon: Hammer, tagline: 'Pipes, taps & slow stock' },
  { key: 'pharmacy', icon: Pill, tagline: 'MRP caps & batch expiry' },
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Hero */}
        <div className="lg:col-span-6 space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2DA] bg-white px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-[#8B3A2B] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Easy Shop Helper
          </span>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1C1917] leading-[1.1]">
            Know your real profit. Test any price first.
          </h1>

          <p className="text-base sm:text-lg text-[#57534E] leading-relaxed max-w-xl">
            30-second daily sales check. Try new prices, discounts, and stock orders without losing money.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onAddMyShop}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8B3A2B] px-5 py-3 text-sm font-bold text-white hover:bg-[#732E21] transition shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Add My Shop
            </button>

            <button
              type="button"
              onClick={onExploreDemos}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] bg-white px-5 py-3 text-sm font-bold text-[#1C1917] hover:bg-[#F5EFE6] transition"
            >
              Explore 5 Demo Shops
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs font-medium text-[#78716C]">
            Free • Works on any phone or laptop • 1-minute setup
          </p>
        </div>

        {/* Right Hero: Live Interactive Preview Card */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl bg-white border border-[#E7E2DA] p-5 sm:p-6 shadow-sm space-y-5">
            {/* 3 Clickable Scenario Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#FAF9F6] p-1 border border-[#E7E2DA]">
              {[
                { id: 'raise', label: 'Raise Price' },
                { id: 'discount', label: 'Give Discount' },
                { id: 'stock', label: 'Buy New Stock' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreviewTab(t.id)}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    previewTab === t.id
                      ? 'bg-[#EA580C] text-white shadow-2xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {previewTab === 'raise' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-[#1C1917]">Sweet Shop · Kaju Katli</div>
                    <div className="text-xs text-[#57534E]">Current: ₹800/kg · Usual sales: 30 kg/week</div>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-[#8B3A2B]">{formatINR(raisePrice)}</span>
                    <span className="block text-[11px] font-bold text-[#57534E]">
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
                  className="w-full"
                />

                <div
                  className={`rounded-xl border p-4 space-y-2 ${
                    kajuMNew <= 0
                      ? 'bg-rose-50 border-rose-200'
                      : raiseDeltaMid >= 0
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold tracking-wider uppercase ${
                        kajuMNew <= 0
                          ? 'text-[#DC2626]'
                          : raiseDeltaMid >= 0
                            ? 'text-[#059669]'
                            : 'text-[#D97706]'
                      }`}
                    >
                      VERDICT: {kajuMNew <= 0 ? 'LOSS ALERT' : raiseDeltaMid >= 0 ? 'WORTH TRYING' : 'RISKY MOVE'}
                    </span>
                    <span className="rounded-full bg-white border border-[#E7E2DA] px-2.5 py-0.5 text-[11px] font-bold text-[#1C1917]">
                      Learning Your Shop
                    </span>
                  </div>

                  <div className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
                    {formatSignedINR(raiseLow)} to {formatSignedINR(raiseHigh)}{' '}
                    <span className="text-xs font-semibold text-[#57534E]">/ week</span>
                  </div>

                  <div className="text-xs text-[#57534E]">
                    Likely extra profit • Break-even: <strong>{Number.isFinite(kajuBreakEven) ? `${kajuBreakEven} kg` : 'Impossible'}</strong>{' '}
                    {raisePrice === 850 ? '(safe even if 1 in 6 buyers leave)' : '(minimum needed to match today)'}
                  </div>
                </div>
              </div>
            )}

            {previewTab === 'discount' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-[#1C1917]">Vastra Garments · Casual Shirt</div>
                    <div className="text-xs text-[#57534E]">Current: ₹999 · Usual sales: 98/week</div>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-[#8B3A2B]">{discountPct}% off</span>
                    <span className="block text-[11px] font-bold text-[#57534E]">{formatINR(shirtPNew)}</span>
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

                <div
                  className={`rounded-xl border p-4 space-y-2 ${
                    discDeltaMatch >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-extrabold uppercase tracking-wider ${discDeltaMatch >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
                      VERDICT: {discDeltaMatch >= 0 ? 'SAFE OFFER' : 'PRICE-WAR TRAP'}
                    </span>
                    <span className="rounded-full bg-white border border-[#E7E2DA] px-2.5 py-0.5 text-[11px] font-bold text-[#1C1917]">
                      Estimate
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
                    {formatSignedINR(discDeltaMatch)} to {formatSignedINR(discDeltaIgnore)}{' '}
                    <span className="text-xs font-semibold text-[#57534E]">/ week</span>
                  </div>
                  <div className="text-xs text-[#57534E]">
                    If neighbours match vs. ignore • Break-even: <strong>{Number.isFinite(shirtBreakEven) ? `${shirtBreakEven} shirts/wk` : 'Impossible'}</strong>
                  </div>
                </div>
              </div>
            )}

            {previewTab === 'stock' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-[#1C1917]">Gupta Hardware · Brass Faucet</div>
                    <div className="text-xs text-[#57534E]">Bulk cost: ₹720/pc · Usual sales: 3/day</div>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-[#8B3A2B]">{bulkQty} pcs</span>
                    <span className="block text-[11px] font-bold text-[#57534E]">{formatINR(cashLocked)} cash</span>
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

                <div
                  className={`rounded-xl border p-4 space-y-2 ${
                    paybackDays > 60 ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-extrabold uppercase tracking-wider ${paybackDays > 60 ? 'text-[#D97706]' : 'text-[#059669]'}`}>
                      VERDICT: {paybackDays > 60 ? 'CASH-LOCK ALERT (>60 DAYS)' : 'HEALTHY BATCH'}
                    </span>
                    <span className="rounded-full bg-white border border-[#E7E2DA] px-2.5 py-0.5 text-[11px] font-bold text-[#1C1917]">
                      Calibrating
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
                    {formatINR(safeReturn1000)} vs {formatINR(bulkReturn1000)}{' '}
                    <span className="text-xs font-semibold text-[#57534E]">/ ₹1,000 locked</span>
                  </div>
                  <div className="text-xs text-[#57534E]">
                    Payback: <strong>{paybackDays} days</strong> • Safe 60-day order ({safe60Qty} pcs) frees working cash
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Strip: 5 Clickable Shop Type Cards */}
      <section className="space-y-4 pt-2">
        <div className="text-[11px] font-extrabold tracking-widest text-[#78716C] uppercase">
          Choose your shop type to test it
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
                className="group rounded-2xl bg-white border border-[#E7E2DA] p-4 text-left hover:border-[#8B3A2B] hover:shadow-xs transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] p-2 text-[#8B3A2B] group-hover:bg-[#8B3A2B] group-hover:text-white transition">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold text-[#78716C] uppercase">
                    {demo.shop_context.competition} Comp
                  </span>
                </div>

                <div>
                  <div className="text-sm font-extrabold text-[#1C1917]">{profile.label}</div>
                  <div className="text-xs font-semibold text-[#8B3A2B] mt-0.5">{demo.shop_context.name}</div>
                  <div className="text-[11px] text-[#78716C] mt-1">{card.tagline}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

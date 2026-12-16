import { AlertTriangle, Minus, Sparkles } from 'lucide-react';
import { getTakeHomeCardTheme } from '../../engine/unitEconomics.js';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';

export function ProfitAuditStrip({ audit, monthlyOverhead, insights }) {
  const loggedDays = audit.loggedDays ?? 0;
  const hasTrend = Boolean(insights?.hasTrendData && loggedDays >= 7);
  const salesPct = hasTrend ? insights?.salesVsUsualPct : null;
  const stockWastePct = hasTrend ? insights?.stockWasteVsUsualPct : null;
  const netDeltaPct = hasTrend ? insights?.netVsUsualPct : null;

  const h = audit.profitHierarchy || (() => {
    const card1Sales = Math.round(audit.dailySales || 0);
    const card2Stock = Math.round(audit.dailyDirectCost || 0);
    const card2Waste = Math.round(audit.dailyWasteLoss || 0);
    const card2StockAndWaste = card2Stock + card2Waste;
    const card3Bills = Math.round(audit.dailyOverhead || 0);
    const card4TakeHome = card1Sales - card2StockAndWaste - card3Bills;
    const monthSales = Math.round((audit.dailySales || 0) * 30);
    const monthStock = Math.round((audit.dailyDirectCost || 0) * 30);
    const monthWaste = Math.round((audit.dailyWasteLoss || 0) * 30);
    const monthStockAndWaste = monthStock + monthWaste;
    const monthBills = Math.round(Math.max(0, Number(monthlyOverhead) || 0));
    const monthTakeHome = monthSales - monthStockAndWaste - monthBills;
    return {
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
    };
  })();

  const billsSharePct = h.card1Sales > 0 ? Math.round((h.card3Bills / h.card1Sales) * 100) : null;
  const takeHomeTheme = getTakeHomeCardTheme(h.card4TakeHome);
  const showEstimatedBanner = loggedDays === 0 && (audit.itemsWithBuckets?.length || 0) > 0;

  return (
    <div className="space-y-3">
      {showEstimatedBanner && (
        <div className="rounded-2xl border border-[#EABFA0] bg-[#FADBC5]/60 dark:border-[#F59E0B]/50 dark:bg-[#2A1F10] px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-[#9A3B1B] dark:text-[#FBBF24]">
          <Sparkles className="h-4 w-4 text-[#D9531E] dark:text-[#FBBF24] shrink-0" />
          <span>Starting estimate — Save Day 1 to replace with your real shop numbers</span>
        </div>
      )}

      {audit.belowCostItems.length > 0 && (
        <div className="rounded-2xl border border-[#D9483B] bg-[#FCECE9] dark:border-[#EF4444]/50 dark:bg-[#2B1416] px-4 py-3 flex items-center gap-3 text-sm text-[#B92B20] dark:text-[#F87171]">
          <AlertTriangle className="h-5 w-5 text-[#B92B20] dark:text-[#F87171] shrink-0" />
          <span>
            <strong>Selling at a loss:</strong>{' '}
            {audit.belowCostItems.map((i) => i.name).join(', ')} costs more after waste than its selling price.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_1.25fr] gap-3.5 items-stretch">
        {/* Card 1: Today's Sales */}
        <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-4 sm:p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] flex flex-col justify-between">
          <div>
            <div className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              1. Today&apos;s Sales
            </div>
            <div className="text-[11px] font-medium text-[#856A5C] dark:text-[#A89F96] mt-0.5">
              Money in the counter
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] tracking-tight">
              {formatINR(h.card1Sales)}
            </div>
            <div className="mt-0.5 text-[11px] text-[#5E4539] dark:text-[#A89F96]">
              {formatINR(h.monthSales)} / mo
            </div>
          </div>
          <div className="mt-3">
            {salesPct !== null ? (
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  salesPct >= 0
                    ? 'bg-[#EBF7F0] text-[#117A4B] dark:bg-[#0D281E] dark:text-[#34D399]'
                    : 'bg-[#FDF3DF] text-[#B45309] dark:bg-[#2A1F10] dark:text-[#FBBF24]'
                }`}
              >
                {salesPct >= 0
                  ? `▲ ${salesPct}% more than usual today`
                  : `▼ ${Math.abs(salesPct)}% less than usual today`}
              </span>
            ) : (
              <span className="inline-block rounded-full bg-[#FAF0E6] border border-[#DFC4B0] dark:bg-[#27231F] dark:border-[#3A332D] px-2.5 py-0.5 text-[11px] font-medium text-[#5E4539] dark:text-[#A89F96]">
                Needs 7 days for usual trend
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Goods & Waste Cost */}
        <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-4 sm:p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] flex flex-col justify-between">
          <div>
            <div className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              2. Goods &amp; Waste Cost
            </div>
            <div className="text-[11px] font-medium text-[#856A5C] dark:text-[#A89F96] mt-0.5">
              Buying cost + spoiled
            </div>
            <div
              className={`mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight ${
                h.card2StockAndWaste > 0
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#26150E] dark:text-[#F5F0EB]'
              }`}
            >
              {formatINR(h.card2StockAndWaste)}
            </div>
            <div className="mt-0.5 text-[11px] text-[#5E4539] dark:text-[#A89F96]">
              {formatINR(h.monthStockAndWaste)} / mo
            </div>
            <div className="mt-1 text-[11px] font-medium text-[#5E4539] dark:text-[#A89F96]">
              Buying: {formatINR(h.card2Stock)} • Spoiled: {formatINR(h.card2Waste)}
            </div>
          </div>
          <div className="mt-3">
            {stockWastePct !== null ? (
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  stockWastePct > 5
                    ? 'bg-[#FDF3DF] text-[#B45309] dark:bg-[#2A1F10] dark:text-[#FBBF24]'
                    : stockWastePct < -5
                      ? 'bg-[#EBF7F0] text-[#117A4B] dark:bg-[#0D281E] dark:text-[#34D399]'
                      : 'bg-[#FAF0E6] border border-[#DFC4B0] text-[#5E4539] dark:bg-[#27231F] dark:border-[#3A332D] dark:text-[#A89F96]'
                }`}
              >
                {stockWastePct > 5
                  ? `▲ Cost up ${stockWastePct}% today`
                  : stockWastePct < -5
                    ? `▼ Cost ${Math.abs(stockWastePct)}% lower today`
                    : '✓ Cost steady vs usual'}
              </span>
            ) : (
              <span className="inline-block rounded-full bg-[#FAF0E6] border border-[#DFC4B0] dark:bg-[#27231F] dark:border-[#3A332D] px-2.5 py-0.5 text-[11px] font-medium text-[#5E4539] dark:text-[#A89F96]">
                Needs 7 days for usual trend
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Rent & Bills */}
        <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-4 sm:p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] flex flex-col justify-between">
          <div>
            <div className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              3. Rent &amp; Bills
            </div>
            <div className="text-[11px] font-medium text-[#856A5C] dark:text-[#A89F96] mt-0.5">
              Daily share
            </div>
            <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#5E4539] dark:text-[#F5F0EB] tracking-tight">
              {formatINR(h.card3Bills)}
            </div>
            <div className="mt-0.5 text-[11px] text-[#856A5C] dark:text-[#A89F96]">
              {formatINR(h.monthBills)} / mo
            </div>
          </div>
          <div className="mt-3">
            {h.card3Bills === 0 ? (
              <span className="inline-block rounded-full bg-[#FAF0E6] border border-[#DFC4B0] dark:bg-[#27231F] dark:border-[#3A332D] px-2.5 py-0.5 text-[11px] font-medium text-[#5E4539] dark:text-[#A89F96]">
                No monthly bills added
              </span>
            ) : billsSharePct !== null ? (
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  billsSharePct > 35
                    ? 'bg-[#FDF3DF] text-[#B45309] dark:bg-[#2A1F10] dark:text-[#FBBF24]'
                    : 'bg-[#FAF0E6] border border-[#DFC4B0] text-[#5E4539] dark:bg-[#27231F] dark:border-[#3A332D] dark:text-[#A89F96]'
                }`}
              >
                {billsSharePct > 35
                  ? `⚠ ${billsSharePct}% of daily sales`
                  : `${billsSharePct}% of daily sales`}
              </span>
            ) : (
              <span className="inline-block rounded-full bg-[#FAF0E6] border border-[#DFC4B0] dark:bg-[#27231F] dark:border-[#3A332D] px-2.5 py-0.5 text-[11px] font-medium text-[#5E4539] dark:text-[#A89F96]">
                Fixed daily bills
              </span>
            )}
          </div>
        </div>

        {/* Card 4: Hero Profit Hierarchy (Dynamic Warm Sage / Ivory / Terracotta-Rose State) */}
        <div className={`rounded-2xl p-5 flex flex-col justify-between ${takeHomeTheme.cardClass}`}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-extrabold ${takeHomeTheme.titleClass}`}>
                4. Cash You Keep
              </span>
              {takeHomeTheme.variant === 'positive' && (
                <Sparkles className="h-4 w-4 text-[#117A4B] dark:text-[#34D399]" />
              )}
              {takeHomeTheme.variant === 'negative' && (
                <AlertTriangle className="h-4 w-4 text-[#B92B20] dark:text-[#F87171]" />
              )}
              {takeHomeTheme.variant === 'zero' && (
                <Minus className="h-4 w-4 text-[#856A5C] dark:text-[#A89F96]" />
              )}
            </div>
            <div className={`text-[11px] font-medium mt-0.5 ${takeHomeTheme.subtitleClass}`}>
              {takeHomeTheme.subtitle}
            </div>
            <div className={`mt-2 text-3xl sm:text-4xl font-bold tracking-tight ${takeHomeTheme.amountClass}`}>
              {h.card4TakeHome === 0 ? formatINR(0) : formatSignedINR(h.card4TakeHome)}
            </div>
            <div className={`mt-1 text-xs font-semibold ${takeHomeTheme.monthlyClass}`}>
              {h.monthTakeHome === 0 ? formatINR(0) : formatSignedINR(h.monthTakeHome)} / mo
            </div>
          </div>
          <div className="mt-3">
            {netDeltaPct !== null ? (
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${takeHomeTheme.pillClass}`}>
                {netDeltaPct >= 0
                  ? `▲ ${netDeltaPct}% vs usual`
                  : `▼ ${Math.abs(netDeltaPct)}% vs usual`}
              </span>
            ) : (
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${takeHomeTheme.pillClass}`}>
                {loggedDays === 0 ? 'Save Day 1 to track profit' : 'Needs 7 days for usual trend'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

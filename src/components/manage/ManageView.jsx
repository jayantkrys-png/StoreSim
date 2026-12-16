import { Calendar, FastForward, Sparkles } from 'lucide-react';
import { computeShopAudit, computeSmartSuggestions } from '../../engine/unitEconomics.js';
import { formatINR } from '../../utils/formatters.js';
import { DailyCloseCard } from './DailyCloseCard.jsx';
import { ProfitAuditStrip } from './ProfitAuditStrip.jsx';

const TODAY_LABEL = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
}).format(new Date());

export function ManageView({
  shopContext,
  catalog,
  dailyLogs,
  batchStock = [],
  decisionMemory,
  onSaveDailyLog,
  onSimulate14DaysPassed,
  onClearExpiring,
  onOrderWinner,
  onOpenAudit,
}) {
  const audit = computeShopAudit(shopContext, catalog, dailyLogs);
  const insights = computeSmartSuggestions(shopContext, catalog, batchStock, dailyLogs);
  const activeTests = decisionMemory.filter((d) => d.status === 'active');

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] tracking-tight">
            Today&apos;s Shop Summary
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] px-3 py-1 text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">
          <Calendar className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316]" />
          Today: {TODAY_LABEL}
        </span>
      </div>

      {/* Top 4-Step Profit Hierarchy */}
      <ProfitAuditStrip
        audit={audit}
        monthlyOverhead={shopContext.monthly_overhead}
        insights={insights}
      />

      {/* Bottom Row: 30-Second Daily Close + Smart Suggestions & Risks */}
      <DailyCloseCard
        catalog={catalog}
        loggedDays={audit.loggedDays}
        alerts={insights.alerts}
        onSaveDailyLog={onSaveDailyLog}
        onClearExpiring={onClearExpiring}
        onOrderWinner={onOrderWinner}
        onOpenAudit={onOpenAudit}
      />

      {/* Compact Subtle Shop Learning Bar for Active 14-Day Price Tests */}
      {activeTests.length > 0 && (
        <div className="rounded-xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#5E4539] dark:text-[#A89F96]">
            <Sparkles className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316]" />
            <span>
              <strong className="text-[#26150E] dark:text-[#F5F0EB]">Still testing:</strong>{' '}
              {catalog.find((i) => i.id === activeTests[0].item_id)?.name || 'Item'} price test (
              {formatINR(activeTests[0].old_price)} → {formatINR(activeTests[0].new_price)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSimulate14DaysPassed(activeTests[0].id)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] px-2.5 py-1 text-[11px] font-bold text-[#8A361F] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
          >
            <FastForward className="h-3 w-3" />
            Fast-forward 14 Days
          </button>
        </div>
      )}
    </div>
  );
}

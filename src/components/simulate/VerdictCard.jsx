import { CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';

export function ConfidenceBadge({ confidence }) {
  const styles = {
    'Trained on Your Shop':
      'bg-[#EBF7F0] text-[#117A4B] border-[#2E9E6B]/40 dark:bg-[#0D281E] dark:text-[#34D399] dark:border-[#10B981]/50',
    Calibrating:
      'bg-[#FAF0E6] text-[#963B23] border-[#DFC4B0] dark:bg-[#27231F] dark:text-[#F97316] dark:border-[#3A332D]',
    Estimate:
      'bg-[#FDF3DF] text-[#B45309] border-[#D97706]/40 dark:bg-[#2A1F10] dark:text-[#FBBF24] dark:border-[#F59E0B]/50',
    'Estimate (Low)':
      'bg-[#FCECE9] text-[#B92B20] border-[#D9483B]/40 dark:bg-[#2B1416] dark:text-[#F87171] dark:border-[#EF4444]/50',
  };

  const plainLabel =
    confidence.badge === 'Trained on Your Shop' ? 'Based on your shop' : 'Still learning';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
        styles[confidence.badge] || styles.Estimate
      }`}
    >
      <Sparkles className="h-3.5 w-3.5" />
      Accuracy: {plainLabel}
    </span>
  );
}

const VERDICT_STYLES = {
  worth_trying: {
    box: 'bg-[#EBF7F0] border-[#2E9E6B] text-[#26150E] dark:bg-[#0D281E] dark:border-[#10B981]/50 dark:text-[#F5F0EB]',
    tag: 'text-[#117A4B] dark:text-[#34D399]',
    defaultLabel: 'GOOD IDEA',
  },
  risky: {
    box: 'bg-[#FDF3DF] border-[#D97706] text-[#26150E] dark:bg-[#2A1F10] dark:border-[#F59E0B]/50 dark:text-[#FBBF24]',
    tag: 'text-[#B45309] dark:text-[#FBBF24]',
    defaultLabel: 'BE CAREFUL',
  },
  bad_call: {
    box: 'bg-[#FCECE9] border-[#D9483B] text-[#26150E] dark:bg-[#2B1416] dark:border-[#EF4444]/50 dark:text-[#F87171]',
    tag: 'text-[#B92B20] dark:text-[#F87171]',
    defaultLabel: 'NOT A GOOD IDEA',
  },
};

const PLAIN_VERDICT_MAP = {
  'Worth Trying': 'GOOD IDEA',
  Risky: 'BE CAREFUL',
  'Bad Call': 'NOT A GOOD IDEA',
};

export function VerdictCard({
  confidence,
  verdict,
  takeaway,
  profitBand,
  verdictStatus,
  verdictLabel,
  bandLabel = 'Extra cash per day',
  bandSuffix = '/day',
  signedRange = false,
  onApply,
  appliedLabel = false,
}) {
  const statusKey =
    verdictStatus || (profitBand.mid >= 0 ? 'worth_trying' : 'bad_call');
  const style = VERDICT_STYLES[statusKey] || VERDICT_STYLES.worth_trying;
  const badgeText = PLAIN_VERDICT_MAP[verdictLabel] || verdictLabel || style.defaultLabel;
  const fmt = signedRange ? formatSignedINR : formatINR;

  const isNegativeMid = profitBand.mid < 0;
  const amountColor =
    statusKey === 'bad_call' || isNegativeMid
      ? 'text-[#B92B20] dark:text-[#F87171]'
      : statusKey === 'risky'
        ? 'text-[#B45309] dark:text-[#FBBF24]'
        : 'text-[#117A4B] dark:text-[#34D399]';

  return (
    <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] overflow-hidden">
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ConfidenceBadge confidence={confidence} />
          {onApply && (
            <button
              type="button"
              onClick={onApply}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                appliedLabel
                  ? 'bg-[#117A4B] text-white'
                  : 'bg-[#963B23] text-white hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {appliedLabel ? 'Applied to Shop!' : 'Use This Price'}
            </button>
          )}
        </div>

        {/* 1-Line Verdict Banner */}
        <div className={`rounded-xl border px-4 py-3 space-y-1 ${style.box}`}>
          <div className={`text-[11px] font-extrabold uppercase tracking-wider ${style.tag}`}>
            {badgeText}
          </div>
          <div className="text-sm sm:text-base font-bold">{verdict}</div>
        </div>

        {/* Likely Profit Range (Low to High) */}
        <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-4">
          <div className="text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">{bandLabel}</div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <div className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${amountColor}`}>
              {fmt(profitBand.mid)}
              <span className="text-sm font-semibold text-[#856A5C] dark:text-[#A89F96]">{bandSuffix}</span>
            </div>
            <div className="text-xs text-[#5E4539] dark:text-[#A89F96]">
              Range:{' '}
              <strong className="text-[#26150E] dark:text-[#F5F0EB]">{fmt(profitBand.low)}</strong> to{' '}
              <strong className="text-[#26150E] dark:text-[#F5F0EB]">{fmt(profitBand.high)}</strong>
            </div>
          </div>
          <div className="mt-3 relative h-2 rounded-full bg-[#E6CEBD] dark:bg-[#322C27] overflow-hidden">
            <div
              className={`absolute inset-y-0 left-[12%] right-[12%] rounded-full ${
                statusKey === 'bad_call' || isNegativeMid
                  ? 'bg-[#D9483B]/80'
                  : statusKey === 'risky'
                    ? 'bg-[#D97706]/80'
                    : 'bg-[#2E9E6B]/80'
              }`}
            />
            <div className="absolute top-0 bottom-0 left-1/2 w-1 -translate-x-1/2 bg-[#26150E] dark:bg-[#F5F0EB]" />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-[#856A5C] dark:text-[#A89F96]">
            <span>Worst: {fmt(profitBand.low)}</span>
            <span>Likely: {fmt(profitBand.mid)}</span>
            <span>Best: {fmt(profitBand.high)}</span>
          </div>
        </div>

        {/* 1 Actionable Takeaway */}
        <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF0E6] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] px-4 py-3 text-xs sm:text-sm text-[#26150E] dark:text-[#F5F0EB]">
          <Lightbulb className="h-4 w-4 text-[#963B23] dark:text-[#F97316] shrink-0 mt-0.5" />
          <span>
            <strong>Next step:</strong> {takeaway}
          </span>
        </div>
      </div>
    </div>
  );
}

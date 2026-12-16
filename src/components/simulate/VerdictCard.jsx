import { CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';

export function ConfidenceBadge({ confidence }) {
  const styles = {
    'Trained on Your Shop': 'bg-emerald-50 text-[#059669] border-emerald-200',
    Calibrating: 'bg-[#FAF9F6] text-[#8B3A2B] border-[#E7E2DA]',
    Estimate: 'bg-amber-50 text-[#D97706] border-amber-200',
    'Estimate (Low)': 'bg-rose-50 text-[#DC2626] border-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
        styles[confidence.badge] || styles.Estimate
      }`}
    >
      <Sparkles className="h-3.5 w-3.5" />
      Confidence: {confidence.badge}
    </span>
  );
}

const VERDICT_STYLES = {
  worth_trying: {
    box: 'bg-emerald-50/80 border-emerald-200 text-[#1C1917]',
    tag: 'text-[#059669]',
    defaultLabel: 'Worth Trying',
  },
  risky: {
    box: 'bg-amber-50/80 border-amber-300 text-amber-950',
    tag: 'text-[#D97706]',
    defaultLabel: 'Risky',
  },
  bad_call: {
    box: 'bg-rose-50 border-rose-300 text-rose-950',
    tag: 'text-[#DC2626]',
    defaultLabel: 'Bad Call',
  },
};

export function VerdictCard({
  confidence,
  verdict,
  takeaway,
  profitBand,
  verdictStatus,
  verdictLabel,
  bandLabel = 'Likely Daily Item Profit',
  bandSuffix = '/day',
  signedRange = false,
  onApply,
  appliedLabel = false,
}) {
  const statusKey =
    verdictStatus || (profitBand.mid >= 0 ? 'worth_trying' : 'bad_call');
  const style = VERDICT_STYLES[statusKey] || VERDICT_STYLES.worth_trying;
  const badgeText = verdictLabel || style.defaultLabel;
  const fmt = signedRange ? formatSignedINR : formatINR;

  const isNegativeMid = profitBand.mid < 0;
  const amountColor =
    statusKey === 'bad_call' || isNegativeMid
      ? 'text-[#DC2626]'
      : statusKey === 'risky'
        ? 'text-[#D97706]'
        : 'text-[#059669]';

  return (
    <div className="rounded-2xl bg-white border border-[#E7E2DA] overflow-hidden">
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ConfidenceBadge confidence={confidence} />
          {onApply && (
            <button
              type="button"
              onClick={onApply}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                appliedLabel
                  ? 'bg-[#059669] text-white'
                  : 'bg-[#8B3A2B] text-white hover:bg-[#732E21]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {appliedLabel ? 'Applied to Shop!' : 'Apply This Change'}
            </button>
          )}
        </div>

        {/* 1-Line Verdict Banner */}
        <div className={`rounded-xl border px-4 py-3 space-y-1 ${style.box}`}>
          <div className={`text-[11px] font-extrabold uppercase tracking-wider ${style.tag}`}>
            VERDICT: {badgeText}
          </div>
          <div className="text-sm sm:text-base font-bold">{verdict}</div>
        </div>

        {/* Likely Profit Range (Low to High) */}
        <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] p-4">
          <div className="text-xs font-semibold text-[#57534E]">{bandLabel}</div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <div className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${amountColor}`}>
              {fmt(profitBand.mid)}
              <span className="text-sm font-semibold text-[#78716C]">{bandSuffix}</span>
            </div>
            <div className="text-xs text-[#57534E]">
              Range: <strong className="text-[#1C1917]">{fmt(profitBand.low)}</strong> to{' '}
              <strong className="text-[#1C1917]">{fmt(profitBand.high)}</strong>
            </div>
          </div>
          <div className="mt-3 relative h-2 rounded-full bg-[#E7E2DA] overflow-hidden">
            <div
              className={`absolute inset-y-0 left-[12%] right-[12%] rounded-full ${
                statusKey === 'bad_call' || isNegativeMid
                  ? 'bg-[#DC2626]/70'
                  : statusKey === 'risky'
                    ? 'bg-[#D97706]/80'
                    : 'bg-[#059669]/80'
              }`}
            />
            <div className="absolute top-0 bottom-0 left-1/2 w-1 -translate-x-1/2 bg-[#1C1917]" />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-[#78716C]">
            <span>Low: {fmt(profitBand.low)}</span>
            <span>Likely: {fmt(profitBand.mid)}</span>
            <span>High: {fmt(profitBand.high)}</span>
          </div>
        </div>

        {/* 1 Actionable Takeaway */}
        <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] px-4 py-3 text-xs sm:text-sm text-[#1C1917]">
          <Lightbulb className="h-4 w-4 text-[#8B3A2B] shrink-0 mt-0.5" />
          <span>
            <strong>Next step:</strong> {takeaway}
          </span>
        </div>
      </div>
    </div>
  );
}

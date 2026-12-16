import { AlertTriangle } from 'lucide-react';
import { formatINR, formatSignedINR } from '../../utils/formatters.js';

export function ProfitAuditStrip({ audit, monthlyOverhead }) {
  return (
    <div className="space-y-3">
      {audit.belowCostItems.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-center gap-3 text-sm text-rose-900">
          <AlertTriangle className="h-5 w-5 text-[#DC2626] shrink-0" />
          <span>
            <strong>Loss Alert:</strong>{' '}
            {audit.belowCostItems.map((i) => i.name).join(', ')} costs more after spoilage than its selling price.
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E7E2DA]">
          <div className="text-xs font-semibold text-[#57534E]">Daily Till Cash</div>
          <div className="mt-1.5 text-3xl font-extrabold text-[#1C1917] tracking-tight">
            {formatINR(audit.dailySales)}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C]">{formatINR(audit.dailySales * 30)} / mo</div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E7E2DA]">
          <div className="text-xs font-semibold text-[#57534E]">Spoilage / Waste Cost</div>
          <div className="mt-1.5 text-3xl font-extrabold text-[#D97706] tracking-tight">
            {formatINR(audit.dailyWasteLoss)}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C]">{formatINR(audit.monthlyWasteLoss)} / mo</div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E7E2DA]">
          <div className="text-xs font-semibold text-[#57534E]">Daily Shop Bills</div>
          <div className="mt-1.5 text-3xl font-extrabold text-[#57534E] tracking-tight">
            {formatINR(audit.dailyOverhead)}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C]">{formatINR(monthlyOverhead)} / mo</div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E7E2DA]">
          <div className="text-xs font-semibold text-[#57534E]">Daily Take-Home Profit</div>
          <div
            className={`mt-1.5 text-3xl font-extrabold tracking-tight ${
              audit.dailyTakeHomeProfit >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
            }`}
          >
            {formatSignedINR(audit.dailyTakeHomeProfit)}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C]">
            {formatSignedINR(audit.monthlyTakeHomeProfit)} / mo
          </div>
        </div>
      </div>
    </div>
  );
}

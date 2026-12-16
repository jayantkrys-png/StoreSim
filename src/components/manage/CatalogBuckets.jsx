import {
  ArrowUpRight,
  Edit3,
  Flame,
  Gem,
  Lock,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { BUCKET_DETAILS } from '../../engine/unitEconomics.js';
import { formatINR } from '../../utils/formatters.js';

const BUCKET_THEME = {
  'Top Earners': {
    box: 'border-[#E7E2DA] bg-white',
    badge: 'bg-emerald-100 text-[#059669]',
    icon: TrendingUp,
    iconColor: 'text-[#059669]',
  },
  'Busy Traps': {
    box: 'border-[#E7E2DA] bg-white',
    badge: 'bg-amber-100 text-[#D97706]',
    icon: Flame,
    iconColor: 'text-[#D97706]',
  },
  'Hidden Gems': {
    box: 'border-[#E7E2DA] bg-white',
    badge: 'bg-[#F5EFE6] text-[#8B3A2B]',
    icon: Gem,
    iconColor: 'text-[#8B3A2B]',
  },
  'Dead Weight': {
    box: 'border-[#E7E2DA] bg-white',
    badge: 'bg-rose-100 text-[#DC2626]',
    icon: TrendingDown,
    iconColor: 'text-[#DC2626]',
  },
};

export function CatalogBuckets({
  audit,
  catalogCount,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onSimulateItem,
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#1C1917]">Product Audit</h2>
          <p className="text-xs text-[#57534E]">
            Middle mark: {audit.medianDailyUnits.toFixed(0)} units/day &{' '}
            {formatINR(audit.medianUnitMargin, 1)} profit/piece
          </p>
        </div>
        <button
          type="button"
          onClick={onAddItem}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B3A2B] px-4 py-2 text-xs font-bold text-white hover:bg-[#732E21]"
        >
          <Plus className="h-4 w-4" />
          Add Item
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.keys(BUCKET_DETAILS).map((key) => {
          const info = BUCKET_DETAILS[key];
          const theme = BUCKET_THEME[key];
          const Icon = theme.icon;
          const rows = audit.buckets[key] || [];

          return (
            <div key={key} className={`rounded-2xl border p-4 ${theme.box}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Icon className={`h-5 w-5 ${theme.iconColor}`} />
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1C1917]">{info.title}</h3>
                    <p className="text-[11px] text-[#78716C]">{info.tag}</p>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${theme.badge}`}>
                  {rows.length}
                </span>
              </div>

              <p className="text-xs text-[#57534E] bg-[#FAF9F6] border border-[#E7E2DA] rounded-xl px-3 py-1.5 mb-3">
                {info.tip}
              </p>

              {rows.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F6] border border-dashed border-[#E7E2DA] p-3 text-center text-xs text-[#78716C]">
                  No items here
                </div>
              ) : (
                <div className="space-y-2">
                  {rows.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#FAF9F6] p-3 border border-[#E7E2DA] flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-[#1C1917]">{item.name}</span>
                            {item.item_role === 'traffic_driver' && (
                              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-[#D97706]">
                                Crowd Puller
                              </span>
                            )}
                            {item.is_mrp_capped && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-white border border-[#E7E2DA] px-1.5 py-0.5 text-[10px] font-semibold text-[#57534E]">
                                <Lock className="h-2.5 w-2.5" /> MRP
                              </span>
                            )}
                            {item.daily_capacity && (
                              <span className="rounded-md bg-white border border-[#E7E2DA] px-1.5 py-0.5 text-[10px] font-semibold text-[#57534E]">
                                Cap {item.daily_capacity}/d
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-[#57534E]">
                            <span>Price: <strong className="text-[#1C1917]">{formatINR(item.selling_price)}</strong></span>
                            <span>Real Cost: <strong className="text-[#1C1917]">{formatINR(item.economics.effectiveCost, 1)}</strong></span>
                            <span className={item.economics.unitMargin <= 0 ? 'text-[#DC2626] font-bold' : 'text-[#059669] font-bold'}>
                              Profit: {formatINR(item.economics.unitMargin, 1)}/pc
                            </span>
                            <span>{item.baseline_daily_units}/day</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm font-extrabold text-[#1C1917]">
                            {formatINR(item.economics.dailyGrossProfit)}/d
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-[#E7E2DA]">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditItem(item)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#57534E] hover:bg-white"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                          {catalogCount > 2 && (
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSimulateItem(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E7E2DA] px-2.5 py-1 text-[11px] font-bold text-[#8B3A2B] hover:border-[#8B3A2B]"
                        >
                          Test What-If <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

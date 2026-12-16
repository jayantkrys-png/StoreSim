import { useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardCheck, Lightbulb, Plus } from 'lucide-react';
import { todayISO } from '../../utils/formatters.js';

const DAY_TYPES = [
  { id: 'weekday', label: 'Weekday' },
  { id: 'weekend', label: 'Weekend' },
  { id: 'festival', label: 'Festival' },
  { id: 'slow', label: 'Slow' },
];

const ALERT_STYLES = {
  red: {
    card: 'bg-[#FEF2F2] border-[#FECACA] dark:bg-[#2B1416] dark:border-[#EF4444]/50',
    badge: 'bg-white text-[#DC2626] border-[#FECACA] dark:bg-[#1E1B18] dark:text-[#F87171] dark:border-[#EF4444]/50',
    link: 'text-[#DC2626] hover:text-rose-800 dark:text-[#F87171] dark:hover:text-rose-300',
  },
  emerald: {
    card: 'bg-[#ECFDF5] border-[#A7F3D0] dark:bg-[#0D281E] dark:border-[#10B981]/50',
    badge: 'bg-white text-[#059669] border-[#A7F3D0] dark:bg-[#1E1B18] dark:text-[#34D399] dark:border-[#10B981]/50',
    link: 'text-[#059669] hover:text-emerald-800 dark:text-[#34D399] dark:hover:text-emerald-300',
  },
  amber: {
    card: 'bg-[#FFFBEB] border-[#FDE68A] dark:bg-[#2A1F10] dark:border-[#F59E0B]/50',
    badge: 'bg-white text-[#D97706] border-[#FDE68A] dark:bg-[#1E1B18] dark:text-[#FBBF24] dark:border-[#F59E0B]/50',
    link: 'text-[#D97706] hover:text-amber-800 dark:text-[#FBBF24] dark:hover:text-amber-300',
  },
};

export function DailyCloseCard({
  catalog,
  loggedDays,
  alerts = [],
  onSaveDailyLog,
  onClearExpiring,
  onOrderWinner,
  onOpenAudit,
}) {
  const [selectedId, setSelectedId] = useState(catalog[0]?.id || '');
  const selectedItem = catalog.find((i) => i.id === selectedId) || catalog[0];

  const [unitsSold, setUnitsSold] = useState(selectedItem?.baseline_daily_units ?? 10);
  const [unitsWasted, setUnitsWasted] = useState(0);
  const [cashOutStock, setCashOutStock] = useState(false);
  const [dayType, setDayType] = useState('weekday');
  const [savedNotice, setSavedNotice] = useState(false);

  function handleItemChange(id) {
    setSelectedId(id);
    const found = catalog.find((i) => i.id === id);
    if (found) {
      setUnitsSold(found.baseline_daily_units);
      setUnitsWasted(0);
      setCashOutStock(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!selectedItem) return;
    onSaveDailyLog({
      date: todayISO(),
      item_id: selectedItem.id,
      units_sold: Math.max(0, Number(unitsSold) || 0),
      units_wasted: Math.max(0, Number(unitsWasted) || 0),
      cash_out_stock: cashOutStock,
      day_type: dayType,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Bottom Left: Quick Daily Entry (30 sec) */}
      <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1E1B18] p-5 border border-[#E7E2DA] dark:border-[#322C27]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FFF7ED] dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] p-2 text-[#EA580C] dark:text-[#F97316]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
              Quick Daily Entry (30 sec)
            </h3>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-[#0D281E] px-3 py-1 text-xs font-bold text-[#059669] dark:text-[#34D399]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>

        {catalog.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D6CFC7] dark:border-[#3A332D] bg-[#FAF9F6] dark:bg-[#27231F] p-6 text-center space-y-3">
            <div className="text-sm font-bold text-[#1C1917] dark:text-[#F5F0EB]">
              No items added yet
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A89F96] max-w-sm mx-auto">
              Add your first 2–3 items in Items &amp; Profit or save today&apos;s sales to track real profit.
            </p>
            {onOpenAudit && (
              <button
                type="button"
                onClick={onOpenAudit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B3A2B] hover:bg-[#732E22] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Product
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#57534E] dark:text-[#A89F96] mb-1">
                  Item
                </label>
                <select
                  value={selectedItem?.id || ''}
                  onChange={(e) => handleItemChange(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E2DA] dark:border-[#3A332D] px-3 py-2 text-sm bg-white dark:bg-[#27231F] text-[#1C1917] dark:text-[#F5F0EB] focus:border-[#EA580C] dark:focus:border-[#F97316] focus:outline-none"
                >
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E] dark:text-[#A89F96] mb-1">
                  Day Type
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {DAY_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDayType(t.id)}
                      className={`rounded-xl py-2 text-xs font-bold border transition ${
                        dayType === t.id
                          ? 'bg-[#EA580C] dark:bg-[#F97316] text-white border-[#EA580C] dark:border-[#F97316]'
                          : 'bg-[#FAF9F6] dark:bg-[#27231F] text-[#57534E] dark:text-[#A89F96] border-[#E7E2DA] dark:border-[#3A332D] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-[#57534E] dark:text-[#A89F96] mb-1">
                  Sold Today
                </label>
                <div className="flex items-center rounded-xl border border-[#E7E2DA] dark:border-[#3A332D] bg-white dark:bg-[#27231F] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setUnitsSold((v) => Math.max(0, Number(v) - 1))}
                    className="px-3 py-2 bg-[#FAF9F6] dark:bg-[#1E1B18] font-bold text-[#1C1917] dark:text-[#F5F0EB] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27]"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={unitsSold}
                    onChange={(e) => setUnitsSold(e.target.value)}
                    className="w-full text-center py-2 text-sm font-bold bg-transparent text-[#1C1917] dark:text-[#F5F0EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setUnitsSold((v) => Number(v) + 1)}
                    className="px-3 py-2 bg-[#FAF9F6] dark:bg-[#1E1B18] font-bold text-[#1C1917] dark:text-[#F5F0EB] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E] dark:text-[#A89F96] mb-1">
                  Damaged / Spoiled
                </label>
                <div className="flex items-center rounded-xl border border-[#E7E2DA] dark:border-[#3A332D] bg-white dark:bg-[#27231F] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setUnitsWasted((v) => Math.max(0, Number(v) - 1))}
                    className="px-3 py-2 bg-[#FAF9F6] dark:bg-[#1E1B18] font-bold text-[#1C1917] dark:text-[#F5F0EB] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27]"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={unitsWasted}
                    onChange={(e) => setUnitsWasted(e.target.value)}
                    className="w-full text-center py-2 text-sm font-bold bg-transparent text-[#1C1917] dark:text-[#F5F0EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setUnitsWasted((v) => Number(v) + 1)}
                    className="px-3 py-2 bg-[#FAF9F6] dark:bg-[#1E1B18] font-bold text-[#1C1917] dark:text-[#F5F0EB] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27]"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="col-span-2 sm:col-span-1 flex items-center gap-2 rounded-xl border border-[#E7E2DA] dark:border-[#3A332D] bg-white dark:bg-[#27231F] px-3 py-2.5 cursor-pointer hover:bg-[#FAF9F6] dark:hover:bg-[#322C27]">
                <input
                  type="checkbox"
                  checked={cashOutStock}
                  onChange={(e) => setCashOutStock(e.target.checked)}
                  className="h-4 w-4 accent-[#EA580C] dark:accent-[#F97316]"
                />
                <span className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F0EB]">
                  Stock ran out
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#78716C] dark:text-[#A89F96]">
                {loggedDays} days saved
              </span>
              <button
                type="submit"
                className="rounded-xl bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] px-5 py-2 text-sm font-bold text-white transition"
              >
                Save Entry
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bottom Right: What to Do Today (Top 3 Ranked Alerts) */}
      <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1E1B18] p-5 border border-[#E7E2DA] dark:border-[#322C27] flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3.5">
            <Lightbulb className="h-4 w-4 text-[#EA580C] dark:text-[#F97316]" />
            <h3 className="text-base font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
              What to Do Today
            </h3>
          </div>

          <div className="space-y-2.5">
            {alerts.slice(0, 3).map((alert) => {
              const style = ALERT_STYLES[alert.tone] || ALERT_STYLES.amber;
              return (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${style.card}`}
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${style.badge}`}
                    >
                      {alert.badge}
                    </span>
                    <div className="mt-1 text-xs font-extrabold text-[#1C1917] dark:text-[#F5F0EB] truncate">
                      {alert.title}
                    </div>
                    <div className="text-[11px] text-[#57534E] dark:text-[#A89F96]">{alert.detail}</div>
                  </div>

                  {alert.actionType === 'clear' && (
                    <button
                      type="button"
                      onClick={() => onClearExpiring(alert.itemId, alert.units)}
                      className={`shrink-0 inline-flex items-center gap-1 text-xs font-extrabold ${style.link}`}
                    >
                      {alert.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {alert.actionType === 'order' && (
                    <button
                      type="button"
                      onClick={() => onOrderWinner(alert.itemId)}
                      className={`shrink-0 inline-flex items-center gap-1 text-xs font-extrabold ${style.link}`}
                    >
                      {alert.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {alert.actionType === 'open_audit' && onOpenAudit && (
                    <button
                      type="button"
                      onClick={onOpenAudit}
                      className={`shrink-0 inline-flex items-center gap-1 text-xs font-extrabold ${style.link}`}
                    >
                      {alert.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#EFEAE4] dark:border-[#322C27] text-[11px] font-medium text-[#78716C] dark:text-[#A89F96]">
          {loggedDays === 0
            ? 'Starting estimate • Save Day 1 to track real profit'
            : loggedDays === 1
              ? 'Based on 1 day of your sales'
              : `Based on ${loggedDays} days of your sales`}
        </div>
      </div>
    </div>
  );
}

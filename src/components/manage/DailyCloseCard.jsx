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
    card: 'bg-[#FCECE9] border-[#D9483B]/60 dark:bg-[#2B1416] dark:border-[#EF4444]/50',
    badge: 'bg-[#FDF8F3] text-[#B92B20] border-[#D9483B]/40 dark:bg-[#1E1B18] dark:text-[#F87171] dark:border-[#EF4444]/50',
    link: 'text-[#B92B20] hover:text-[#963B23] dark:text-[#F87171] dark:hover:text-rose-300',
  },
  emerald: {
    card: 'bg-[#EBF7F0] border-[#2E9E6B]/60 dark:bg-[#0D281E] dark:border-[#10B981]/50',
    badge: 'bg-[#FDF8F3] text-[#117A4B] border-[#2E9E6B]/40 dark:bg-[#1E1B18] dark:text-[#34D399] dark:border-[#10B981]/50',
    link: 'text-[#117A4B] hover:text-emerald-900 dark:text-[#34D399] dark:hover:text-emerald-300',
  },
  amber: {
    card: 'bg-[#FDF3DF] border-[#D97706]/50 dark:bg-[#2A1F10] dark:border-[#F59E0B]/50',
    badge: 'bg-[#FDF8F3] text-[#B45309] border-[#D97706]/40 dark:bg-[#1E1B18] dark:text-[#FBBF24] dark:border-[#F59E0B]/50',
    link: 'text-[#B45309] hover:text-amber-900 dark:text-[#FBBF24] dark:hover:text-amber-300',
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
      <div className="lg:col-span-7 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FADBC5]/70 dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-2 text-[#D9531E] dark:text-[#F97316]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              Quick Daily Entry (30 sec)
            </h3>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF7F0] dark:bg-[#0D281E] border border-[#2E9E6B]/40 px-3 py-1 text-xs font-bold text-[#117A4B] dark:text-[#34D399]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>

        {catalog.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] p-6 text-center space-y-3">
            <div className="text-sm font-bold text-[#26150E] dark:text-[#F5F0EB]">
              No items added yet
            </div>
            <p className="text-xs text-[#5E4539] dark:text-[#A89F96] max-w-sm mx-auto">
              Add your first 2–3 items in Items &amp; Profit or save today&apos;s sales to track real profit.
            </p>
            {onOpenAudit && (
              <button
                type="button"
                onClick={onOpenAudit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white transition"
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
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Item
                </label>
                <select
                  value={selectedItem?.id || ''}
                  onChange={(e) => handleItemChange(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] px-3 py-2 text-sm bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                >
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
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
                          ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                          : 'bg-[#FAF0E6] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] border-[#DFC4B0] dark:border-[#3A332D] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]'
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
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Sold Today
                </label>
                <div className="flex items-center rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setUnitsSold((v) => Math.max(0, Number(v) - 1))}
                    className="px-3 py-2 bg-[#F5E7DB] dark:bg-[#1E1B18] font-bold text-[#26150E] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={unitsSold}
                    onChange={(e) => setUnitsSold(e.target.value)}
                    className="w-full text-center py-2 text-sm font-bold bg-transparent text-[#26150E] dark:text-[#F5F0EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setUnitsSold((v) => Number(v) + 1)}
                    className="px-3 py-2 bg-[#F5E7DB] dark:bg-[#1E1B18] font-bold text-[#26150E] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Damaged / Spoiled
                </label>
                <div className="flex items-center rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setUnitsWasted((v) => Math.max(0, Number(v) - 1))}
                    className="px-3 py-2 bg-[#F5E7DB] dark:bg-[#1E1B18] font-bold text-[#26150E] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={unitsWasted}
                    onChange={(e) => setUnitsWasted(e.target.value)}
                    className="w-full text-center py-2 text-sm font-bold bg-transparent text-[#26150E] dark:text-[#F5F0EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setUnitsWasted((v) => Number(v) + 1)}
                    className="px-3 py-2 bg-[#F5E7DB] dark:bg-[#1E1B18] font-bold text-[#26150E] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="col-span-2 sm:col-span-1 flex items-center gap-2 rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] px-3 py-2.5 cursor-pointer hover:bg-[#FAECE0] dark:hover:bg-[#322C27]">
                <input
                  type="checkbox"
                  checked={cashOutStock}
                  onChange={(e) => setCashOutStock(e.target.checked)}
                  className="h-4 w-4 accent-[#D9531E] dark:accent-[#F97316]"
                />
                <span className="text-xs font-semibold text-[#26150E] dark:text-[#F5F0EB]">
                  Stock ran out
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#856A5C] dark:text-[#A89F96]">
                {loggedDays} days saved
              </span>
              <button
                type="submit"
                className="rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-5 py-2 text-sm font-bold text-white transition"
              >
                Save Entry
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bottom Right: What to Do Today (Top 3 Ranked Alerts) */}
      <div className="lg:col-span-5 rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] p-5 border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3.5">
            <Lightbulb className="h-4 w-4 text-[#D9531E] dark:text-[#F97316]" />
            <h3 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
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
                    <div className="mt-1 text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB] truncate">
                      {alert.title}
                    </div>
                    <div className="text-[11px] text-[#5E4539] dark:text-[#A89F96]">{alert.detail}</div>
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

        <div className="mt-4 pt-3 border-t border-[#EFE0D3] dark:border-[#322C27] text-[11px] font-medium text-[#856A5C] dark:text-[#A89F96]">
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

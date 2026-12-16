import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, FastForward, Sparkles } from 'lucide-react';
import { formatINR, todayISO } from '../../utils/formatters.js';

const DAY_TYPES = [
  { id: 'weekday', label: 'Weekday' },
  { id: 'weekend', label: 'Weekend' },
  { id: 'festival', label: 'Festival' },
  { id: 'slow', label: 'Slow' },
];

export function DailyCloseCard({
  catalog,
  decisionMemory,
  loggedDays,
  onSaveDailyLog,
  onSimulate14DaysPassed,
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

  const activeTests = decisionMemory.filter((d) => d.status === 'active');
  const completedTests = decisionMemory.filter((d) => d.status === 'completed');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* 30-Second Daily Close */}
      <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-[#E7E2DA]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] p-2 text-[#8B3A2B]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#1C1917]">30-Second Daily Close</h3>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-[#059669]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1">Item</label>
              <select
                value={selectedItem?.id || ''}
                onChange={(e) => handleItemChange(e.target.value)}
                className="w-full rounded-xl border border-[#E7E2DA] px-3 py-2 text-sm bg-white focus:border-[#8B3A2B] focus:outline-none"
              >
                {catalog.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1">Day Type</label>
              <div className="grid grid-cols-4 gap-1">
                {DAY_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDayType(t.id)}
                    className={`rounded-xl py-2 text-xs font-bold border transition ${
                      dayType === t.id
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#FAF9F6] text-[#57534E] border-[#E7E2DA] hover:bg-[#FFF7ED]'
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
              <label className="block text-xs font-semibold text-[#57534E] mb-1">Sold Today</label>
              <div className="flex items-center rounded-xl border border-[#E7E2DA] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setUnitsSold((v) => Math.max(0, Number(v) - 1))}
                  className="px-3 py-2 bg-[#FAF9F6] font-bold text-[#1C1917] hover:bg-[#F5EFE6]"
                >
                  −
                </button>
                <input
                  type="number"
                  min="0"
                  value={unitsSold}
                  onChange={(e) => setUnitsSold(e.target.value)}
                  className="w-full text-center py-2 text-sm font-bold focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setUnitsSold((v) => Number(v) + 1)}
                  className="px-3 py-2 bg-[#FAF9F6] font-bold text-[#1C1917] hover:bg-[#F5EFE6]"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1">Spoilage / Waste</label>
              <div className="flex items-center rounded-xl border border-[#E7E2DA] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setUnitsWasted((v) => Math.max(0, Number(v) - 1))}
                  className="px-3 py-2 bg-[#FAF9F6] font-bold text-[#1C1917] hover:bg-[#F5EFE6]"
                >
                  −
                </button>
                <input
                  type="number"
                  min="0"
                  value={unitsWasted}
                  onChange={(e) => setUnitsWasted(e.target.value)}
                  className="w-full text-center py-2 text-sm font-bold focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setUnitsWasted((v) => Number(v) + 1)}
                  className="px-3 py-2 bg-[#FAF9F6] font-bold text-[#1C1917] hover:bg-[#F5EFE6]"
                >
                  +
                </button>
              </div>
            </div>

            <label className="col-span-2 sm:col-span-1 flex items-center gap-2 rounded-xl border border-[#E7E2DA] px-3 py-2.5 cursor-pointer hover:bg-[#FAF9F6]">
              <input
                type="checkbox"
                checked={cashOutStock}
                onChange={(e) => setCashOutStock(e.target.checked)}
                className="h-4 w-4 accent-[#8B3A2B]"
              />
              <span className="text-xs font-semibold text-[#1C1917]">Stock ran out</span>
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[#78716C]">{loggedDays} days logged</span>
            <button
              type="submit"
              className="rounded-xl bg-[#8B3A2B] px-5 py-2 text-sm font-bold text-white hover:bg-[#732E21]"
            >
              Save Today
            </button>
          </div>
        </form>
      </div>

      {/* Recent Changes & Shop Learning */}
      <div className="lg:col-span-5 rounded-2xl bg-white p-5 border border-[#E7E2DA] flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-[#8B3A2B]" />
            <h3 className="text-base font-extrabold text-[#1C1917]">Shop Learning</h3>
          </div>

          {decisionMemory.length === 0 ? (
            <div className="rounded-xl bg-[#FAF9F6] border border-dashed border-[#E7E2DA] p-4 text-center text-xs text-[#78716C]">
              Apply a price change in What-If Simulator to track real 14-day results.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {activeTests.map((dm) => {
                const itemName = catalog.find((i) => i.id === dm.item_id)?.name || 'Item';
                return (
                  <div key={dm.id} className="rounded-xl border border-[#E7E2DA] bg-[#FAF9F6] p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1C1917]">
                      <span>{itemName}</span>
                      <span className="text-[#8B3A2B]">
                        {formatINR(dm.old_price)} → {formatINR(dm.new_price)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#78716C]">Since {dm.start_date}</span>
                      <button
                        type="button"
                        onClick={() => onSimulate14DaysPassed(dm.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#8B3A2B] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#732E21]"
                      >
                        <FastForward className="h-3 w-3" />
                        Simulate 14 Days Passed
                      </button>
                    </div>
                  </div>
                );
              })}

              {completedTests.map((dm) => {
                const itemName = catalog.find((i) => i.id === dm.item_id)?.name || 'Item';
                return (
                  <div key={dm.id} className="rounded-xl border border-[#E7E2DA] bg-emerald-50/50 p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1C1917]">
                      <span>{itemName}</span>
                      <span className="text-[#059669]">
                        {formatINR(dm.old_price)} → {formatINR(dm.new_price)} · Learned ✓
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#57534E]">
                      14-day avg: <strong>{Number(dm.actual_14d_units).toFixed(1)}/day</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

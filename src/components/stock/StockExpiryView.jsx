import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Package,
  Plus,
  Wallet,
} from 'lucide-react';
import { computeStockExpirySummary } from '../../engine/unitEconomics.js';
import { formatINR } from '../../utils/formatters.js';

const STATUS_BADGES = {
  expiring_soon: { label: 'Expiring Soon', cls: 'bg-rose-100 text-[#DC2626] border-rose-200' },
  watch_closely: { label: 'Watch Closely', cls: 'bg-amber-100 text-[#D97706] border-amber-200' },
  cash_locked: { label: 'Cash Stuck >60d', cls: 'bg-amber-100 text-[#D97706] border-amber-200' },
  healthy: { label: 'Healthy Stock', cls: 'bg-emerald-100 text-[#059669] border-emerald-200' },
};

export function StockExpiryView({ catalog, batchStock, onAddBatch, onClearBatch }) {
  const summary = computeStockExpirySummary(catalog, batchStock);
  const [showForm, setShowForm] = useState(false);
  const [itemId, setItemId] = useState(catalog[0]?.id || '');
  const [batchCode, setBatchCode] = useState('NEW-01');
  const [unitsOnHand, setUnitsOnHand] = useState(25);
  const [daysToExpiry, setDaysToExpiry] = useState(5);
  const [nonPerishable, setNonPerishable] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    const item = catalog.find((c) => c.id === itemId) || catalog[0];
    if (!item) return;
    onAddBatch({
      id: `b-${Date.now()}`,
      item_id: item.id,
      batch_code: batchCode.trim() || 'BATCH',
      units_on_hand: Math.max(1, Number(unitsOnHand) || 1),
      unit_cost: item.direct_cost,
      days_in_stock: 1,
      days_to_expiry: nonPerishable ? null : Math.max(1, Number(daysToExpiry) || 1),
      is_non_perishable: nonPerishable,
    });
    setShowForm(false);
  }

  return (
    <div className="space-y-6">
      {/* Top 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#E7E2DA] p-5">
          <div className="text-xs font-semibold text-[#57534E]">Total Stock Value</div>
          <div className="mt-1.5 text-3xl font-extrabold text-[#1C1917]">
            {formatINR(summary.totalStockValue)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E2DA] p-5">
          <div className="text-xs font-semibold text-[#57534E]">Expiring Within 7 Days</div>
          <div className={`mt-1.5 text-3xl font-extrabold ${summary.cashAtExpiryRisk > 0 ? 'text-[#DC2626]' : 'text-[#059669]'}`}>
            {formatINR(summary.cashAtExpiryRisk)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E2DA] p-5">
          <div className="text-xs font-semibold text-[#57534E]">Cash Stuck Over 60 Days</div>
          <div className={`mt-1.5 text-3xl font-extrabold ${summary.cashLockedOver60Days > 0 ? 'text-[#D97706]' : 'text-[#059669]'}`}>
            {formatINR(summary.cashLockedOver60Days)}
          </div>
        </div>
      </div>

      {/* Batch List Header + Add Batch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-[#1C1917]">Batch Stock & Shelf Age</h2>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B3A2B] px-4 py-2 text-xs font-bold text-white hover:bg-[#732E21]"
        >
          <Plus className="h-4 w-4" />
          Add Batch
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#E7E2DA] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Item</label>
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] bg-white px-3 py-2 text-xs font-semibold"
            >
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Batch Code</label>
            <input
              type="text"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">Units</label>
            <input
              type="number"
              min="1"
              value={unitsOnHand}
              onChange={(e) => setUnitsOnHand(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            {!nonPerishable && (
              <div className="flex-1">
                <label className="block text-xs font-semibold text-[#57534E] mb-1">Days Left</label>
                <input
                  type="number"
                  min="1"
                  value={daysToExpiry}
                  onChange={(e) => setDaysToExpiry(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E2DA] px-2.5 py-2 text-xs"
                />
              </div>
            )}
            <button
              type="submit"
              className="rounded-xl bg-[#8B3A2B] px-4 py-2 text-xs font-bold text-white hover:bg-[#732E21]"
            >
              Save
            </button>
          </div>
          <label className="sm:col-span-5 flex items-center gap-2 text-xs font-semibold text-[#57534E]">
            <input
              type="checkbox"
              checked={nonPerishable}
              onChange={(e) => setNonPerishable(e.target.checked)}
              className="h-4 w-4 accent-[#8B3A2B]"
            />
            Non-perishable (no expiry date)
          </label>
        </form>
      )}

      {/* Batch Cards */}
      <div className="space-y-3">
        {summary.enrichedBatches.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-[#E7E2DA] p-8 text-center text-sm text-[#78716C]">
            No batches logged yet. Click <strong>Add Batch</strong> to track expiry dates and shelf age.
          </div>
        ) : (
          summary.enrichedBatches.map((batch) => {
            const badge = STATUS_BADGES[batch.status];
            return (
              <div
                key={batch.id}
                className="rounded-2xl bg-white border border-[#E7E2DA] p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Package className="h-4 w-4 text-[#8B3A2B]" />
                    <span className="text-sm font-extrabold text-[#1C1917]">{batch.itemName}</span>
                    <span className="rounded-md bg-[#FAF9F6] border border-[#E7E2DA] px-2 py-0.5 text-[11px] font-bold text-[#57534E]">
                      {batch.batch_code}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
                    <span>
                      On hand: <strong className="text-[#1C1917]">{batch.units_on_hand} units</strong>
                    </span>
                    <span>
                      Cash tied up: <strong className="text-[#1C1917]">{formatINR(batch.stockValue)}</strong>
                    </span>
                    {batch.daysToExpiry !== null ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Expires in <strong>{batch.daysToExpiry} days</strong>
                        {batch.excessBeforeExpiry > 0 && (
                          <span className="text-[#DC2626] font-bold">
                            · ~{batch.excessBeforeExpiry} may spoil
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5" />
                        In shop for <strong>{batch.daysInStock} days</strong>
                      </span>
                    )}
                  </div>
                </div>

                {(batch.status === 'expiring_soon' || batch.status === 'cash_locked') && (
                  <button
                    type="button"
                    onClick={() => onClearBatch(batch.item_id, batch.units_on_hand)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] px-3.5 py-2 text-xs font-bold text-[#8B3A2B] hover:border-[#8B3A2B]"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Test Clearance Price
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

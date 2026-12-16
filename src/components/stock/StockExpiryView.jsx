import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  CREATE_NEW_ITEM_VALUE,
  buildBatchAndOptionalProduct,
  computeStockExpirySummary,
} from '../../engine/unitEconomics.js';
import { formatINR } from '../../utils/formatters.js';

function formatExpiryDate(daysToExpiry) {
  if (daysToExpiry === null || daysToExpiry === undefined) return 'Does not expire';
  const target = new Date();
  target.setDate(target.getDate() + Number(daysToExpiry));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(target);
}

export function StockExpiryView({
  catalog,
  batchStock,
  shopCategory = 'kirana',
  shopAvgWasteRate = null,
  shopLoggedDays = 0,
  initialShowForm = false,
  onAddBatch,
  onClearBatch,
  onMakeCombo,
  onTestPrice,
}) {
  const summary = computeStockExpirySummary(catalog, batchStock);
  const [filterTab, setFilterTab] = useState('all');
  const [showForm, setShowForm] = useState(initialShowForm);
  const [itemId, setItemId] = useState(catalog[0]?.id || CREATE_NEW_ITEM_VALUE);
  const [newItemName, setNewItemName] = useState('');
  const [newBuyingCost, setNewBuyingCost] = useState('');
  const [newSellingPrice, setNewSellingPrice] = useState('');
  const [batchCode, setBatchCode] = useState('NEW-01');
  const [unitsOnHand, setUnitsOnHand] = useState(25);
  const [daysToExpiry, setDaysToExpiry] = useState(5);
  const [nonPerishable, setNonPerishable] = useState(false);

  const selectedItemId =
    catalog.length === 0
      ? CREATE_NEW_ITEM_VALUE
      : itemId === CREATE_NEW_ITEM_VALUE || catalog.some((c) => c.id === itemId)
        ? itemId
        : catalog[0].id;
  const isCreatingNew =
    catalog.length === 0 || selectedItemId === CREATE_NEW_ITEM_VALUE;

  const candidatePayload = buildBatchAndOptionalProduct({
    existingCatalog: catalog,
    selectedItemId,
    newItemName,
    buyingCost: newBuyingCost,
    sellingPrice: newSellingPrice,
    batchCode,
    unitsOnHand,
    daysToExpiry,
    nonPerishable,
    shopCategory,
    shopAvgWasteRate,
    shopLoggedDays,
  });

  const allBatches = summary.enrichedBatches;
  const expiringBatches = summary.expiringSoon;
  const noExpiryBatches = allBatches.filter((b) => b.isNonPerishable);
  const healthyStockBatches = allBatches.filter(
    (b) => b.status === 'healthy' || b.status === 'watch_closely'
  );

  const healthyUnits = healthyStockBatches.reduce((sum, b) => sum + b.units_on_hand, 0);

  const visibleBatches =
    filterTab === 'expiring'
      ? expiringBatches
      : filterTab === 'healthy'
        ? healthyStockBatches
        : filterTab === 'no_expiry'
          ? noExpiryBatches
          : allBatches;

  const filterPills = [
    { id: 'all', label: `All Batches (${allBatches.length})` },
    { id: 'expiring', label: `Expiring Soon (${expiringBatches.length})` },
    { id: 'healthy', label: `Good Stock (${healthyStockBatches.length})` },
    { id: 'no_expiry', label: `No Expiry (${noExpiryBatches.length})` },
  ];

  const hasExpiringUrgent = expiringBatches.length > 0;
  const hasCashStuckUrgent = !hasExpiringUrgent && summary.cashLocked.length > 0;
  const urgentItems = hasExpiringUrgent ? expiringBatches : summary.cashLocked;

  function handleSubmit(e) {
    e.preventDefault();
    const payload = buildBatchAndOptionalProduct({
      existingCatalog: catalog,
      selectedItemId,
      newItemName,
      buyingCost: newBuyingCost,
      sellingPrice: newSellingPrice,
      batchCode,
      unitsOnHand,
      daysToExpiry,
      nonPerishable,
      shopCategory,
      shopAvgWasteRate,
      shopLoggedDays,
    });
    if (!payload.valid || !payload.newBatch) return;

    onAddBatch(payload.newBatch, payload.newItem);
    if (payload.newItem) {
      setItemId(payload.newItem.id);
    }
    setNewItemName('');
    setNewBuyingCost('');
    setNewSellingPrice('');
    setShowForm(false);
  }

  function getExpiryPill(batch) {
    if (batch.isNonPerishable) {
      if (batch.daysInStock > 60) {
        return {
          text: `In shop ${batch.daysInStock}d`,
          cls: 'bg-[#FDF3DF] text-[#B45309] dark:bg-[#2A1F10] dark:text-[#FBBF24]',
          sub: 'Slow moving',
        };
      }
      return {
        text: 'No expiry',
        cls: 'bg-[#FAF0E6] text-[#5E4539] border border-[#DFC4B0] dark:bg-[#27231F] dark:text-[#A89F96] dark:border-[#3A332D]',
        sub: `In shop ${batch.daysInStock}d`,
      };
    }

    if (batch.daysToExpiry <= 3) {
      return {
        text: `${batch.daysToExpiry} days left`,
        cls: 'bg-[#FCECE9] text-[#B92B20] dark:bg-[#2B1416] dark:text-[#F87171]',
        sub: formatExpiryDate(batch.daysToExpiry),
      };
    }
    if (batch.daysToExpiry <= 7) {
      return {
        text: `${batch.daysToExpiry} days left`,
        cls: 'bg-[#FDF3DF] text-[#B45309] dark:bg-[#2A1F10] dark:text-[#FBBF24]',
        sub: formatExpiryDate(batch.daysToExpiry),
      };
    }
    return {
      text: `${batch.daysToExpiry} days left`,
      cls: 'bg-[#EBF7F0] text-[#117A4B] dark:bg-[#0D281E] dark:text-[#34D399]',
      sub: formatExpiryDate(batch.daysToExpiry),
    };
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#26150E] dark:text-[#F5F0EB] tracking-tight">
            Stock &amp; Expiry
          </h1>
          <p className="text-xs sm:text-sm text-[#5E4539] dark:text-[#A89F96] mt-0.5">
            Check what is expiring soon and how much money is tied up in your stock.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white transition"
        >
          <Plus className="h-4 w-4" />
          Add Stock Batch
        </button>
      </div>

      {/* Filter Pill Row */}
      <div className="flex flex-wrap gap-2">
        {filterPills.map((pill) => {
          const active = filterTab === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilterTab(pill.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                active
                  ? 'bg-[#D9531E] dark:bg-[#F97316] text-white border-[#D9531E] dark:border-[#F97316]'
                  : 'bg-[#FDF8F3] dark:bg-[#1E1B18] text-[#5E4539] dark:text-[#A89F96] border-[#E6CEBD] dark:border-[#322C27] hover:bg-[#FAF0E6] dark:hover:bg-[#27231F]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
              Item
            </label>
            {catalog.length === 0 ? (
              <input
                type="text"
                placeholder="Type item name (e.g., Basmati Rice 5kg)"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs font-semibold focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              />
            ) : (
              <select
                value={selectedItemId}
                onChange={(e) => setItemId(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs font-semibold focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={CREATE_NEW_ITEM_VALUE}>+ Add New Item...</option>
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
              Lot / Batch Name
            </label>
            <input
              type="text"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
              Units
            </label>
            <input
              type="number"
              min="1"
              value={unitsOnHand}
              onChange={(e) => setUnitsOnHand(e.target.value)}
              className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
            />
          </div>

          {!nonPerishable ? (
            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Days Left
              </label>
              <input
                type="number"
                min="1"
                value={daysToExpiry}
                onChange={(e) => setDaysToExpiry(e.target.value)}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-2.5 py-2 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>
          ) : (
            <div className="hidden sm:block" />
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!candidatePayload.valid}
              className="w-full sm:w-auto rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white disabled:opacity-45 disabled:cursor-not-allowed transition"
            >
              Save
            </button>
          </div>

          {isCreatingNew && (
            <div className="sm:col-span-6 grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EFE0D3] dark:border-[#322C27]">
              {catalog.length > 0 && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                    New Item Name
                  </label>
                  <input
                    type="text"
                    placeholder="Type item name (e.g., Basmati Rice 5kg)"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs font-semibold focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Buying Cost (₹/unit)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="e.g., 420"
                  value={newBuyingCost}
                  onChange={(e) => setNewBuyingCost(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Selling Price (₹/unit)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  placeholder="e.g., 520"
                  value={newSellingPrice}
                  onChange={(e) => setNewSellingPrice(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>
            </div>
          )}

          <label className="sm:col-span-6 flex items-center gap-2 text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">
            <input
              type="checkbox"
              checked={nonPerishable}
              onChange={(e) => setNonPerishable(e.target.checked)}
              className="h-4 w-4 accent-[#D9531E] dark:accent-[#F97316]"
            />
            Does not expire
          </label>
        </form>
      )}

      {/* Top 3-Card Summary Strip with Urgency Hierarchy */}
      <div className="grid grid-cols-1 md:grid-cols-[1.6fr_1fr_1fr] gap-4 items-stretch">
        {/* Left: Wider Prominent Warm Terracotta-Rose Alert Card */}
        {hasExpiringUrgent || hasCashStuckUrgent ? (
          <div className="rounded-2xl bg-[#FCECE9] border border-[#D9483B] dark:bg-[#2B1416] dark:border-[#EF4444]/50 shadow-[0_4px_16px_rgba(94,52,28,0.05)] p-5 flex flex-col justify-between space-y-2.5">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#B92B20] dark:text-[#F87171]">
                {hasExpiringUrgent
                  ? '⚠ URGENT: EXPIRING THIS WEEK'
                  : '⚠ URGENT: SITTING UNSOLD (60+ DAYS)'}
              </div>
              <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                {hasExpiringUrgent
                  ? `${formatINR(summary.cashAtExpiryRisk)} at Risk`
                  : `${formatINR(summary.cashLockedOver60Days)} Tied Up`}
                <span className="ml-2 text-sm font-bold text-[#B92B20] dark:text-[#F87171]">
                  · {urgentItems.length} {urgentItems.length === 1 ? 'Batch' : 'Batches'}
                </span>
              </div>

              <ul className="mt-2 space-y-1 text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">
                {urgentItems.slice(0, 3).map((b) => (
                  <li key={b.id}>
                    • {b.units_on_hand} units {b.itemName} ·{' '}
                    {hasExpiringUrgent ? `${b.daysToExpiry} days left` : `In shop ${b.daysInStock}d`}
                  </li>
                ))}
              </ul>
            </div>
            <div className="text-xs font-bold text-[#B92B20] dark:text-[#F87171]">
              Discount or bundle soon so you don&apos;t lose money.
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#EBF7F0] border border-[#2E9E6B] dark:bg-[#0D281E] dark:border-[#10B981]/50 shadow-[0_4px_16px_rgba(94,52,28,0.05)] p-5 flex flex-col justify-between">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#117A4B] dark:text-[#34D399]">
                ✓ NOTHING URGENT
              </div>
              <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                ₹0 at Risk
              </div>
              <p className="mt-1.5 text-xs text-[#117A4B] dark:text-[#34D399]">
                No batches expiring this week or sitting unsold over 60 days.
              </p>
            </div>
          </div>
        )}

        {/* Middle: Compact Card */}
        <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">Good Stock</div>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              {healthyUnits} units
            </div>
          </div>
          <div className="mt-2 text-xs text-[#856A5C] dark:text-[#A89F96]">
            {healthyStockBatches.length} {healthyStockBatches.length === 1 ? 'batch' : 'batches'} • Selling normally
          </div>
        </div>

        {/* Right: Compact Card */}
        <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">
              Money Tied Up in Stock
            </div>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              {formatINR(summary.totalStockValue)}
            </div>
          </div>
          <div className="mt-2 text-xs text-[#856A5C] dark:text-[#A89F96]">
            Total value of stock on hand
          </div>
        </div>
      </div>

      {/* Single Clean Table Card: Stock & Expiry List */}
      <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] shadow-[0_4px_16px_rgba(94,52,28,0.05)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE0D3] dark:border-[#322C27] flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Stock Batches</h2>
          <span className="text-xs text-[#856A5C] dark:text-[#A89F96]">{visibleBatches.length} batches</span>
        </div>

        {visibleBatches.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#856A5C] dark:text-[#A89F96]">
            No batches match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6CEBD] dark:border-[#3A332D] bg-[#F5E7DB] dark:bg-[#27231F] text-[11px] font-bold uppercase tracking-wider text-[#5E4539] dark:text-[#A89F96]">
                  <th className="py-3 px-4">Item &amp; Batch</th>
                  <th className="py-3 px-4">Units Left</th>
                  <th className="py-3 px-4">Expiry</th>
                  <th className="py-3 px-4">Stock Value</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE0D3] dark:divide-[#322C27] text-sm">
                {visibleBatches.map((batch) => {
                  const expiryPill = getExpiryPill(batch);
                  const isUrgent =
                    batch.status === 'expiring_soon' || batch.status === 'cash_locked';

                  return (
                    <tr
                      key={batch.id}
                      className="hover:bg-[#FAF0E6] dark:hover:bg-[#27231F]/70 transition"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#26150E] dark:text-[#F5F0EB]">
                          {batch.itemName}
                        </div>
                        <div className="text-[11px] font-semibold text-[#856A5C] dark:text-[#A89F96] mt-0.5">
                          Batch {batch.batch_code}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-[#26150E] dark:text-[#F5F0EB]">
                        {batch.units_on_hand} units
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${expiryPill.cls}`}
                        >
                          {expiryPill.text}
                        </span>
                        <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96] mt-0.5">
                          {expiryPill.sub}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                          {formatINR(batch.stockValue)} total
                        </div>
                        <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                          ({formatINR(batch.unit_cost, batch.unit_cost % 1 ? 1 : 0)}/unit)
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {isUrgent ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onClearBatch(batch.item_id, batch.units_on_hand)}
                              className="rounded-lg bg-[#D9531E] hover:bg-[#B8451F] dark:bg-[#F97316] dark:hover:bg-[#EA580C] px-3 py-1.5 text-xs font-bold text-white transition"
                            >
                              Discount
                            </button>
                            <button
                              type="button"
                              onClick={() => onMakeCombo(batch.item_id)}
                              className="rounded-lg border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] px-3 py-1.5 text-xs font-bold text-[#8A361F] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27] transition"
                            >
                              Make Combo
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onTestPrice(batch.item_id)}
                            className="rounded-lg border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] px-3 py-1.5 text-xs font-bold text-[#8A361F] dark:text-[#F5F0EB] hover:bg-[#FAECE0] dark:hover:bg-[#322C27] transition"
                          >
                            Try Price
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

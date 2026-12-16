import { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, MoreVertical, Plus } from 'lucide-react';
import { formatINR } from '../../utils/formatters.js';

const PRIORITY_BUCKETS = [
  {
    key: 'Top Earners',
    title: 'Best Sellers',
    renewLabel: 'Order First',
    tag: 'Sells fast & makes good profit',
    tinyTag: '✨ Best Seller',
    cardCls: 'bg-[#ECFDF5]/60 border-[#A7F3D0] dark:bg-[#0D281E] dark:border-[#10B981]/50',
    pillCls: 'bg-emerald-100 text-[#059669] dark:bg-[#10B981]/20 dark:text-[#34D399]',
  },
  {
    key: 'Hidden Gems',
    title: 'Good Profit',
    renewLabel: 'Promote More',
    tag: 'High profit per piece • Keep visible',
    tinyTag: '💎 Good Profit',
    cardCls: 'bg-teal-50/60 border-teal-200 dark:bg-[#0D2626] dark:border-[#14B8A6]/50',
    pillCls: 'bg-teal-100 text-teal-800 dark:bg-[#14B8A6]/20 dark:text-[#2DD4BF]',
  },
  {
    key: 'Busy Traps',
    title: 'Low Profit',
    renewLabel: 'Fix Price',
    tag: 'Sells fast, leaves very little profit',
    tinyTag: '⚠ Low Profit',
    cardCls: 'bg-[#FFFBEB]/70 border-[#FDE68A] dark:bg-[#2A1F10] dark:border-[#F59E0B]/50',
    pillCls: 'bg-amber-100 text-[#D97706] dark:bg-[#F59E0B]/20 dark:text-[#FBBF24]',
  },
  {
    key: 'Dead Weight',
    title: 'Slow & Low Profit',
    renewLabel: 'Stop Ordering',
    tag: 'Sells slowly & makes little profit',
    tinyTag: '⏸ Slow & Low Profit',
    cardCls: 'bg-[#FEF2F2]/70 border-[#FECACA] dark:bg-[#2B1416] dark:border-[#EF4444]/50',
    pillCls: 'bg-rose-100 text-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#F87171]',
  },
];

const BUCKET_META_MAP = Object.fromEntries(PRIORITY_BUCKETS.map((b) => [b.key, b]));

export function CatalogBuckets({
  shopContext,
  catalog = [],
  dailyLogs = [],
  audit,
  batchStock = [],
  catalogCount,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onSimulateItem,
}) {
  const [filterBucket, setFilterBucket] = useState('All');
  const [openMenuId, setOpenMenuId] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportToast, setExportToast] = useState('');

  async function handleExportExcel() {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { exportShopExcel } = await import('../../utils/exportShopExcel.ts');
      const result = await exportShopExcel({
        shopContext,
        catalog,
        dailyLogs,
        batchStock,
      });
      const sheetWord = result.monthSheetCount === 1 ? 'monthly sheet' : 'monthly sheets';
      setExportToast(
        `Excel downloaded — ${result.monthSheetCount} ${sheetWord} + item profit list included`
      );
      setTimeout(() => setExportToast(''), 4000);
    } finally {
      setIsExporting(false);
    }
  }

  const stockByItemId = new Map();
  (batchStock || []).forEach((b) => {
    stockByItemId.set(b.item_id, (stockByItemId.get(b.item_id) || 0) + (Number(b.units_on_hand) || 0));
  });

  const allItems = audit.itemsWithBuckets || [];
  const visibleItems =
    filterBucket === 'All'
      ? allItems
      : allItems.filter((item) => item.bucket === filterBucket);

  const filterPills = [
    { id: 'All', label: `All Items (${allItems.length})` },
    { id: 'Top Earners', label: `Best Sellers (${audit.buckets['Top Earners']?.length || 0})` },
    { id: 'Busy Traps', label: `Low Profit (${audit.buckets['Busy Traps']?.length || 0})` },
    { id: 'Hidden Gems', label: `Good Profit (${audit.buckets['Hidden Gems']?.length || 0})` },
    { id: 'Dead Weight', label: `Slow & Low Profit (${audit.buckets['Dead Weight']?.length || 0})` },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C1917] dark:text-[#F5F0EB] tracking-tight">
            Items &amp; Profit
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A89F96] mt-0.5">
            See which items make real money, which need a price fix, and what to order next.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CFC7] dark:border-[#3A332D] bg-white dark:bg-[#27231F] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27] px-3.5 py-2 text-xs font-bold text-[#1C1917] dark:text-[#F5F0EB] transition disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#059669] dark:text-[#34D399]" />
            {isExporting ? 'Preparing...' : 'Download Excel'}
          </button>

          <button
            type="button"
            onClick={onAddItem}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B3A2B] hover:bg-[#732E22] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white transition"
          >
            <Plus className="h-4 w-4" />
            Add Item
          </button>
        </div>
      </div>

      {exportToast && (
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] dark:border-[#10B981]/50 dark:bg-[#0D281E] px-4 py-2.5 flex items-center gap-2 text-xs font-bold text-[#059669] dark:text-[#34D399]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{exportToast}</span>
        </div>
      )}

      {/* Filter Pill Row */}
      <div className="flex flex-wrap gap-2">
        {filterPills.map((pill) => {
          const active = filterBucket === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilterBucket(pill.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                active
                  ? 'bg-[#EA580C] dark:bg-[#F97316] text-white border-[#EA580C] dark:border-[#F97316]'
                  : 'bg-white dark:bg-[#1E1B18] text-[#57534E] dark:text-[#A89F96] border-[#E7E2DA] dark:border-[#322C27] hover:bg-[#FFF7ED] dark:hover:bg-[#27231F]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* 4 Horizontal Bucket Summary Cards (Strict Order Priority) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PRIORITY_BUCKETS.map((b) => {
          const count = audit.buckets[b.key]?.length || 0;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setFilterBucket((prev) => (prev === b.key ? 'All' : b.key))}
              className={`rounded-2xl border p-4 text-left transition hover:shadow-2xs ${b.cardCls}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                  {b.title}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${b.pillCls}`}>
                  {b.renewLabel}
                </span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
                {count} {count === 1 ? 'item' : 'items'}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#57534E] dark:text-[#A89F96]">
                {b.tag}
              </div>
            </button>
          );
        })}
      </div>

      {/* Single Clean Card: Items & Profit List */}
      <div className="rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E7E2DA] dark:border-[#322C27] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFEAE4] dark:border-[#322C27] flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#1C1917] dark:text-[#F5F0EB]">
            Items &amp; Profit List
          </h2>
          <span className="text-xs text-[#78716C] dark:text-[#A89F96]">{visibleItems.length} shown</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFEAE4] dark:border-[#3A332D] bg-[#FAF9F6] dark:bg-[#27231F] text-[11px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A89F96]">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Real Cost</th>
                <th className="py-3 px-4">Profit per Piece</th>
                <th className="py-3 px-4">Stock Left</th>
                <th className="py-3 px-4">What to Do</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE4] dark:divide-[#322C27] text-sm">
              {visibleItems.map((item) => {
                const meta = BUCKET_META_MAP[item.bucket] || PRIORITY_BUCKETS[0];
                const stockUnits =
                  stockByItemId.get(item.id) ??
                  Math.max(5, Math.round((Number(item.baseline_daily_units) || 1) * 3));
                const runwayDays = Math.max(
                  1,
                  Math.round(stockUnits / Math.max(0.5, Number(item.baseline_daily_units) || 1))
                );
                const unitMargin = item.economics.unitMargin;
                const marginPct = Math.round(item.economics.marginPct);

                return (
                  <tr
                    key={item.id}
                    className="hover:bg-[#FAF9F6]/70 dark:hover:bg-[#27231F]/70 transition"
                  >
                    {/* 1. Item */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#1C1917] dark:text-[#F5F0EB]">{item.name}</div>
                      <div className="text-[11px] font-semibold text-[#78716C] dark:text-[#A89F96] mt-0.5">
                        {meta.tinyTag}
                      </div>
                    </td>

                    {/* 2. Real Cost */}
                    <td className="py-3.5 px-4 font-bold text-[#1C1917] dark:text-[#F5F0EB]">
                      {formatINR(item.economics.effectiveCost, 1)}
                    </td>

                    {/* 3. Profit per Piece */}
                    <td className="py-3.5 px-4">
                      <div
                        className={`font-extrabold ${
                          unitMargin >= 0
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#DC2626] dark:text-[#F87171]'
                        }`}
                      >
                        {unitMargin >= 0 ? '+' : ''}
                        {formatINR(unitMargin, 1)}
                      </div>
                      <div className="text-[11px] text-[#78716C] dark:text-[#A89F96]">
                        {marginPct}% profit
                      </div>
                    </td>

                    {/* 4. Stock Left */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#1C1917] dark:text-[#F5F0EB]">
                        {stockUnits} left
                      </div>
                      <div className="text-[11px] text-[#78716C] dark:text-[#A89F96]">
                        (~{runwayDays} days left)
                      </div>
                    </td>

                    {/* 5. What to Do */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.pillCls}`}
                      >
                        {meta.renewLabel}
                      </span>
                    </td>

                    {/* 6. Action */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5 relative">
                        <button
                          type="button"
                          onClick={() => onSimulateItem(item.id)}
                          className="rounded-lg border border-[#D6CFC7] dark:border-[#3A332D] bg-white dark:bg-[#27231F] px-3 py-1.5 text-xs font-bold text-[#1C1917] dark:text-[#F5F0EB] hover:border-[#EA580C] dark:hover:border-[#F97316] hover:text-[#C2410C] dark:hover:text-[#F97316] transition"
                        >
                          Try Price
                        </button>

                        <button
                          type="button"
                          aria-label={`More actions for ${item.name}`}
                          onClick={() => setOpenMenuId((prev) => (prev === item.id ? null : item.id))}
                          className="rounded-lg p-1.5 text-[#78716C] dark:text-[#A89F96] hover:bg-[#FAF9F6] dark:hover:bg-[#27231F] hover:text-[#1C1917] dark:hover:text-[#F5F0EB]"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {openMenuId === item.id && (
                          <div className="absolute right-0 top-9 z-20 w-28 rounded-xl bg-white dark:bg-[#27231F] border border-[#E7E2DA] dark:border-[#3A332D] shadow-md py-1 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onEditItem(item);
                              }}
                              className="w-full px-3 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#F5F0EB] hover:bg-[#FAF9F6] dark:hover:bg-[#322C27]"
                            >
                              Edit Item
                            </button>
                            {catalogCount > 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDeleteItem(item.id);
                                }}
                                className="w-full px-3 py-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:bg-rose-50 dark:hover:bg-[#2B1416]"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

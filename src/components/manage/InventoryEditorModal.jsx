import { useState } from 'react';
import { PackagePlus, Sparkles, X } from 'lucide-react';
import { inferItemProfile } from '../../utils/inferItemProfile.ts';

export function InventoryEditorModal({
  item,
  shopContext,
  batchStock = [],
  loggedDays = 0,
  shopAvgWasteRatePct = null,
  onSave,
  onClose,
}) {
  const isEdit = Boolean(item);
  const [form, setForm] = useState(
    item
      ? { ...item }
      : {
          id: '',
          name: '',
          selling_price: 100,
          direct_cost: 75,
          baseline_daily_units: 15,
          item_role: 'core',
          is_mrp_capped: false,
          mrp: '',
          daily_capacity: '',
          is_festival_special: false,
          is_loose_item: false,
          branded_equivalent_price: '',
        }
  );
  const [touchedFlags, setTouchedFlags] = useState({ mrp: isEdit, loose: isEdit });

  const itemBatch = item
    ? (batchStock || []).find((b) => b.item_id === item.id) || null
    : null;

  const inferred = inferItemProfile({
    itemName: form.name,
    shopCategory: shopContext?.shop_type,
    batchShelfLifeDays:
      itemBatch && itemBatch.days_to_expiry !== null && itemBatch.days_to_expiry !== undefined
        ? Number(itemBatch.days_to_expiry)
        : null,
    isNonPerishableBatch: Boolean(itemBatch?.is_non_perishable),
    shopAvgWasteRate: shopAvgWasteRatePct,
    shopLoggedDays: loggedDays,
  });

  const effectiveIsMrp = touchedFlags.mrp ? Boolean(form.is_mrp_capped) : inferred.hasMrp;
  const effectiveIsLoose = touchedFlags.loose ? Boolean(form.is_loose_item) : inferred.isLooseItem;

  function handleSubmit(e) {
    e.preventDefault();
    const p = Math.max(1, Number(form.selling_price) || 1);
    onSave({
      id: form.id || `item-${Date.now()}`,
      name: form.name.trim(),
      selling_price: p,
      direct_cost: Math.max(0, Number(form.direct_cost) || 0),
      spoilage_rate: inferred.estimatedSpoilageRate / 100,
      baseline_daily_units: Math.max(0, Number(form.baseline_daily_units) || 0),
      item_role: form.item_role,
      is_mrp_capped: effectiveIsMrp,
      mrp: effectiveIsMrp ? Number(form.mrp) || p : null,
      daily_capacity: form.daily_capacity ? Math.max(1, Number(form.daily_capacity)) : null,
      is_festival_special: Boolean(form.is_festival_special),
      is_loose_item: effectiveIsLoose,
      branded_equivalent_price: effectiveIsLoose
        ? Number(form.branded_equivalent_price) > 0
          ? Number(form.branded_equivalent_price)
          : Math.round(p * 1.15)
        : null,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#26150E]/45 dark:bg-black/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-[#FBF2EA] dark:bg-[#1E1B18] p-6 shadow-xl border border-[#E6CEBD] dark:border-[#322C27] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E6CEBD] dark:border-[#322C27]">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-[#FDF8F3] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-2 text-[#963B23] dark:text-[#F97316]">
              <PackagePlus className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              {isEdit ? 'Edit Item' : 'Add Shop Item'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#856A5C] dark:text-[#A89F96] hover:bg-[#FAF0E6] dark:hover:bg-[#27231F]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
              Item Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Fresh Paneer (200g)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
            />
            {form.name.trim() && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#FADBC5]/70 dark:bg-[#2A1F10] border border-[#EABFA0] dark:border-[#F59E0B]/40 px-2.5 py-1 text-[11px] font-semibold text-[#9A3B1B] dark:text-[#FBBF24]">
                <Sparkles className="h-3 w-3 text-[#D9531E] dark:text-[#FBBF24] shrink-0" />
                <span>
                  Estimated waste: ~{inferred.estimatedSpoilageRate}% (updates automatically from your daily sales)
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Selling Price (₹)
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Buying Cost (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={form.direct_cost}
                onChange={(e) => setForm({ ...form, direct_cost: e.target.value })}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Usual Daily Sales
              </label>
              <input
                type="number"
                min="0"
                required
                value={form.baseline_daily_units}
                onChange={(e) => setForm({ ...form, baseline_daily_units: e.target.value })}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Type of Item
              </label>
              <select
                value={form.item_role}
                onChange={(e) => setForm({ ...form, item_role: e.target.value })}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              >
                <option value="traffic_driver">Crowd Puller (Atta, Milk, Snacks)</option>
                <option value="core">Everyday Main Item</option>
                <option value="specialty">Special / High-Trust Item</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                Daily Making Limit (Optional)
              </label>
              <input
                type="number"
                min="1"
                placeholder="Blank = no limit"
                value={form.daily_capacity ?? ''}
                onChange={(e) => setForm({ ...form, daily_capacity: e.target.value })}
                className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-[#E6CEBD] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#27231F] p-3 cursor-pointer">
              <span className="text-xs font-semibold text-[#26150E] dark:text-[#F5F0EB]">
                Printed MRP Limit
              </span>
              <input
                type="checkbox"
                checked={effectiveIsMrp}
                onChange={(e) => {
                  setTouchedFlags((prev) => ({ ...prev, mrp: true }));
                  setForm({ ...form, is_mrp_capped: e.target.checked });
                }}
                className="h-4 w-4 accent-[#D9531E] dark:accent-[#F97316]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-[#E6CEBD] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#27231F] p-3 cursor-pointer">
              <span className="text-xs font-semibold text-[#26150E] dark:text-[#F5F0EB]">
                Festival Special
              </span>
              <input
                type="checkbox"
                checked={Boolean(form.is_festival_special)}
                onChange={(e) => setForm({ ...form, is_festival_special: e.target.checked })}
                className="h-4 w-4 accent-[#D9531E] dark:accent-[#F97316]"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#E6CEBD] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#27231F] p-3 space-y-2.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-semibold text-[#26150E] dark:text-[#F5F0EB]">
                Loose / Unbranded Item
              </span>
              <input
                type="checkbox"
                checked={effectiveIsLoose}
                onChange={(e) => {
                  setTouchedFlags((prev) => ({ ...prev, loose: true }));
                  setForm({ ...form, is_loose_item: e.target.checked });
                }}
                className="h-4 w-4 accent-[#963B23] dark:accent-[#F97316]"
              />
            </label>
            {effectiveIsLoose && (
              <div>
                <label className="block text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Branded Pack Price Nearby (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder={`Default ~₹${Math.round((Number(form.selling_price) || 100) * 1.15)}`}
                  value={form.branded_equivalent_price ?? ''}
                  onChange={(e) =>
                    setForm({ ...form, branded_equivalent_price: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#1E1B18] text-[#26150E] dark:text-[#F5F0EB] px-3 py-1.5 text-sm"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] px-4 py-2 text-sm font-semibold text-[#8A361F] dark:text-[#A89F96] hover:bg-[#FAECE0] dark:hover:bg-[#322C27]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-5 py-2 text-sm font-bold text-white"
            >
              {isEdit ? 'Save Item' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

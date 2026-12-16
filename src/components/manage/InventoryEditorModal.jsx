import { useState } from 'react';
import { PackagePlus, X } from 'lucide-react';

export function InventoryEditorModal({ item, defaultSpoilage = 0.03, onSave, onClose }) {
  const isEdit = Boolean(item);
  const [form, setForm] = useState(
    item
      ? {
          ...item,
          spoilage_pct: Math.round((Number(item.spoilage_rate) || 0) * 100),
        }
      : {
          id: '',
          name: '',
          selling_price: 100,
          direct_cost: 75,
          spoilage_pct: Math.round(defaultSpoilage * 100),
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

  function handleSubmit(e) {
    e.preventDefault();
    const p = Math.max(1, Number(form.selling_price) || 1);
    const isLoose = Boolean(form.is_loose_item);
    onSave({
      id: form.id || `item-${Date.now()}`,
      name: form.name.trim(),
      selling_price: p,
      direct_cost: Math.max(0, Number(form.direct_cost) || 0),
      spoilage_rate: Math.min(0.8, Math.max(0, (Number(form.spoilage_pct) || 0) / 100)),
      baseline_daily_units: Math.max(0, Number(form.baseline_daily_units) || 0),
      item_role: form.item_role,
      is_mrp_capped: Boolean(form.is_mrp_capped),
      mrp: form.is_mrp_capped ? Number(form.mrp) || p : null,
      daily_capacity: form.daily_capacity ? Math.max(1, Number(form.daily_capacity)) : null,
      is_festival_special: Boolean(form.is_festival_special),
      is_loose_item: isLoose,
      branded_equivalent_price: isLoose
        ? Number(form.branded_equivalent_price) > 0
          ? Number(form.branded_equivalent_price)
          : Math.round(p * 1.15)
        : null,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-[#E7E2DA] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] p-2 text-[#8B3A2B]">
              <PackagePlus className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-extrabold text-[#1C1917]">{isEdit ? 'Edit Item' : 'Add Shop Item'}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
            <input
              type="text"
              required
              placeholder="e.g., Fresh Paneer (200g)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹)</label>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Direct Cost (₹)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={form.direct_cost}
                onChange={(e) => setForm({ ...form, direct_cost: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Spoilage / Waste %</label>
              <input
                type="number"
                min="0"
                max="70"
                value={form.spoilage_pct}
                onChange={(e) => setForm({ ...form, spoilage_pct: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Daily Units Sold</label>
              <input
                type="number"
                min="0"
                required
                value={form.baseline_daily_units}
                onChange={(e) => setForm({ ...form, baseline_daily_units: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role in Shop</label>
              <select
                value={form.item_role}
                onChange={(e) => setForm({ ...form, item_role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="traffic_driver">Crowd Puller (Atta, Milk, Snacks)</option>
                <option value="core">Everyday Core Item</option>
                <option value="specialty">Specialty / High-Trust Item</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Daily Making Limit (Optional)</label>
              <input
                type="number"
                min="1"
                placeholder="Blank = unlimited"
                value={form.daily_capacity ?? ''}
                onChange={(e) => setForm({ ...form, daily_capacity: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-[#E7E2DA] p-3 cursor-pointer">
              <span className="text-xs font-semibold text-[#1C1917]">Printed MRP Cap</span>
              <input
                type="checkbox"
                checked={Boolean(form.is_mrp_capped)}
                onChange={(e) => setForm({ ...form, is_mrp_capped: e.target.checked })}
                className="h-4 w-4 accent-[#EA580C]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-[#E7E2DA] p-3 cursor-pointer">
              <span className="text-xs font-semibold text-[#1C1917]">Festival Special</span>
              <input
                type="checkbox"
                checked={Boolean(form.is_festival_special)}
                onChange={(e) => setForm({ ...form, is_festival_special: e.target.checked })}
                className="h-4 w-4 accent-[#EA580C]"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#E7E2DA] p-3 space-y-2.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-semibold text-[#1C1917]">Loose / Unbranded Item</span>
              <input
                type="checkbox"
                checked={Boolean(form.is_loose_item)}
                onChange={(e) => setForm({ ...form, is_loose_item: e.target.checked })}
                className="h-4 w-4 accent-[#8B3A2B]"
              />
            </label>
            {Boolean(form.is_loose_item) && (
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Branded Pack Price Nearby (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder={`Default ~₹${Math.round((Number(form.selling_price) || 100) * 1.15)}`}
                  value={form.branded_equivalent_price ?? ''}
                  onChange={(e) => setForm({ ...form, branded_equivalent_price: e.target.value })}
                  className="w-full rounded-xl border border-[#E7E2DA] px-3 py-1.5 text-sm"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#8B3A2B] px-5 py-2 text-sm font-bold text-white hover:bg-[#732E21]"
            >
              {isEdit ? 'Save Item' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, MapPin, Plus, Store, Trash2, X } from 'lucide-react';
import { INDUSTRY_PROFILES, scanPinMarket } from '../../data/industryProfiles.js';

export function NewShopModal({ onCreateShop, onClose }) {
  const [step, setStep] = useState(1);
  const [shopName, setShopName] = useState('');
  const [shopType, setShopType] = useState('kirana');
  const [pinCode, setPinCode] = useState('302001');
  const [cityTier, setCityTier] = useState('Tier 2');
  const [competition, setCompetition] = useState('Medium');
  const [monthlyOverhead, setMonthlyOverhead] = useState(25000);
  const [items, setItems] = useState([
    {
      name: 'Top Selling Item',
      selling_price: 100,
      direct_cost: 78,
      baseline_daily_units: 20,
      item_role: 'core',
    },
    {
      name: 'Crowd Puller Item',
      selling_price: 40,
      direct_cost: 34,
      baseline_daily_units: 45,
      item_role: 'traffic_driver',
    },
  ]);

  const pinScan = scanPinMarket(pinCode);
  const profile = INDUSTRY_PROFILES[shopType] || INDUSTRY_PROFILES.kirana;

  function handlePinChange(val) {
    setPinCode(val);
    const digits = val.replace(/\D/g, '');
    if (digits.length >= 6) {
      const scanned = scanPinMarket(digits);
      setCityTier(scanned.city_tier);
      setCompetition(scanned.competition);
    }
  }

  function handleAddRow() {
    setItems((prev) => [
      ...prev,
      {
        name: '',
        selling_price: 120,
        direct_cost: 90,
        baseline_daily_units: 12,
        item_role: 'core',
      },
    ]);
  }

  function handleUpdateRow(idx, field, value) {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  }

  function handleFinish(e) {
    e.preventDefault();
    const validItems = items
      .filter((i) => i.name.trim())
      .map((i, idx) => ({
        id: `custom-${Date.now()}-${idx}`,
        name: i.name.trim(),
        selling_price: Math.max(1, Number(i.selling_price) || 1),
        direct_cost: Math.max(0, Number(i.direct_cost) || 0),
        spoilage_rate: profile.default_w,
        baseline_daily_units: Math.max(1, Number(i.baseline_daily_units) || 1),
        item_role: i.item_role,
        is_mrp_capped: false,
        mrp: null,
        daily_capacity: null,
        is_festival_special: false,
      }));

    if (validItems.length === 0) return;

    const newKey = `shop_${Date.now()}`;
    onCreateShop(newKey, {
      shop_context: {
        id: newKey,
        name: shopName.trim() || `My ${profile.shortLabel} Shop`,
        shop_type: shopType,
        city_tier: cityTier,
        pin_code: pinCode.trim() || '302001',
        competition,
        monthly_overhead: Math.max(0, Number(monthlyOverhead) || 0),
        days_active: 1,
        shop_elasticity_modifier: 1.0,
        avg_companion_basket_margin: profile.default_companion_margin,
      },
      catalog: validItems,
      daily_logs: [],
      batch_stock: [],
      decision_memory: [],
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-[#E7E2DA] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E2DA] p-2 text-[#8B3A2B]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#1C1917]">Add My Shop</h2>
              <p className="text-xs text-[#78716C]">Step {step} of 3</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#FAF9F6]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress dots */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className={`h-1.5 rounded-full ${s <= step ? 'bg-[#8B3A2B]' : 'bg-[#E7E2DA]'}`} />
          ))}
        </div>

        <form onSubmit={handleFinish} className="mt-5 space-y-4">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
                <input
                  type="text"
                  placeholder="e.g., Patel Provision Store"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Shop Type</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(INDUSTRY_PROFILES).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setShopType(p.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        shopType === p.id
                          ? 'border-orange-600 bg-orange-50 text-orange-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop PIN Code</label>
                <div className="relative">
                  <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => handlePinChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-xs text-emerald-700 font-medium">{pinScan.summary}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City Size</label>
                  <select
                    value={cityTier}
                    onChange={(e) => setCityTier(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Tier 1">Tier 1 (Metro)</option>
                    <option value="Tier 2">Tier 2 (City)</option>
                    <option value="Tier 3">Tier 3 (Town)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nearby Shops</label>
                  <select
                    value={competition}
                    onChange={(e) => setCompetition(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Shop Bills (Rent + Light + Staff ₹)</label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={monthlyOverhead}
                  onChange={(e) => setMonthlyOverhead(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Starting Items</label>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Row
                  </button>
                </div>

                {items.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded-xl bg-slate-50 p-2 border border-slate-200">
                    <input
                      type="text"
                      placeholder="Item name"
                      value={row.name}
                      onChange={(e) => handleUpdateRow(idx, 'name', e.target.value)}
                      className="col-span-5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Price"
                      value={row.selling_price}
                      onChange={(e) => handleUpdateRow(idx, 'selling_price', e.target.value)}
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Cost"
                      value={row.direct_cost}
                      onChange={(e) => handleUpdateRow(idx, 'direct_cost', e.target.value)}
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Qty/d"
                      value={row.baseline_daily_units}
                      onChange={(e) => handleUpdateRow(idx, 'baseline_daily_units', e.target.value)}
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#8B3A2B] px-5 py-2 text-xs font-bold text-white hover:bg-[#732E21]"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#8B3A2B] px-5 py-2 text-xs font-bold text-white hover:bg-[#732E21]"
              >
                <Check className="h-3.5 w-3.5" /> Launch Shop
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

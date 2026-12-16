import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Search,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { INDUSTRY_PROFILES } from '../../data/industryProfiles.js';
import { inferItemProfile } from '../../utils/inferItemProfile.ts';
import { formatCompetitionLabel, formatCrowdLabel } from '../../utils/theme.js';
import {
  analyzeShopLocation,
  captureCurrentPosition,
  geocodeIndianAddress,
} from '../../services/locationIntelligence.ts';

function mapUrbanTierToCityTier(urbanTier) {
  if (urbanTier === 'Metro / Tier-1') return 'Tier 1';
  if (urbanTier === 'Tier-2 City') return 'Tier 2';
  return 'Tier 3';
}

export function NewShopModal({ onCreateShop, onClose }) {
  const [step, setStep] = useState(1);
  const [shopName, setShopName] = useState('');
  const [shopType, setShopType] = useState('kirana');

  // Automated Location State (read-only metrics — never manual dropdowns)
  const [addressQuery, setAddressQuery] = useState('');
  const [locationProfile, setLocationProfile] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  const [monthlyOverhead, setMonthlyOverhead] = useState(25000);
  const [items, setItems] = useState([]);

  const profile = INDUSTRY_PROFILES[shopType] || INDUSTRY_PROFILES.kirana;

  async function handleGpsDetect() {
    setScanError('');
    setIsScanning(true);
    try {
      const coords = await captureCurrentPosition();
      const detected = await analyzeShopLocation({
        lat: coords.lat,
        lng: coords.lng,
        shopType,
      });
      setLocationProfile(detected);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to detect GPS location.');
    } finally {
      setIsScanning(false);
    }
  }

  async function handleAddressSearch(e) {
    if (e) e.preventDefault();
    setScanError('');
    setIsScanning(true);
    try {
      const geo = await geocodeIndianAddress(addressQuery);
      const detected = await analyzeShopLocation({
        lat: geo.lat,
        lng: geo.lng,
        shopType,
        preResolvedNominatim: geo.nominatim,
      });
      setLocationProfile(detected);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Could not scan that PIN or address.');
    } finally {
      setIsScanning(false);
    }
  }

  function handleAddRow() {
    setItems((prev) => [
      ...prev,
      {
        name: '',
        selling_price: '',
        direct_cost: '',
        baseline_daily_units: '',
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
    if (step === 1) {
      if (shopName.trim()) setStep(2);
      return;
    }
    if (step === 2) {
      if (locationProfile && !isScanning) setStep(3);
      return;
    }
    if (!shopName.trim() || !locationProfile) return;

    const validItems = items
      .filter((i) => i.name.trim())
      .map((i, idx) => {
        const sellingPrice = Math.max(1, Number(i.selling_price) || 1);
        const inferred = inferItemProfile({
          itemName: i.name.trim(),
          shopCategory: shopType,
        });
        return {
          id: `custom-${Date.now()}-${idx}`,
          name: i.name.trim(),
          selling_price: sellingPrice,
          direct_cost: Math.max(0, Number(i.direct_cost) || 0),
          spoilage_rate: inferred.estimatedSpoilageRate / 100,
          baseline_daily_units: Math.max(1, Number(i.baseline_daily_units) || 1),
          item_role: i.item_role,
          is_mrp_capped: inferred.hasMrp,
          mrp: inferred.hasMrp ? sellingPrice : null,
          daily_capacity: null,
          is_festival_special: false,
          is_loose_item: inferred.isLooseItem,
          branded_equivalent_price: inferred.isLooseItem
            ? Math.round(sellingPrice * 1.15)
            : null,
        };
      });

    const newKey = `shop_${Date.now()}`;
    onCreateShop(newKey, {
      shop_context: {
        id: newKey,
        name: shopName.trim(),
        shop_type: shopType,
        city_tier: mapUrbanTierToCityTier(locationProfile.urban_tier),
        pin_code: locationProfile.postcode || addressQuery.trim() || '',
        competition: locationProfile.competition,
        monthly_overhead: Math.max(0, Number(monthlyOverhead) || 0),
        days_active: 0,
        shop_elasticity_modifier: 1.0,
        avg_companion_basket_margin: profile.default_companion_margin,
        location_profile: locationProfile,
      },
      catalog: validItems,
      daily_logs: [],
      batch_stock: [],
      decision_memory: [],
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#26150E]/45 dark:bg-black/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-[#FBF2EA] dark:bg-[#1E1B18] p-6 shadow-xl border border-[#E6CEBD] dark:border-[#322C27] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E6CEBD] dark:border-[#322C27]">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FDF8F3] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-2 text-[#D9531E] dark:text-[#F97316]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Add My Shop</h2>
              <p className="text-xs text-[#856A5C] dark:text-[#A89F96]">Step {step} of 3</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#856A5C] dark:text-[#A89F96] hover:bg-[#FAF0E6] dark:hover:bg-[#27231F]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className={`h-1.5 rounded-full ${s <= step ? 'bg-[#D9531E] dark:bg-[#F97316]' : 'bg-[#E6CEBD] dark:bg-[#322C27]'}`} />
          ))}
        </div>

        <form onSubmit={handleFinish} className="mt-5 space-y-4">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Shop Name <span className="text-[#B92B20] dark:text-[#F87171]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Patel Provision Store"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                />
                {!shopName.trim() && (
                  <p className="mt-1 text-[11px] font-medium text-[#9A3B1B] dark:text-[#F97316]">
                    Enter your shop&apos;s name to move forward
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-2">Shop Type</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(INDUSTRY_PROFILES).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setShopType(p.id);
                        setLocationProfile(null);
                      }}
                      className={`rounded-xl border p-3 text-left transition ${
                        shopType === p.id
                          ? 'border-[#D9531E] bg-[#FDEEE3] text-[#9A3B1B] dark:border-[#F97316] dark:bg-[#2A1F10] dark:text-[#F97316]'
                          : 'border-[#E6CEBD] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#27231F] text-[#5E4539] dark:text-[#A89F96] hover:bg-[#FAF0E6] dark:hover:bg-[#322C27]'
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
                <h3 className="text-sm font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Find Your Shop Area</h3>
                <p className="text-xs text-[#856A5C] dark:text-[#A89F96] mt-0.5">
                  Automatically checks how busy the area is and similar shops within 1 km
                </p>
              </div>

              <button
                type="button"
                disabled={isScanning}
                onClick={handleGpsDetect}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2.5 text-xs font-bold text-white transition disabled:opacity-60"
              >
                <Navigation className="h-4 w-4" />
                Use My Current Location
              </button>

              <div className="relative flex items-center gap-2">
                <div className="flex-1 relative">
                  <MapPin className="h-4 w-4 text-[#856A5C] dark:text-[#A89F96] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Enter PIN / Street Address (e.g. 400028 Dadar)"
                    value={addressQuery}
                    onChange={(e) => setAddressQuery(e.target.value)}
                    className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] pl-9 pr-3 py-2 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={isScanning || !addressQuery.trim()}
                  onClick={handleAddressSearch}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] hover:bg-[#FAECE0] dark:hover:bg-[#322C27] px-3 py-2 text-xs font-bold text-[#8A361F] dark:text-[#F5F0EB] disabled:opacity-50"
                >
                  <Search className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316]" />
                  Check Area
                </button>
              </div>

              {isScanning && (
                <div className="rounded-xl bg-[#FDF3DF] dark:bg-[#2A1F10] border border-[#E6CEBD] dark:border-[#F59E0B]/40 p-4 flex items-center gap-2.5 text-xs font-bold text-[#B45309] dark:text-[#FBBF24]">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span>Checking 1 km around your shop...</span>
                </div>
              )}

              {scanError && (
                <div className="rounded-xl bg-[#FCECE9] dark:bg-[#2B1416] border border-[#D9483B] dark:border-[#EF4444]/50 p-3 text-xs font-semibold text-[#B92B20] dark:text-[#F87171]">
                  {scanError}
                </div>
              )}

              {locationProfile && !isScanning && (
                <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                      {locationProfile.neighborhood}, {locationProfile.city}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        locationProfile.scan_source === 'Live Map Scan'
                          ? 'bg-[#EBF7F0] border-[#2E9E6B]/40 text-[#117A4B] dark:bg-[#0D281E] dark:border-[#10B981]/50 dark:text-[#34D399]'
                          : 'bg-[#FDF3DF] border-[#D97706]/40 text-[#B45309] dark:bg-[#2A1F10] dark:border-[#F59E0B]/50 dark:text-[#FBBF24]'
                      }`}
                    >
                      <Compass className="h-3 w-3" />
                      {locationProfile.scan_source === 'Live Map Scan' ? 'Checked on Map' : 'Area Estimate'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-2.5">
                      <div className="text-[10px] text-[#856A5C] dark:text-[#A89F96]">Area Crowd</div>
                      <div className="font-extrabold text-[#26150E] dark:text-[#F5F0EB] mt-0.5">
                        {formatCrowdLabel(locationProfile.density_label)} ({locationProfile.density_score}/100)
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-2.5">
                      <div className="text-[10px] text-[#856A5C] dark:text-[#A89F96]">Similar Shops Nearby</div>
                      <div className="font-extrabold text-[#26150E] dark:text-[#F5F0EB] mt-0.5">
                        {formatCompetitionLabel(locationProfile.competition)} ({locationProfile.competitor_count})
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-2.5">
                      <div className="text-[10px] text-[#856A5C] dark:text-[#A89F96]">Type of Area</div>
                      <div className="font-extrabold text-[#26150E] dark:text-[#F5F0EB] mt-0.5">
                        {locationProfile.area_archetype}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF0E6] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-2.5">
                      <div className="text-[10px] text-[#856A5C] dark:text-[#A89F96]">Busy Places Nearby</div>
                      <div className="font-bold text-[#9A3B1B] dark:text-[#F97316] mt-0.5 truncate">
                        {locationProfile.magnets.length > 0
                          ? locationProfile.magnets.map((m) => m.label).join(', ')
                          : 'Local daily shoppers'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5E4539] dark:text-[#A89F96] mb-1">
                  Monthly Rent &amp; Bills (Rent + Light + Staff ₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={monthlyOverhead}
                  onChange={(e) => setMonthlyOverhead(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-2 text-sm focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#5E4539] dark:text-[#A89F96]">
                    Starting Items <span className="font-normal text-[#856A5C] dark:text-[#A89F96]">(optional)</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#D9531E] dark:text-[#F97316] hover:text-[#963B23]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Item
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DFC4B0] dark:border-[#3A332D] bg-[#FDF8F3] dark:bg-[#27231F] px-3 py-3 text-xs text-[#5E4539] dark:text-[#A89F96]">
                    Start fresh and add your real items in <strong>Items &amp; Profit</strong> anytime, or click <strong>+ Add Item</strong> above.
                  </div>
                ) : (
                  items.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center rounded-xl bg-[#FDF8F3] dark:bg-[#27231F] p-2 border border-[#E6CEBD] dark:border-[#3A332D]"
                    >
                      <input
                        type="text"
                        placeholder="e.g. Loose Atta (5kg)"
                        value={row.name}
                        onChange={(e) => handleUpdateRow(idx, 'name', e.target.value)}
                        className="col-span-5 rounded-lg border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#1E1B18] text-[#26150E] dark:text-[#F5F0EB] px-2 py-1.5 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                      />
                      <input
                        type="number"
                        placeholder="Price ₹"
                        value={row.selling_price}
                        onChange={(e) => handleUpdateRow(idx, 'selling_price', e.target.value)}
                        className="col-span-2 rounded-lg border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#1E1B18] text-[#26150E] dark:text-[#F5F0EB] px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        placeholder="Cost ₹"
                        value={row.direct_cost}
                        onChange={(e) => handleUpdateRow(idx, 'direct_cost', e.target.value)}
                        className="col-span-2 rounded-lg border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#1E1B18] text-[#26150E] dark:text-[#F5F0EB] px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        placeholder="Qty/d"
                        value={row.baseline_daily_units}
                        onChange={(e) => handleUpdateRow(idx, 'baseline_daily_units', e.target.value)}
                        className="col-span-2 rounded-lg border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#1E1B18] text-[#26150E] dark:text-[#F5F0EB] px-2 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex justify-center text-[#B92B20] dark:text-[#F87171] hover:text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[#E6CEBD] dark:border-[#322C27]">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold text-[#5E4539] dark:text-[#A89F96] hover:bg-[#FAF0E6] dark:hover:bg-[#27231F]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                disabled={
                  (step === 1 && !shopName.trim()) ||
                  (step === 2 && (!locationProfile || isScanning))
                }
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-5 py-2 text-xs font-bold text-white disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-5 py-2 text-xs font-bold text-white"
              >
                <Check className="h-3.5 w-3.5" /> Open My Shop
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import {
  getAreaDemandMultipliers,
  getBaselineReactionScale,
  getCrowdBatchMultiplier,
} from '../../engine/simulator.js';
import {
  analyzeShopLocation,
  captureCurrentPosition,
  geocodeIndianAddress,
} from '../../services/locationIntelligence.ts';
import { formatCompetitionLabel, formatCrowdLabel } from '../../utils/theme.js';

function LocationRadiusMap({ locationProfile }) {
  const mapRef = useRef(null);
  const instanceRef = useRef(null);

  useEffect(() => {
    if (!mapRef.current || !locationProfile) return;
    let cancelled = false;
    const { lat, lng, competitor_pins = [] } = locationProfile;

    import('leaflet').then(({ default: L }) => {
      if (cancelled || !mapRef.current) return;

      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }

      const map = L.map(mapRef.current, {
        center: [lat, lng],
        zoom: 14,
        zoomControl: true,
        attributionControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
      }).addTo(map);

      // 1 km dashed radius ring
      L.circle([lat, lng], {
        radius: 1000,
        color: '#8B3A2B',
        weight: 2,
        dashArray: '6, 6',
        fillColor: '#EA580C',
        fillOpacity: 0.08,
      }).addTo(map);

      // Similar shop pins (amber dots)
      competitor_pins.forEach((pin) => {
        L.circleMarker([pin.lat, pin.lng], {
          radius: 6,
          color: '#92400E',
          weight: 1.5,
          fillColor: '#F59E0B',
          fillOpacity: 0.95,
        })
          .bindTooltip(pin.name || 'Similar Shop Nearby', { direction: 'top' })
          .addTo(map);
      });

      // Brick-brown shop center pin
      L.circleMarker([lat, lng], {
        radius: 9,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#8B3A2B',
        fillOpacity: 1,
      })
        .bindTooltip('Your Shop (Center)', { permanent: false, direction: 'top' })
        .addTo(map);

      instanceRef.current = map;

      setTimeout(() => {
        map.invalidateSize();
      }, 150);
    });

    return () => {
      cancelled = true;
      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }
    };
  }, [locationProfile]);

  return (
    <div
      ref={mapRef}
      className="w-full h-56 rounded-2xl border border-[#E6CEBD] dark:border-[#322C27] overflow-hidden bg-[#F5E7DB] dark:bg-[#27231F]"
    />
  );
}

export function AreaCompetitionDrawer({ shopContext, onUpdateLocation, onClose }) {
  const loc = shopContext.location_profile;
  const [showRedetect, setShowRedetect] = useState(false);
  const [addressQuery, setAddressQuery] = useState(shopContext.pin_code || '');
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!loc) return null;

  const areaMults = getAreaDemandMultipliers(loc.area_archetype);
  const reactionScale = getBaselineReactionScale(loc.competition);
  const batchMult = getCrowdBatchMultiplier(loc.density_label);
  const plainCrowd = formatCrowdLabel(loc.density_label);
  const plainComp = formatCompetitionLabel(loc.competition);

  async function handleGpsRescan() {
    setErrorMsg('');
    setIsScanning(true);
    try {
      const coords = await captureCurrentPosition();
      const profile = await analyzeShopLocation({
        lat: coords.lat,
        lng: coords.lng,
        shopType: shopContext.shop_type,
        skipCache: true,
      });
      onUpdateLocation(profile);
      setShowRedetect(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to find your GPS location.');
    } finally {
      setIsScanning(false);
    }
  }

  async function handleAddressRescan(e) {
    e.preventDefault();
    setErrorMsg('');
    setIsScanning(true);
    try {
      const geo = await geocodeIndianAddress(addressQuery);
      const profile = await analyzeShopLocation({
        lat: geo.lat,
        lng: geo.lng,
        shopType: shopContext.shop_type,
        preResolvedNominatim: geo.nominatim,
        skipCache: true,
      });
      onUpdateLocation(profile);
      setShowRedetect(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to check that address.');
    } finally {
      setIsScanning(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#26150E]/45 dark:bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-[#FBF2EA] dark:bg-[#141210] h-full shadow-2xl border-l border-[#E6CEBD] dark:border-[#322C27] flex flex-col">
        {/* Drawer Header */}
        <div className="bg-[#FDF7F2] dark:bg-[#1E1B18] border-b border-[#EBD7C8] dark:border-[#322C27] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#FADBC5]/70 dark:bg-[#27231F] border border-[#E6CEBD] dark:border-[#3A332D] p-2 text-[#D9531E] dark:text-[#F97316]">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">Your Area</h2>
              <p className="text-xs text-[#856A5C] dark:text-[#A89F96]">
                {loc.neighborhood}, {loc.city} · {loc.urban_tier}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Area Drawer"
            className="rounded-lg p-1.5 text-[#856A5C] dark:text-[#A89F96] hover:bg-[#FAF0E6] dark:hover:bg-[#27231F] hover:text-[#26150E] dark:hover:text-[#F5F0EB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
                loc.scan_source === 'Live Map Scan'
                  ? 'bg-[#EBF7F0] border-[#2E9E6B]/40 text-[#117A4B] dark:bg-[#0D281E] dark:border-[#10B981]/50 dark:text-[#34D399]'
                  : 'bg-[#FDF3DF] border-[#D97706]/40 text-[#B45309] dark:bg-[#2A1F10] dark:border-[#F59E0B]/50 dark:text-[#FBBF24]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              {loc.scan_source === 'Live Map Scan' ? 'Checked on Live Map' : 'Area Estimate'}
            </span>
            <span className="text-[11px] font-medium text-[#856A5C] dark:text-[#A89F96]">
              Within 1 km • Auto-checked
            </span>
          </div>

          {/* 1. Interactive 1 km Radius Map */}
          <LocationRadiusMap locationProfile={loc} />
          <div className="flex items-center gap-4 text-[11px] text-[#5E4539] dark:text-[#A89F96]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#963B23] inline-block" /> Your Shop
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] inline-block" /> Similar Shops Nearby ({loc.competitor_count})
            </span>
          </div>

          {/* 2. 4 Read-Only Auto-Detected Signal Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]">
                <Users className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316]" />
                Area Crowd
              </div>
              <div className="mt-1 text-base font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                {plainCrowd}
              </div>
              <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                Crowd score: {loc.density_score}/100
              </div>
            </div>

            <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]">
                <Store className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316]" />
                Similar Shops Nearby
              </div>
              <div className="mt-1 text-sm font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                {plainComp}
              </div>
              <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                {loc.competitor_count} found within 1 km
              </div>
            </div>

            <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
              <div className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]">
                Type of Area
              </div>
              <div className="mt-1 text-sm font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
                {loc.area_archetype}
              </div>
              <div className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                {loc.urban_tier}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-3.5">
              <div className="text-[11px] font-semibold text-[#5E4539] dark:text-[#A89F96]">
                Busy Places Nearby
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {loc.magnets && loc.magnets.length > 0 ? (
                  loc.magnets.map((m) => (
                    <span
                      key={m.label}
                      className="rounded-full bg-[#FAF0E6] dark:bg-[#27231F] border border-[#DFC4B0] dark:border-[#3A332D] px-2 py-0.5 text-[10px] font-bold text-[#9A3B1B] dark:text-[#F97316]"
                    >
                      {m.label}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-[#856A5C] dark:text-[#A89F96]">
                    Local daily shoppers
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3. How Your Area Affects Advice */}
          <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#26150E] dark:text-[#F5F0EB]">
              <Sparkles className="h-4 w-4 text-[#D9531E] dark:text-[#F97316]" />
              How Your Area Affects Advice
            </div>
            <div className="space-y-1.5 text-xs text-[#5E4539] dark:text-[#A89F96]">
              <div className="flex justify-between gap-2">
                <span>Buyers switching on price hike</span>
                <strong className="text-[#26150E] dark:text-[#F5F0EB]">
                  {reactionScale.toFixed(2)}x ({plainComp})
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>Weekend vs. weekday sales</span>
                <strong className="text-[#26150E] dark:text-[#F5F0EB]">
                  {areaMults.Busy.toFixed(2)}x vs {areaMults.Normal.toFixed(2)}x
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>Safe trial order size</span>
                <strong className="text-[#117A4B] dark:text-[#34D399]">
                  {batchMult.toFixed(2)}x ({plainCrowd})
                </strong>
              </div>
            </div>
          </div>

          {/* Optional Update My Location panel */}
          {showRedetect && (
            <div className="rounded-2xl bg-[#FDF8F3] dark:bg-[#1E1B18] border border-[#E6CEBD] dark:border-[#322C27] p-4 space-y-3">
              {isScanning ? (
                <div className="flex items-center gap-2 text-xs font-bold text-[#9A3B1B] dark:text-[#F97316] py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking 1 km around your shop...
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleGpsRescan}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Use My Current GPS
                  </button>

                  <form onSubmit={handleAddressRescan} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="PIN code or street address"
                      value={addressQuery}
                      onChange={(e) => setAddressQuery(e.target.value)}
                      className="flex-1 rounded-xl border border-[#DFC4B0] dark:border-[#3A332D] bg-[#FAF0E6] dark:bg-[#27231F] text-[#26150E] dark:text-[#F5F0EB] px-3 py-1.5 text-xs focus:border-[#D9531E] dark:focus:border-[#F97316] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#D9531E] hover:bg-[#B8451F] dark:bg-[#F97316] dark:hover:bg-[#EA580C] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Search className="h-3.5 w-3.5" />
                      Check
                    </button>
                  </form>
                </>
              )}
              {errorMsg && (
                <p className="text-xs font-semibold text-[#B92B20] dark:text-[#F87171]">
                  {errorMsg}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#FDF7F2] dark:bg-[#1E1B18] border-t border-[#EBD7C8] dark:border-[#322C27] px-5 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowRedetect((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C98E6B] dark:border-[#3A332D] bg-[#FDF7F2] dark:bg-[#27231F] hover:bg-[#FAECE0] dark:hover:bg-[#322C27] px-4 py-2 text-xs font-bold text-[#8A361F] dark:text-[#F5F0EB]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#D9531E] dark:text-[#F97316]" />
            Update My Location
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-4 py-2 text-xs font-bold text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

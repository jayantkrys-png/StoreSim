import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  Moon,
  Plus,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { BrandStorefrontIcon } from './components/landing/ShopIllustrations.jsx';
import { DEMO_SHOPS, INDUSTRY_PROFILES } from './data/industryProfiles.js';
import { calibrateFromDecision } from './engine/calibration.js';
import { createBrowserHistorySync, parseScreenFromHash } from './engine/navigation.js';
import { computeShopAudit } from './engine/unitEconomics.js';
import { StorefrontAwning } from './components/StorefrontAwning.jsx';
import { LandingPage } from './components/landing/LandingPage.jsx';
import { ManageView } from './components/manage/ManageView.jsx';
import { CatalogBuckets } from './components/manage/CatalogBuckets.jsx';
import { InventoryEditorModal } from './components/manage/InventoryEditorModal.jsx';
import { StockExpiryView } from './components/stock/StockExpiryView.jsx';
import { SimulateView } from './components/simulate/SimulateView.jsx';
import { NewShopModal } from './components/onboarding/NewShopModal.jsx';
import { AreaCompetitionDrawer } from './components/location/AreaCompetitionDrawer.jsx';
import { inferItemProfile } from './utils/inferItemProfile.ts';
import {
  applyTheme,
  formatCompetitionLabel,
  loadSavedTheme,
  toggleTheme,
} from './utils/theme.js';
import { todayISO } from './utils/formatters.js';

const STORAGE_KEY = 'dukaansim_sandbox_v6';

const NAV_TABS = [
  { id: 'dashboard', label: 'My Shop' },
  { id: 'audit', label: 'Items & Profit' },
  { id: 'stock', label: 'Stock & Expiry' },
  { id: 'simulator', label: 'Test a Change' },
];

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.shops && parsed.activeShopKey && parsed.shops[parsed.activeShopKey]) {
        return parsed;
      }
    }
  } catch {
    // Fallback to pre-seeded demo shops
  }
  return {
    activeShopKey: 'kirana',
    shops: structuredClone(DEMO_SHOPS),
  };
}

export default function App() {
  const [state, setState] = useState(loadInitialState);
  const [screen, setScreen] = useState(() => parseScreenFromHash(window.location.hash) || 'landing');
  const historySyncRef = useRef(null);
  const [simLaunch, setSimLaunch] = useState({
    itemId: null,
    mode: 'price_change',
    discountIntent: 'grow_regular',
    clearUnits: null,
    nonce: 0,
  });
  const [showNewShop, setShowNewShop] = useState(false);
  const [showAreaDrawer, setShowAreaDrawer] = useState(false);
  const [itemModal, setItemModal] = useState(null);
  const [theme, setTheme] = useState(() => loadSavedTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const sync = createBrowserHistorySync(window, ({ screen: nextScreen, simulatorMode, itemId }) => {
      setScreen(nextScreen);
      if (nextScreen === 'simulator' && (simulatorMode || itemId)) {
        setSimLaunch((prev) => ({
          itemId: itemId ?? prev.itemId,
          mode: simulatorMode || prev.mode,
          discountIntent:
            simulatorMode === 'discount' && prev.discountIntent === 'clear_stock'
              ? 'clear_stock'
              : 'grow_regular',
          clearUnits: prev.clearUnits,
          nonce: prev.nonce + 1,
        }));
      }
    });
    sync.init('landing');
    historySyncRef.current = sync;
    return () => {
      sync.destroy();
      historySyncRef.current = null;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage limits
    }
  }, [state]);

  const activeKey = state.activeShopKey;
  const activeShop = state.shops[activeKey] || state.shops.kirana;
  const { shop_context, catalog, daily_logs, batch_stock = [], decision_memory } = activeShop;
  const profile = INDUSTRY_PROFILES[shop_context.shop_type] || INDUSTRY_PROFILES.kirana;
  const audit = computeShopAudit(shop_context, catalog, daily_logs);

  function updateShop(updater) {
    setState((prev) => ({
      ...prev,
      shops: {
        ...prev.shops,
        [prev.activeShopKey]: updater(prev.shops[prev.activeShopKey]),
      },
    }));
  }

  function handleSaveDailyLog(entry) {
    updateShop((shop) => {
      const sameDate = shop.daily_logs.some((l) => l.date === entry.date);
      return {
        ...shop,
        shop_context: {
          ...shop.shop_context,
          days_active: sameDate ? shop.shop_context.days_active : shop.shop_context.days_active + 1,
        },
        daily_logs: [entry, ...shop.daily_logs],
      };
    });
  }

  function handleApplyDecision(decisionPayload) {
    const record = {
      id: `dm-${Date.now()}`,
      ...decisionPayload,
      start_date: todayISO(),
      actual_14d_units: null,
      status: 'active',
    };
    updateShop((shop) => ({
      ...shop,
      catalog: shop.catalog.map((c) =>
        c.id === decisionPayload.item_id
          ? { ...c, selling_price: decisionPayload.new_price }
          : c
      ),
      decision_memory: [record, ...shop.decision_memory],
    }));
  }

  function handleSimulate14DaysPassed(decisionId) {
    updateShop((shop) => {
      const target = shop.decision_memory.find((d) => d.id === decisionId);
      if (!target) return shop;
      const item = shop.catalog.find((i) => i.id === target.item_id);
      const qBase = target.q_counterfactual || target.predicted_band?.q_base || item?.baseline_daily_units || 10;
      const pRatio = target.new_price / Math.max(0.01, target.old_price);
      const simulatedActual = Math.max(
        1,
        Number((qBase * Math.pow(pRatio, profile.E_ind * 0.85)).toFixed(1))
      );
      const cal = calibrateFromDecision({
        shopContext: shop.shop_context,
        decision: target,
        actual14dUnits: simulatedActual,
        fallbackBaselineUnits: qBase,
      });

      return {
        ...shop,
        shop_context: {
          ...shop.shop_context,
          days_active: shop.shop_context.days_active + 14,
          shop_elasticity_modifier: cal.newModifier,
        },
        decision_memory: shop.decision_memory.map((d) =>
          d.id === decisionId
            ? { ...d, actual_14d_units: simulatedActual, status: 'completed' }
            : d
        ),
      };
    });
  }

  function handleSaveItem(savedItem) {
    updateShop((shop) => {
      const exists = shop.catalog.some((i) => i.id === savedItem.id);
      return {
        ...shop,
        catalog: exists
          ? shop.catalog.map((i) => (i.id === savedItem.id ? savedItem : i))
          : [...shop.catalog, savedItem],
      };
    });
  }

  function handleDeleteItem(itemId) {
    updateShop((shop) => ({
      ...shop,
      catalog: shop.catalog.filter((i) => i.id !== itemId),
    }));
  }

  function handleAddBatch(newBatch, newItem = null) {
    updateShop((shop) => {
      const updatedCatalog = newItem
        ? [...shop.catalog, newItem]
        : shop.catalog.map((c) => {
            if (c.id !== newBatch.item_id) return c;
            const inferred = inferItemProfile({
              itemName: c.name,
              shopCategory: shop.shop_context?.shop_type,
              batchShelfLifeDays: newBatch.days_to_expiry,
              isNonPerishableBatch: Boolean(newBatch.is_non_perishable),
            });
            return {
              ...c,
              spoilage_rate: inferred.estimatedSpoilageRate / 100,
              is_loose_item: c.is_loose_item ?? inferred.isLooseItem,
              is_mrp_capped: c.is_mrp_capped ?? inferred.hasMrp,
            };
          });
      return {
        ...shop,
        catalog: updatedCatalog,
        batch_stock: [newBatch, ...(shop.batch_stock || [])],
      };
    });
  }

  function navigateToScreen(nextScreen, opts = {}) {
    if (historySyncRef.current) {
      historySyncRef.current.push({
        screen: nextScreen,
        simulatorMode: opts.simulatorMode ?? (nextScreen === 'simulator' ? simLaunch.mode : null),
        itemId: opts.itemId ?? (nextScreen === 'simulator' ? simLaunch.itemId : null),
      });
    } else {
      setScreen(nextScreen);
    }
  }

  function handleCreateShop(newKey, newShopData) {
    setState((prev) => ({
      activeShopKey: newKey,
      shops: {
        ...prev.shops,
        [newKey]: newShopData,
      },
    }));
    navigateToScreen('dashboard');
  }

  function handleOpenDemoShop(shopKey) {
    setState((prev) => ({ ...prev, activeShopKey: shopKey }));
    navigateToScreen('dashboard');
  }

  function handleUpdateShopLocation(newLocProfile) {
    if (!newLocProfile) return;
    setState((prev) => {
      const shop = prev.shops[prev.activeShopKey];
      if (!shop) return prev;
      return {
        ...prev,
        shops: {
          ...prev.shops,
          [prev.activeShopKey]: {
            ...shop,
            shop_context: {
              ...shop.shop_context,
              competition: newLocProfile.competition,
              pin_code: newLocProfile.pin_code || shop.shop_context.pin_code,
              city_tier: newLocProfile.city_tier || shop.shop_context.city_tier,
              location_profile: newLocProfile,
            },
          },
        },
      };
    });
  }

  function handleResetSandbox() {
    setState({
      activeShopKey: 'kirana',
      shops: structuredClone(DEMO_SHOPS),
    });
  }

  function jumpToSimulator(opts) {
    const nextMode = opts.mode || 'price_change';
    const nextItemId = opts.itemId || null;
    setSimLaunch({
      itemId: nextItemId,
      mode: nextMode,
      discountIntent: opts.discountIntent || 'grow_regular',
      clearUnits: opts.clearUnits || null,
      nonce: Date.now(),
    });
    navigateToScreen('simulator', { simulatorMode: nextMode, itemId: nextItemId });
  }

  const isLanding = screen === 'landing';

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isLanding
          ? 'dukaan-landing-canvas text-[#26150E] dark:text-[#F5F0EB]'
          : 'bg-[#FAF9F6] text-[#1C1917] dark:bg-[#141210] dark:text-[#F5F0EB]'
      }`}
    >
      {/* Full-Width SVG Scalloped Storefront Awning + Single-Row 68px Header */}
      <div className="sticky top-0 z-30">
        <StorefrontAwning />

        <header
          className={`border-b transition-colors ${
            isLanding
              ? 'bg-[#FDF7F2] border-[#EBD7C8] dark:bg-[#1E1B18] dark:border-[#322C27]'
              : 'bg-white border-[#EFEAE4] dark:bg-[#1E1B18] dark:border-[#322C27]'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
            {/* Left Cluster: Illustrated Storefront Icon + DukaanSim + Solid Burnt-Orange v1.0 Pill + Shop Selector */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => navigateToScreen('landing')}
                className="flex items-center gap-2.5 text-left group shrink-0"
              >
                <BrandStorefrontIcon className="w-8 h-8 shrink-0 transition-transform group-hover:scale-105" />
                <div className="flex items-center gap-2">
                  <span className="text-[18px] font-extrabold tracking-tight text-[#2A1810] dark:text-[#F5F0EB] leading-none">
                    DukaanSim
                  </span>
                  <span className="inline-block rounded-full bg-[#D9531E] text-white text-xs font-semibold px-2.5 py-0.5 leading-none">
                    v1.0
                  </span>
                </div>
              </button>

              {!isLanding && (
                <div className="flex items-center gap-2 ml-[20px]">
                  <div className="relative flex items-center justify-between gap-3 border border-[#D6CFC7] dark:border-[#3A332D] rounded-xl px-3.5 py-1.5 bg-white dark:bg-[#27231F] hover:border-[#EA580C] dark:hover:border-[#F97316] transition">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1C1917] dark:text-[#F5F0EB] leading-tight truncate max-w-[140px] sm:max-w-[175px]">
                        {shop_context.name}
                      </div>
                      <div className="text-[11px] font-medium text-[#78716C] dark:text-[#A89F96] leading-tight mt-0.5 truncate">
                        {profile.shortLabel} • {formatCompetitionLabel(shop_context.competition)}
                      </div>
                    </div>
                    <ChevronDown className="h-4 w-4 text-[#78716C] dark:text-[#A89F96] shrink-0" />
                    <select
                      aria-label="Shop Switcher"
                      value={activeKey}
                      onChange={(e) => setState((prev) => ({ ...prev, activeShopKey: e.target.value }))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer bg-white dark:bg-[#27231F] text-[#1C1917] dark:text-[#F5F0EB]"
                    >
                      {Object.entries(state.shops).map(([k, s]) => (
                        <option key={k} value={k}>
                          {s.shop_context.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAreaDrawer(true)}
                    title="View Your Area"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#D6CFC7] dark:border-[#3A332D] bg-[#FAF9F6] dark:bg-[#27231F] hover:border-[#EA580C] dark:hover:border-[#F97316] hover:bg-[#FFF7ED] dark:hover:bg-[#322C27] px-2.5 py-2 text-[11px] font-bold text-[#57534E] dark:text-[#A89F96] hover:text-[#C2410C] dark:hover:text-[#F97316] transition shrink-0"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#EA580C] dark:text-[#F97316] shrink-0" />
                    <span className="max-w-[115px] truncate">
                      {shop_context.location_profile?.area_archetype || 'Your Area'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Center Navigation: Single-Row Inline Text Tabs with 3px Burnt-Orange Underline */}
            {!isLanding && (
              <nav className="h-full hidden md:flex items-center gap-6 overflow-x-auto">
                {NAV_TABS.map((tab) => {
                  const active = screen === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => navigateToScreen(tab.id)}
                      className={`h-full inline-flex items-center whitespace-nowrap text-sm border-b-[3px] transition ${
                        active
                          ? 'text-[#C2410C] dark:text-[#F97316] font-bold border-[#EA580C] dark:border-[#F97316]'
                          : 'text-[#1C1917] dark:text-[#F5F0EB] font-medium border-transparent hover:text-[#C2410C] dark:hover:text-[#F97316]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* Right Cluster: Brick-Brown CTA + Theme Toggle + Compact Square Outline Icon Button */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNewShop(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#963B23] hover:bg-[#7D2F1A] dark:bg-[#A84432] dark:hover:bg-[#BD503C] px-3.5 py-2 text-xs font-bold text-white transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Add My Shop
              </button>

              <button
                type="button"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label="Toggle dark mode"
                onClick={() => setTheme((prev) => toggleTheme(prev))}
                className="rounded-lg border border-[#D6CFC7] dark:border-[#3A332D] bg-white dark:bg-[#27231F] p-2 text-[#57534E] dark:text-[#A89F96] hover:bg-[#FAF9F6] dark:hover:bg-[#322C27] hover:text-[#C2410C] dark:hover:text-[#F97316] transition"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {isLanding ? (
                <button
                  type="button"
                  title="Open App"
                  aria-label="Open App"
                  onClick={() => navigateToScreen('dashboard')}
                  className="rounded-lg border border-[#D6CFC7] dark:border-[#3A332D] bg-white dark:bg-[#27231F] p-2 text-[#57534E] dark:text-[#A89F96] hover:bg-[#FAF9F6] dark:hover:bg-[#322C27] hover:text-[#C2410C] dark:hover:text-[#F97316] transition"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  title="Reset Demo Shops"
                  aria-label="Reset Demo Shops"
                  onClick={handleResetSandbox}
                  className="rounded-lg border border-[#D6CFC7] dark:border-[#3A332D] bg-white dark:bg-[#27231F] p-2 text-[#57534E] dark:text-[#A89F96] hover:bg-[#FAF9F6] dark:hover:bg-[#322C27] hover:text-[#C2410C] dark:hover:text-[#F97316] transition"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile-only compact tab strip on <md viewports */}
          {!isLanding && (
            <nav className="md:hidden flex items-center gap-5 px-4 overflow-x-auto border-t border-[#EFEAE4] dark:border-[#322C27]">
              {NAV_TABS.map((tab) => {
                const active = screen === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navigateToScreen(tab.id)}
                    className={`py-2.5 whitespace-nowrap text-xs border-b-[3px] transition ${
                      active
                        ? 'text-[#C2410C] dark:text-[#F97316] font-bold border-[#EA580C] dark:border-[#F97316]'
                        : 'text-[#1C1917] dark:text-[#F5F0EB] font-medium border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          )}
        </header>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full">
        {isLanding ? (
          <LandingPage
            onAddMyShop={() => setShowNewShop(true)}
            onOpenDemoShop={handleOpenDemoShop}
            onExploreDemos={() => navigateToScreen('dashboard')}
          />
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            {screen === 'dashboard' && (
              <ManageView
                shopContext={shop_context}
                catalog={catalog}
                dailyLogs={daily_logs}
                batchStock={batch_stock}
                decisionMemory={decision_memory}
                onSaveDailyLog={handleSaveDailyLog}
                onSimulate14DaysPassed={handleSimulate14DaysPassed}
                onClearExpiring={(itemId, units) =>
                  jumpToSimulator({
                    itemId,
                    mode: 'discount',
                    discountIntent: 'clear_stock',
                    clearUnits: units,
                  })
                }
                onOrderWinner={(itemId) =>
                  jumpToSimulator({
                    itemId,
                    mode: 'new_product',
                  })
                }
                onOpenAudit={() => navigateToScreen('audit')}
              />
            )}

            {screen === 'audit' && (
              <CatalogBuckets
                shopContext={shop_context}
                catalog={catalog}
                dailyLogs={daily_logs}
                audit={audit}
                batchStock={batch_stock}
                catalogCount={catalog.length}
                onAddItem={() => setItemModal({ mode: 'add' })}
                onEditItem={(item) => setItemModal({ mode: 'edit', item })}
                onDeleteItem={handleDeleteItem}
                onSimulateItem={(id) => jumpToSimulator({ itemId: id, mode: 'price_change' })}
              />
            )}

            {screen === 'stock' && (
              <StockExpiryView
                catalog={catalog}
                batchStock={batch_stock}
                shopCategory={shop_context.shop_type}
                shopAvgWasteRate={
                  audit.loggedDays >= 7 ? Number((audit.blendedSpoilageRate * 100).toFixed(2)) : null
                }
                shopLoggedDays={audit.loggedDays}
                onAddBatch={handleAddBatch}
                onClearBatch={(itemId, units) =>
                  jumpToSimulator({
                    itemId,
                    mode: 'discount',
                    discountIntent: 'clear_stock',
                    clearUnits: units,
                  })
                }
                onMakeCombo={(itemId) =>
                  jumpToSimulator({
                    itemId,
                    mode: 'combo',
                  })
                }
                onTestPrice={(itemId) =>
                  jumpToSimulator({
                    itemId,
                    mode: 'price_change',
                  })
                }
              />
            )}

            {screen === 'simulator' && (
              <SimulateView
                key={`${activeKey}-${simLaunch.nonce}`}
                shopContext={shop_context}
                catalog={catalog}
                initialItemId={simLaunch.itemId}
                initialMode={simLaunch.mode}
                initialDiscountIntent={simLaunch.discountIntent}
                initialClearUnits={simLaunch.clearUnits}
                onApplyDecision={handleApplyDecision}
              />
            )}
          </div>
        )}
      </main>

      {showNewShop && (
        <NewShopModal onCreateShop={handleCreateShop} onClose={() => setShowNewShop(false)} />
      )}

      {showAreaDrawer && !isLanding && (
        <AreaCompetitionDrawer
          shopContext={shop_context}
          onUpdateLocation={handleUpdateShopLocation}
          onClose={() => setShowAreaDrawer(false)}
        />
      )}

      {itemModal && (
        <InventoryEditorModal
          item={itemModal.mode === 'edit' ? itemModal.item : null}
          shopContext={shop_context}
          batchStock={batch_stock}
          loggedDays={audit.loggedDays}
          shopAvgWasteRatePct={
            audit.loggedDays >= 7 ? Number((audit.blendedSpoilageRate * 100).toFixed(2)) : null
          }
          onSave={handleSaveItem}
          onClose={() => setItemModal(null)}
        />
      )}
    </div>
  );
}

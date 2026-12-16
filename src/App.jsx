import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Plus,
  RotateCcw,
  Store,
} from 'lucide-react';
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
import { todayISO } from './utils/formatters.js';

const STORAGE_KEY = 'dukaansim_sandbox_v4';

const NAV_TABS = [
  { id: 'dashboard', label: 'Manage Dashboard' },
  { id: 'audit', label: 'Product Audit' },
  { id: 'stock', label: 'Stock & Expiry' },
  { id: 'simulator', label: 'What-If Simulator' },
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
  const [itemModal, setItemModal] = useState(null);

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

  function handleAddBatch(newBatch) {
    updateShop((shop) => ({
      ...shop,
      batch_stock: [newBatch, ...(shop.batch_stock || [])],
    }));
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

  function handleGoBack() {
    if (historySyncRef.current) {
      historySyncRef.current.back();
    } else {
      setScreen('landing');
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
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex flex-col">
      {/* Full-Width SVG Scalloped Storefront Awning + Single-Row 68px Header */}
      <div className="sticky top-0 z-30">
        <StorefrontAwning />

        <header className="bg-white border-b border-[#EFEAE4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
            {/* Left Cluster: Outline Storefront Icon + DukaanSim v1.0 + 20px + Two-Line Shop Selector */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => navigateToScreen('landing')}
                className="flex items-center gap-2.5 text-left group shrink-0"
              >
                <Store className="h-6 w-6 text-[#E25822] group-hover:text-[#C84316] transition shrink-0" strokeWidth={2} />
                <div className="flex flex-col items-start">
                  <span className="text-[18px] font-extrabold tracking-tight text-[#1C1917] leading-none">
                    DukaanSim
                  </span>
                  <span className="mt-1 inline-block rounded-full bg-[#FDECE4] text-[#C2410C] text-[11px] font-bold px-2 py-0.5 leading-none">
                    v1.0
                  </span>
                </div>
              </button>

              {!isLanding && (
                <div className="relative ml-[20px] flex items-center justify-between gap-3 border border-[#D6CFC7] rounded-xl px-3.5 py-1.5 bg-white hover:border-[#EA580C] transition">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1C1917] leading-tight truncate max-w-[150px] sm:max-w-[190px]">
                      {shop_context.name}
                    </div>
                    <div className="text-[11px] font-medium text-[#78716C] leading-tight mt-0.5 truncate">
                      {profile.shortLabel} • {shop_context.competition} Competition
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-[#78716C] shrink-0" />
                  <select
                    aria-label="Shop Switcher"
                    value={activeKey}
                    onChange={(e) => setState((prev) => ({ ...prev, activeShopKey: e.target.value }))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  >
                    {Object.entries(state.shops).map(([k, s]) => (
                      <option key={k} value={k}>
                        {s.shop_context.name}
                      </option>
                    ))}
                  </select>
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
                          ? 'text-[#C2410C] font-bold border-[#EA580C]'
                          : 'text-[#1C1917] font-medium border-transparent hover:text-[#C2410C]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* Right Cluster: Brick-Brown CTA + Compact Square Outline Icon Button */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNewShop(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B3A2B] hover:bg-[#732E22] px-3.5 py-2 text-xs font-bold text-white transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Add My Shop
              </button>

              {isLanding ? (
                <button
                  type="button"
                  title="Open App"
                  aria-label="Open App"
                  onClick={() => navigateToScreen('dashboard')}
                  className="rounded-lg border border-[#D6CFC7] bg-white p-2 text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#C2410C] transition"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  title="Reset Demo Shops"
                  aria-label="Reset Demo Shops"
                  onClick={handleResetSandbox}
                  className="rounded-lg border border-[#D6CFC7] bg-white p-2 text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#C2410C] transition"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile-only compact tab strip on <md viewports */}
          {!isLanding && (
            <nav className="md:hidden flex items-center gap-5 px-4 overflow-x-auto border-t border-[#EFEAE4]">
              {NAV_TABS.map((tab) => {
                const active = screen === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navigateToScreen(tab.id)}
                    className={`py-2.5 whitespace-nowrap text-xs border-b-[3px] transition ${
                      active
                        ? 'text-[#C2410C] font-bold border-[#EA580C]'
                        : 'text-[#1C1917] font-medium border-transparent'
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
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
            <div>
              <button
                type="button"
                onClick={handleGoBack}
                aria-label="Back"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CFC7] bg-white px-3 py-1.5 text-xs font-bold text-[#57534E] hover:border-[#EA580C] hover:text-[#C2410C] transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            </div>
            {screen === 'dashboard' && (
              <ManageView
                shopContext={shop_context}
                catalog={catalog}
                dailyLogs={daily_logs}
                decisionMemory={decision_memory}
                onSaveDailyLog={handleSaveDailyLog}
                onSimulate14DaysPassed={handleSimulate14DaysPassed}
              />
            )}

            {screen === 'audit' && (
              <CatalogBuckets
                audit={audit}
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
                onAddBatch={handleAddBatch}
                onClearBatch={(itemId, units) =>
                  jumpToSimulator({
                    itemId,
                    mode: 'discount',
                    discountIntent: 'clear_stock',
                    clearUnits: units,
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

      {itemModal && (
        <InventoryEditorModal
          item={itemModal.mode === 'edit' ? itemModal.item : null}
          defaultSpoilage={profile.default_w}
          onSave={handleSaveItem}
          onClose={() => setItemModal(null)}
        />
      )}
    </div>
  );
}

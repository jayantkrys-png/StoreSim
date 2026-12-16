/**
 * In-app navigation & Browser History API sync helpers.
 */

export const VALID_SCREENS = ['landing', 'dashboard', 'audit', 'stock', 'simulator'];

export const INITIAL_NAV_STATE = {
  currentScreen: 'landing',
  screenHistory: [],
};

export function navigateTo(navState, nextScreen) {
  if (!nextScreen || nextScreen === navState.currentScreen) {
    return navState;
  }
  return {
    currentScreen: nextScreen,
    screenHistory: [...navState.screenHistory, navState.currentScreen],
  };
}

export function goBack(navState) {
  if (navState.screenHistory.length > 0) {
    const previousScreen = navState.screenHistory[navState.screenHistory.length - 1];
    return {
      currentScreen: previousScreen,
      screenHistory: navState.screenHistory.slice(0, -1),
    };
  }

  if (navState.currentScreen === 'dashboard') {
    return {
      currentScreen: 'landing',
      screenHistory: [],
    };
  }

  if (navState.currentScreen === 'landing') {
    return navState;
  }

  return {
    currentScreen: 'dashboard',
    screenHistory: [],
  };
}

export function parseScreenFromHash(hash = '') {
  const cleaned = String(hash || '').replace(/^#/, '').trim();
  return VALID_SCREENS.includes(cleaned) ? cleaned : null;
}

/**
 * Syncs DukaanSim screens, simulatorMode, and itemId with window.history (pushState / replaceState / popstate).
 */
export function createBrowserHistorySync(win, onStateChange) {
  let depth = 0;
  let current = { screen: 'landing', simulatorMode: null, itemId: null };

  function handlePopState(event) {
    const nextScreen =
      (event?.state?.screen && VALID_SCREENS.includes(event.state.screen) && event.state.screen) ||
      parseScreenFromHash(win.location?.hash) ||
      'landing';

    const nextState = {
      screen: nextScreen,
      simulatorMode: event?.state?.simulatorMode ?? null,
      itemId: event?.state?.itemId ?? null,
    };

    depth = Math.max(0, depth - 1);
    current = nextState;
    onStateChange({ ...nextState, fromPopstate: true });
  }

  function init(defaultScreen = 'landing') {
    const hashScreen = parseScreenFromHash(win.location?.hash);
    const initialScreen = hashScreen || defaultScreen;

    if (initialScreen !== 'landing') {
      // Seed a base landing entry underneath so Back from dashboard steps to landing first
      win.history.replaceState(
        { screen: 'landing', simulatorMode: null, itemId: null },
        '',
        '#landing'
      );
      const entry = {
        screen: initialScreen,
        simulatorMode: initialScreen === 'simulator' ? 'price_change' : null,
        itemId: null,
      };
      win.history.pushState(entry, '', `#${initialScreen}`);
      depth = 1;
      current = entry;
    } else {
      const entry = { screen: 'landing', simulatorMode: null, itemId: null };
      win.history.replaceState(entry, '', '#landing');
      depth = 0;
      current = entry;
    }

    win.addEventListener('popstate', handlePopState);
    return current;
  }

  function push({ screen, simulatorMode = null, itemId = null }) {
    if (!VALID_SCREENS.includes(screen)) return;
    if (
      current.screen === screen &&
      current.simulatorMode === simulatorMode &&
      current.itemId === itemId
    ) {
      return;
    }

    const entry = { screen, simulatorMode, itemId };
    win.history.pushState(entry, '', `#${screen}`);
    depth += 1;
    current = entry;
    onStateChange({ ...entry, fromPopstate: false });
  }

  function back() {
    if (depth > 0) {
      win.history.back();
      return;
    }
    if (current.screen !== 'landing') {
      const entry = { screen: 'landing', simulatorMode: null, itemId: null };
      win.history.replaceState(entry, '', '#landing');
      current = entry;
      onStateChange({ ...entry, fromPopstate: true });
    }
  }

  function destroy() {
    win.removeEventListener('popstate', handlePopState);
  }

  return {
    init,
    push,
    back,
    destroy,
    getState: () => current,
    getDepth: () => depth,
  };
}

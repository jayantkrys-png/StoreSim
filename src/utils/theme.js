export const THEME_STORAGE_KEY = 'dukaansim_theme';

export function loadSavedTheme(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme, doc = globalThis.document, storage = globalThis.localStorage) {
  const next = theme === 'dark' ? 'dark' : 'light';
  if (doc?.documentElement) {
    if (next === 'dark') {
      doc.documentElement.classList.add('dark');
    } else {
      doc.documentElement.classList.remove('dark');
    }
  }
  try {
    storage?.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage write errors
  }
  return next;
}

export function toggleTheme(currentTheme, doc = globalThis.document, storage = globalThis.localStorage) {
  const next = currentTheme === 'dark' ? 'light' : 'dark';
  return applyTheme(next, doc, storage);
}

export const COMPETITION_PLAIN_LABELS = {
  Low: 'Few Shops Nearby',
  Medium: 'Some Shops Nearby',
  High: 'Many Shops Nearby',
};

export function formatCompetitionLabel(competition) {
  return COMPETITION_PLAIN_LABELS[competition] || 'Some Shops Nearby';
}

export function formatCrowdLabel(densityLabel) {
  if (densityLabel === 'High Crowd') return 'Very Busy';
  if (densityLabel === 'Medium Crowd') return 'Normal Crowd';
  if (densityLabel === 'Quiet Area') return 'Quiet Area';
  return densityLabel || 'Normal Crowd';
}

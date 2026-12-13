import type { AppSettings, FavoritePlace, HistoryEntry, OfflineZone } from '../types';

const KEYS = {
  SETTINGS: 'ivoirgps_settings_v1',
  FAVORITES: 'ivoirgps_favorites_v1',
  HISTORY: 'ivoirgps_history_v1',
  OFFLINE_ZONES: 'ivoirgps_offline_zones_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  units: 'metres',
  coordFormat: 'decimal',
  defaultMapType: 'satellite',
  notifications: true,
  locationConsent: true,
  highPrecisionMode: true,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota error
  }
}

export function loadFavorites(): FavoritePlace[] {
  try {
    const raw = localStorage.getItem(KEYS.FAVORITES);
    return raw ? (JSON.parse(raw) as FavoritePlace[]) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: FavoritePlace[]) {
  try {
    localStorage.setItem(KEYS.FAVORITES, JSON.stringify(favorites));
  } catch {
    // Ignore storage quota error
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(history: HistoryEntry[]) {
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(history.slice(0, 200)));
  } catch {
    // Ignore storage quota error
  }
}

export function loadOfflineZones(): OfflineZone[] {
  try {
    const raw = localStorage.getItem(KEYS.OFFLINE_ZONES);
    return raw ? (JSON.parse(raw) as OfflineZone[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineZones(zones: OfflineZone[]) {
  try {
    localStorage.setItem(KEYS.OFFLINE_ZONES, JSON.stringify(zones));
  } catch {
    // Ignore storage quota error
  }
}

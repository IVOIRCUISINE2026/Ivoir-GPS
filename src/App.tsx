import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Info,
  Layers,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Ruler,
  Settings,
  Share2,
  Trees,
  WifiOff,
} from 'lucide-react';
import { AboutScreen } from './components/AboutScreen';
import { CompassDial } from './components/CompassDial';
import { EnvironmentScreen } from './components/EnvironmentScreen';
import { FavoritesScreen } from './components/FavoritesScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { MapViewport } from './components/MapViewport';
import { PositionDetailsScreen } from './components/PositionDetailsScreen';
import { SaveFavoriteModal } from './components/SaveFavoriteModal';
import { SettingsScreen } from './components/SettingsScreen';
import { ShareModal } from './components/ShareModal';
import { useHighPrecisionLocation } from './hooks/useHighPrecisionLocation';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { analyzeEnvironment } from './services/environmentAnalyzer';
import {
  loadFavorites,
  loadHistory,
  loadOfflineZones,
  loadSettings,
  saveFavorites,
  saveHistory,
  saveOfflineZones,
  saveSettings,
} from './services/persistence';
import type {
  AnalysisRadius,
  AppScreen,
  AppSettings,
  EnvironmentLayerKey,
  EnvironmentReport,
  FavoritePlace,
  GpsReading,
  HistoryEntry,
  MapTypeOption,
  MeasurePoint,
  OfflineZone,
} from './types';
import {
  bearingDegrees,
  cardinalDirection,
  formatAltitude,
  formatDistance,
  formatDualCoord,
  formatTimestampFR,
  haversineDistance,
} from './utils/geo';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
const MAPS_LIBRARIES = ['marker', 'elevation', 'geocoding'];

const MAP_TYPE_ORDER: MapTypeOption[] = ['satellite', 'hybrid', 'roadmap', 'terrain'];
const MAP_TYPE_LABELS: Record<MapTypeOption, string> = {
  satellite: 'Satellite',
  hybrid: 'Hybride',
  roadmap: 'Plan',
  terrain: 'Relief',
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [favorites, setFavorites] = useState<FavoritePlace[]>(() => loadFavorites());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [offlineZones, setOfflineZones] = useState<OfflineZone[]>(() => loadOfflineZones());

  const [screen, setScreen] = useState<AppScreen>('carte');
  const [mapType, setMapType] = useState<MapTypeOption>(settings.defaultMapType);
  const [followUser, setFollowUser] = useState(true);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; key: number } | null>(
    null
  );
  const [address, setAddress] = useState<string | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);

  // Modals
  const [shareOpen, setShareOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<{
    reading: GpsReading;
    address: string | null;
  } | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);

  // Environmental analysis state
  const [analysisRadius, setAnalysisRadius] = useState<AnalysisRadius>(100);
  const [envReport, setEnvReport] = useState<EnvironmentReport | null>(null);
  const [envLoading, setEnvLoading] = useState(false);
  const [showRadiusRing, setShowRadiusRing] = useState(true);
  const [activeLayers, setActiveLayers] = useState<Record<EnvironmentLayerKey, boolean>>({
    vegetation: false,
    habitations: false,
    voies: false,
    eau: false,
    equipements: false,
  });

  // Distance measurement state
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<MeasurePoint[]>([]);

  // Listen for Google Maps quota exceeded event (Case A)
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Automatically record validated ≤ 5 m fix to history
  const handleValidatedFix = useCallback(
    (fix: GpsReading) => {
      setHistory((prev) => {
        const last = prev[0];
        if (last && haversineDistance(last, fix) < 5 && Date.now() - last.timestamp < 30000) {
          return prev;
        }
        const nextEntry: HistoryEntry = {
          id: `${fix.timestamp}-${Math.random().toString(36).slice(2, 6)}`,
          lat: fix.lat,
          lng: fix.lng,
          altitude: fix.altitude,
          accuracy: fix.accuracy,
          heading: fix.heading,
          isExactValidated: true,
          address: address ?? undefined,
          timestamp: fix.timestamp,
        };
        const updated = [nextEntry, ...prev].slice(0, 200);
        saveHistory(updated);
        return updated;
      });

      if (settings.notifications) {
        showToast(`Précision atteinte : ±${fix.accuracy.toFixed(1)} m`);
      }
    },
    [address, settings.notifications, showToast]
  );

  const {
    reading,
    geoError,
    activePresetId,
    refreshPosition,
    selectFieldPreset,
    updateSeaLevelAltitude,
  } = useHighPrecisionLocation({
    consentGranted: settings.locationConsent,
    highPrecisionMode: settings.highPrecisionMode,
    onValidatedFix: handleValidatedFix,
  });

  // Persist settings, favorites, history, offline zones
  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    setMapType(next.defaultMapType);
  }, []);

  const handleAddFavorite = useCallback(
    (place: FavoritePlace) => {
      setFavorites((prev) => {
        const next = [place, ...prev];
        saveFavorites(next);
        return next;
      });
      showToast(`« ${place.name} » enregistré dans vos favoris`);
    },
    [showToast]
  );

  const handleDeleteFavorite = useCallback(
    (id: string) => {
      setFavorites((prev) => {
        const next = prev.filter((f) => f.id !== id);
        saveFavorites(next);
        return next;
      });
      showToast('Lieu retiré des favoris');
    },
    [showToast]
  );

  const handleCaptureHistoryNow = useCallback(() => {
    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lat: reading.lat,
      lng: reading.lng,
      altitude: reading.altitude,
      accuracy: reading.accuracy,
      heading: reading.heading,
      isExactValidated: reading.isExactValidated,
      address: address ?? undefined,
      timestamp: reading.timestamp,
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 200);
      saveHistory(next);
      return next;
    });
    showToast('Position enregistrée dans l’historique');
  }, [reading, address, showToast]);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
    showToast('Historique effacé');
  }, [showToast]);

  const handleDeleteHistoryEntry = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.id !== id);
      saveHistory(next);
      return next;
    });
  }, []);

  const handleAddOfflineZone = useCallback(
    (zone: OfflineZone) => {
      setOfflineZones((prev) => {
        const filtered = prev.filter((z) => z.id !== zone.id);
        const next = [zone, ...filtered];
        saveOfflineZones(next);
        return next;
      });
      showToast(`Zone « ${zone.name} » mise en cache hors ligne`);
    },
    [showToast]
  );

  const handleRemoveOfflineZone = useCallback((id: string) => {
    setOfflineZones((prev) => {
      const next = prev.filter((z) => z.id !== id);
      saveOfflineZones(next);
      return next;
    });
  }, []);

  // Run environment analysis when opening environment tab or radius changes (keyed to ~110m grid)
  const roundedEnvKey = `${reading.lat.toFixed(3)},${reading.lng.toFixed(3)},${analysisRadius}`;
  const latestCoordsRef = useRef({ lat: reading.lat, lng: reading.lng });
  latestCoordsRef.current = { lat: reading.lat, lng: reading.lng };
  const lastEnvKeyRef = useRef<string | null>(null);

  const runEnvAnalysis = useCallback(
    async (forceRefresh = false) => {
      const { lat, lng } = latestCoordsRef.current;
      lastEnvKeyRef.current = roundedEnvKey;
      setEnvLoading(true);
      try {
        const result = await analyzeEnvironment(lat, lng, analysisRadius, {
          forceRefresh,
        });
        setEnvReport(result);
      } finally {
        setEnvLoading(false);
      }
    },
    [roundedEnvKey, analysisRadius]
  );

  useEffect(() => {
    if (lastEnvKeyRef.current === roundedEnvKey) return;
    if (screen === 'environnement' || lastEnvKeyRef.current === null) {
      void runEnvAnalysis(false);
    }
  }, [screen, roundedEnvKey, runEnvAnalysis]);

  const handleCopyCoordinates = useCallback(async () => {
    const dual = formatDualCoord(reading.lat, reading.lng);
    const text = `Lat: ${dual.latDec} (${dual.latDms}) | Lon: ${dual.lngDec} (${dual.lngDms}) | Alt: ${formatAltitude(reading.altitude, settings.units)} | Précision: ±${reading.accuracy.toFixed(1)} m`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      showToast('Coordonnées copiées dans le presse-papiers');
      window.setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      showToast('Copie impossible sur ce navigateur');
    }
  }, [reading, settings.units, showToast]);

  const handleCycleMapType = useCallback(() => {
    setMapType((curr) => {
      const idx = MAP_TYPE_ORDER.indexOf(curr);
      const next = MAP_TYPE_ORDER[(idx + 1) % MAP_TYPE_ORDER.length];
      showToast(`Carte : ${MAP_TYPE_LABELS[next]}`);
      return next;
    });
  }, [showToast]);

  const handleRefreshAction = useCallback(() => {
    setFollowUser(true);
    setRecenterSignal((n) => n + 1);
    refreshPosition();
    showToast('Actualisation GNSS haute précision...');
  }, [refreshPosition, showToast]);

  const handleToggleLayer = useCallback((layer: EnvironmentLayerKey) => {
    setActiveLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const handleAddMeasurePoint = useCallback((pt: MeasurePoint) => {
    setMeasurePoints((prev) => {
      if (prev.length >= 2) return [pt];
      return [...prev, pt];
    });
  }, []);

  const handleFocusLocation = useCallback((lat: number, lng: number) => {
    setFollowUser(false);
    setFocusCoords({ lat, lng, key: Date.now() });
    setScreen('carte');
  }, []);

  const dual = useMemo(
    () => formatDualCoord(reading.lat, reading.lng),
    [reading.lat, reading.lng]
  );

  const measureDistance =
    measurePoints.length >= 2 ? haversineDistance(measurePoints[0], measurePoints[1]) : null;
  const measureBearing =
    measurePoints.length >= 2 ? bearingDegrees(measurePoints[0], measurePoints[1]) : null;

  const navItems: Array<{ id: AppScreen; label: string; icon: React.ReactNode }> = [
    { id: 'carte', label: 'Carte', icon: <MapIcon className="w-5 h-5" /> },
    { id: 'details', label: 'Position', icon: <Crosshair className="w-5 h-5" /> },
    { id: 'environnement', label: 'Environnement', icon: <Trees className="w-5 h-5" /> },
    { id: 'favoris', label: 'Favoris', icon: <Bookmark className="w-5 h-5" /> },
    { id: 'historique', label: 'Historique', icon: <Clock className="w-5 h-5" /> },
    { id: 'parametres', label: 'Paramètres', icon: <Settings className="w-5 h-5" /> },
    { id: 'apropos', label: 'À propos', icon: <Info className="w-5 h-5" /> },
  ];

  // Mobile bottom navigation uses 5 concise destinations to fit thumb ergonomics cleanly
  const mobilePrimaryTabs: Array<{ id: AppScreen; label: string; icon: React.ReactNode }> = [
    { id: 'carte', label: 'Carte', icon: <MapIcon className="w-5 h-5" /> },
    { id: 'details', label: 'Position', icon: <Crosshair className="w-5 h-5" /> },
    { id: 'environnement', label: 'Environ.', icon: <Trees className="w-5 h-5" /> },
    { id: 'favoris', label: 'Favoris', icon: <Bookmark className="w-5 h-5" /> },
    { id: 'parametres', label: 'Réglages', icon: <Settings className="w-5 h-5" /> },
  ];

  const activeShareReading = shareTarget?.reading ?? reading;
  const activeShareAddress = shareTarget ? shareTarget.address : address;

  const handleUserPan = useCallback(() => {
    setFollowUser(false);
  }, []);

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="fr"
      region="CI"
      libraries={MAPS_LIBRARIES}
    >
      <div className="h-screen w-screen overflow-hidden flex flex-col bg-white text-[#333333]">
        {/* Required Demo Key Quota Banner (Case A) */}
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-xs">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Desktop Left Sidebar */}
          <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-neutral-200 bg-white">
            <div className="h-16 px-5 border-b border-neutral-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setScreen('carte')}
                className="flex items-center gap-2.5 text-left"
              >
                <span className="w-9 h-9 rounded-xl bg-[#FF8C00] flex items-center justify-center text-white shadow-xs">
                  <Crosshair className="w-5 h-5" />
                </span>
                <span className="font-display text-lg font-extrabold tracking-tight text-[#333333] whitespace-nowrap">
                  Ivoir’GPS
                </span>
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Navigation principale">
              {navItems.map((item) => {
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScreen(item.id)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FF8C00] text-white shadow-xs'
                        : 'text-[#333333] hover:bg-neutral-100'
                    }`}
                  >
                    <span className={active ? 'text-white' : 'text-[#FF8C00]'}>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-neutral-200 text-xs text-neutral-500 space-y-1">
              <div className="font-semibold text-[#333333]">Jean Cyrille Ahoret</div>
              <div className="font-mono tabular-nums">Contact : 0704002387</div>
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="flex-1 min-w-0 relative flex flex-col overflow-hidden">
            {/* Compact Mobile Top Header (keeps aggregate sticky height <= 15% viewport) */}
            <header className="lg:hidden h-12 shrink-0 px-3 border-b border-neutral-200 bg-white flex items-center justify-between gap-2 z-30">
              <button
                type="button"
                onClick={() => setScreen('carte')}
                className="flex items-center gap-2 shrink-0"
              >
                <span className="w-7 h-7 rounded-lg bg-[#FF8C00] flex items-center justify-center text-white">
                  <Crosshair className="w-4 h-4" />
                </span>
                <span className="font-display text-base font-extrabold text-[#333333] whitespace-nowrap">
                  Ivoir’GPS
                </span>
              </button>

              <div className="flex items-center gap-1.5 min-w-0">
                {!isOnline && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-semibold whitespace-nowrap">
                    <WifiOff className="w-3 h-3" />
                    Hors ligne
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setScreen('historique')}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
                    screen === 'historique'
                      ? 'bg-[#FF8C00] text-white'
                      : 'text-[#333333] hover:bg-neutral-100'
                  }`}
                  aria-label="Historique"
                >
                  <Clock className="w-3.5 h-3.5 text-[#FF8C00]" />
                  <span>Hist.</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('apropos')}
                  className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center ${
                    screen === 'apropos'
                      ? 'bg-[#FF8C00] text-white'
                      : 'text-[#333333] hover:bg-neutral-100'
                  }`}
                  aria-label="À propos"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Primary Screen Area */}
            <div className="flex-1 min-h-0 relative overflow-hidden">
              {screen === 'carte' && (
                <div className="h-full w-full flex flex-col lg:flex-row relative overflow-hidden">
                  {/* Fullscreen Map Container */}
                  <div className="flex-1 min-h-0 relative">
                    <MapViewport
                      reading={reading}
                      mapType={mapType}
                      recenterSignal={recenterSignal}
                      followUser={followUser}
                      onUserPan={handleUserPan}
                      analysisRadius={analysisRadius}
                      showRadiusRing={showRadiusRing}
                      activeLayers={activeLayers}
                      environmentFeatures={envReport?.features ?? []}
                      measureMode={measureMode}
                      measurePoints={measurePoints}
                      onAddMeasurePoint={handleAddMeasurePoint}
                      onSeaLevelAltitude={updateSeaLevelAltitude}
                      onReverseAddress={setAddress}
                      isOnline={isOnline}
                      quotaExceeded={quotaExceeded}
                      focusCoords={focusCoords}
                    />

                    {/* Top Floating Status Bar on Map */}
                    <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2 z-20">
                      {/* Precision Indicator Badge */}
                      <div className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-white/95 backdrop-blur-md border border-neutral-200 px-3.5 py-2 shadow-sm">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap ${
                            reading.isExactValidated
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#FF8C00] text-white'
                          }`}
                        >
                          {reading.isExactValidated ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          )}
                          {reading.isExactValidated
                            ? 'Précision atteinte'
                            : 'Amélioration en cours'}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#333333] tabular-nums">
                          ±{reading.accuracy.toFixed(1)} m
                        </span>
                      </div>

                      {/* Map controls: Compass badge, Measure tool, Recenter */}
                      <div className="pointer-events-auto flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMeasureMode((m) => !m);
                            if (measureMode) setMeasurePoints([]);
                          }}
                          className={`min-h-[44px] px-3.5 rounded-2xl border shadow-sm text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            measureMode
                              ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                              : 'bg-white/95 backdrop-blur-md text-[#333333] border-neutral-200 hover:bg-white'
                          }`}
                        >
                          <Ruler className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {measureMode ? 'Mesure active' : 'Distance'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFollowUser(true);
                            setRecenterSignal((n) => n + 1);
                          }}
                          className={`min-w-[44px] min-h-[44px] rounded-2xl border shadow-sm flex items-center justify-center transition-colors ${
                            followUser
                              ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                              : 'bg-white/95 backdrop-blur-md text-[#FF8C00] border-neutral-200 hover:bg-white'
                          }`}
                          aria-label="Recentrer sur ma position"
                          title="Recentrer sur ma position"
                        >
                          <Crosshair className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    {/* Active distance measurement HUD */}
                    {measureMode && (
                      <div className="absolute top-16 left-3 right-3 sm:right-auto sm:max-w-sm z-20 rounded-2xl bg-white/95 backdrop-blur-md border border-[#FF8C00] p-3.5 shadow-md">
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-xs font-bold text-[#333333]">
                            Mesure de distance (2 points)
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMeasurePoints([]);
                              setMeasureMode(false);
                            }}
                            className="text-xs font-semibold text-[#FF8C00]"
                          >
                            Fermer
                          </button>
                        </div>
                        <p className="text-[11px] text-neutral-600 mt-0.5">
                          {measurePoints.length === 0
                            ? 'Touchez le point de départ (A) sur la carte.'
                            : measurePoints.length === 1
                              ? 'Touchez le point d’arrivée (B) sur la carte.'
                              : `Distance : ${formatDistance(measureDistance ?? 0, settings.units)} · Cap ${Math.round(measureBearing ?? 0)}° (${cardinalDirection(measureBearing)})`}
                        </p>
                      </div>
                    )}

                    {/* Mobile Position Info Sheet (above bottom nav) */}
                    <div className="lg:hidden absolute left-2.5 right-2.5 bottom-2 z-20 rounded-3xl bg-white/95 backdrop-blur-md border border-neutral-200 shadow-lg p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs sm:text-sm font-bold text-[#333333] truncate tabular-nums">
                            {dual.latDec} / {dual.lngDec}
                          </div>
                          <div className="font-mono text-[11px] text-neutral-600 truncate tabular-nums">
                            {dual.latDms} · {dual.lngDms} · Alt {formatAltitude(reading.altitude, settings.units)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMobileSheetExpanded((v) => !v)}
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-neutral-100 flex items-center justify-center text-[#333333] shrink-0"
                          aria-label={mobileSheetExpanded ? 'Réduire' : 'Déplier'}
                        >
                          {mobileSheetExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronUp className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {mobileSheetExpanded && (
                        <div className="mt-2.5 pt-2.5 border-t border-neutral-100 space-y-2 text-xs">
                          <div className="flex items-center justify-between text-neutral-600">
                            <span>Horodatage</span>
                            <span className="font-mono text-[#333333] tabular-nums">
                              {formatTimestampFR(reading.timestamp)}
                            </span>
                          </div>
                          {address && (
                            <div className="text-neutral-700 truncate">
                              Lieu : <span className="font-semibold">{address}</span>
                            </div>
                          )}
                          {!reading.isExactValidated && (
                            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-[#333333]">
                              Sortez à l’extérieur à ciel dégagé et évitez les bâtiments denses pour atteindre ≤ 5 m.
                            </div>
                          )}
                        </div>
                      )}

                      {/* 5 Required Action Buttons */}
                      <div className="mt-3 grid grid-cols-5 gap-1.5">
                        <button
                          type="button"
                          onClick={handleRefreshAction}
                          className="min-h-[44px] rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white flex flex-col items-center justify-center p-1 transition-colors"
                          title="Actualiser ma position"
                        >
                          <RefreshCw className="w-4 h-4" />
                          <span className="text-[10px] font-semibold mt-0.5 leading-none">Actualiser</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyCoordinates()}
                          className="min-h-[44px] rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] flex flex-col items-center justify-center p-1 transition-colors"
                          title="Copier les coordonnées"
                        >
                          {copiedCoords ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4 text-[#FF8C00]" />
                          )}
                          <span className="text-[10px] font-semibold mt-0.5 leading-none">Copier</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShareTarget(null);
                            setShareOpen(true);
                          }}
                          className="min-h-[44px] rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] flex flex-col items-center justify-center p-1 transition-colors"
                          title="Partager ma position"
                        >
                          <Share2 className="w-4 h-4 text-[#FF8C00]" />
                          <span className="text-[10px] font-semibold mt-0.5 leading-none">Partager</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSaveOpen(true)}
                          className="min-h-[44px] rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] flex flex-col items-center justify-center p-1 transition-colors"
                          title="Enregistrer le lieu"
                        >
                          <Bookmark className="w-4 h-4 text-[#FF8C00]" />
                          <span className="text-[10px] font-semibold mt-0.5 leading-none">Sauver</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCycleMapType}
                          className="min-h-[44px] rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] flex flex-col items-center justify-center p-1 transition-colors"
                          title="Changer de type de carte"
                        >
                          <Layers className="w-4 h-4 text-[#FF8C00]" />
                          <span className="text-[10px] font-semibold mt-0.5 leading-none">
                            {MAP_TYPE_LABELS[mapType]}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Desktop Right Position & Quick Analysis Panel */}
                  <aside className="hidden lg:flex flex-col w-[390px] shrink-0 border-l border-neutral-200 bg-white overflow-y-auto p-5 space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h1 className="text-lg font-bold text-[#333333]">Position actuelle</h1>
                        <p className="text-xs text-neutral-600 mt-0.5 line-clamp-2">
                          {address ||
                            (reading.sourceMode === 'simulation'
                              ? 'Mode démonstration terrain · Côte d’Ivoire'
                              : 'Acquisition GNSS multi-constellation')}
                        </p>
                      </div>
                      <CompassDial heading={reading.heading} size="sm" />
                    </div>

                    {/* Position Info Card */}
                    <div className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold ${
                            reading.isExactValidated
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#FF8C00] text-white'
                          }`}
                        >
                          {reading.isExactValidated ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          )}
                          {reading.isExactValidated
                            ? 'Précision atteinte'
                            : 'Amélioration en cours'}
                        </span>
                        <span className="font-mono text-sm font-bold text-[#333333] tabular-nums">
                          ±{reading.accuracy.toFixed(1)} m
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 pt-1">
                        <div className="rounded-2xl bg-white border border-neutral-200/80 px-3.5 py-2.5">
                          <div className="text-[11px] text-neutral-500">Latitude</div>
                          <div className="font-mono text-sm font-bold text-[#333333] tabular-nums">
                            {dual.latDec}{' '}
                            <span className="text-neutral-500 font-normal">/ {dual.latDms}</span>
                          </div>
                        </div>
                        <div className="rounded-2xl bg-white border border-neutral-200/80 px-3.5 py-2.5">
                          <div className="text-[11px] text-neutral-500">Longitude</div>
                          <div className="font-mono text-sm font-bold text-[#333333] tabular-nums">
                            {dual.lngDec}{' '}
                            <span className="text-neutral-500 font-normal">/ {dual.lngDms}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="rounded-2xl bg-white border border-neutral-200/80 px-3.5 py-2.5">
                            <div className="text-[11px] text-neutral-500">Altitude (NMM)</div>
                            <div className="font-mono text-sm font-bold text-[#333333] tabular-nums">
                              {formatAltitude(reading.altitude, settings.units)}
                            </div>
                          </div>
                          <div className="rounded-2xl bg-white border border-neutral-200/80 px-3.5 py-2.5">
                            <div className="text-[11px] text-neutral-500">Mesures Kalman</div>
                            <div className="font-mono text-sm font-bold text-[#333333] tabular-nums">
                              {reading.sampleCount} éch.
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-neutral-500 flex items-center justify-between pt-1">
                        <span>Horodatage</span>
                        <span className="font-mono text-[#333333] tabular-nums">
                          {formatTimestampFR(reading.timestamp)}
                        </span>
                      </div>

                      {!reading.isExactValidated && (
                        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-[#333333]">
                          <div className="font-semibold">Conseils pour ≤ 5 m :</div>
                          <p className="text-[11px] text-neutral-700 mt-0.5">
                            Sortez à l’extérieur à ciel dégagé, activez le GPS et éloignez-vous des bâtiments ou arbres denses.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* 5 Required Action Buttons */}
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleRefreshAction}
                        className="w-full min-h-[46px] rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Actualiser ma position
                      </button>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyCoordinates()}
                          className="min-h-[44px] px-3 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                          {copiedCoords ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4 text-[#FF8C00]" />
                          )}
                          Copier les coord.
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShareTarget(null);
                            setShareOpen(true);
                          }}
                          className="min-h-[44px] px-3 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                          <Share2 className="w-4 h-4 text-[#FF8C00]" />
                          Partager position
                        </button>

                        <button
                          type="button"
                          onClick={() => setSaveOpen(true)}
                          className="min-h-[44px] px-3 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                          <Bookmark className="w-4 h-4 text-[#FF8C00]" />
                          Enregistrer le lieu
                        </button>

                        <button
                          type="button"
                          onClick={handleCycleMapType}
                          className="min-h-[44px] px-3 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                          <Layers className="w-4 h-4 text-[#FF8C00]" />
                          Carte : {MAP_TYPE_LABELS[mapType]}
                        </button>
                      </div>
                    </div>

                    {/* Quick Environment Summary Card */}
                    <div className="rounded-3xl border border-neutral-200 bg-white p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Trees className="w-4 h-4 text-[#FF8C00]" />
                          <span className="text-sm font-bold text-[#333333]">
                            Environnement ({analysisRadius} m)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setScreen('environnement')}
                          className="text-xs font-semibold text-[#FF8C00] hover:underline"
                        >
                          Rapport complet
                        </button>
                      </div>

                      {envReport ? (
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-2xl bg-neutral-50 p-2.5">
                            <div className="text-neutral-500">Végétation</div>
                            <div className="font-bold text-[#333333] mt-0.5 truncate">
                              {envReport.vegetation.vegetatedPercent}% · {envReport.vegetation.dominantType}
                            </div>
                          </div>
                          <div className="rounded-2xl bg-neutral-50 p-2.5">
                            <div className="text-neutral-500">Habitations</div>
                            <div className="font-bold text-[#333333] mt-0.5 tabular-nums">
                              {envReport.habitations.count} ({envReport.habitations.densityLabel})
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-neutral-500">
                          Analyse environnementale en cours...
                        </div>
                      )}
                    </div>

                    {/* Map Layers quick toggle */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-[#333333] flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-[#FF8C00]" />
                        <span>Calques rapides sur la carte</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['vegetation', 'Végétation'],
                            ['habitations', 'Habitations'],
                            ['voies', 'Voies'],
                            ['eau', 'Eau'],
                            ['equipements', 'Équipements'],
                          ] as Array<[EnvironmentLayerKey, string]>
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleToggleLayer(key)}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors ${
                              activeLayers[key]
                                ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                                : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </aside>
                </div>
              )}

              {screen === 'details' && (
                <PositionDetailsScreen
                  reading={reading}
                  address={address}
                  geoError={geoError}
                  settings={settings}
                  activePresetId={activePresetId}
                  onSelectPreset={(id) => {
                    selectFieldPreset(id);
                    setFollowUser(true);
                  }}
                  onRefresh={handleRefreshAction}
                  onCopy={() => void handleCopyCoordinates()}
                  measureMode={measureMode}
                  measurePoints={measurePoints}
                  onToggleMeasureMode={() => setMeasureMode((m) => !m)}
                  onClearMeasure={() => setMeasurePoints([])}
                  onUseCurrentAsMeasureStart={() => {
                    setMeasurePoints([
                      { lat: reading.lat, lng: reading.lng, label: 'Ma position' },
                    ]);
                    setMeasureMode(true);
                    setScreen('carte');
                  }}
                  onOpenMap={() => setScreen('carte')}
                />
              )}

              {screen === 'environnement' && (
                <EnvironmentScreen
                  report={envReport}
                  loading={envLoading}
                  radius={analysisRadius}
                  onRadiusChange={setAnalysisRadius}
                  onRefresh={() => void runEnvAnalysis(true)}
                  activeLayers={activeLayers}
                  onToggleLayer={handleToggleLayer}
                  showRadiusRing={showRadiusRing}
                  onToggleRadiusRing={() => setShowRadiusRing((v) => !v)}
                  onViewOnMap={() => setScreen('carte')}
                  settings={settings}
                />
              )}

              {screen === 'favoris' && (
                <FavoritesScreen
                  favorites={favorites}
                  currentReading={reading}
                  settings={settings}
                  onFocusLocation={handleFocusLocation}
                  onDeleteFavorite={handleDeleteFavorite}
                  onShareFavorite={(fav) => {
                    setShareTarget({
                      reading: {
                        ...reading,
                        lat: fav.lat,
                        lng: fav.lng,
                        altitude: fav.altitude,
                        accuracy: fav.accuracy,
                        timestamp: fav.createdAt,
                      },
                      address: fav.address || fav.name,
                    });
                    setShareOpen(true);
                  }}
                  onOpenSaveCurrent={() => setSaveOpen(true)}
                />
              )}

              {screen === 'historique' && (
                <HistoryScreen
                  history={history}
                  settings={settings}
                  onCaptureNow={handleCaptureHistoryNow}
                  onClearHistory={handleClearHistory}
                  onDeleteEntry={handleDeleteHistoryEntry}
                  onFocusLocation={handleFocusLocation}
                />
              )}

              {screen === 'parametres' && (
                <SettingsScreen
                  settings={settings}
                  onUpdateSettings={updateSettings}
                  offlineZones={offlineZones}
                  onAddOfflineZone={handleAddOfflineZone}
                  onRemoveOfflineZone={handleRemoveOfflineZone}
                  currentReading={reading}
                />
              )}

              {screen === 'apropos' && <AboutScreen />}
            </div>

            {/* Mobile Bottom Navigation Bar */}
            <nav
              className="lg:hidden h-16 shrink-0 bg-white/95 backdrop-blur-md border-t border-neutral-200 grid grid-cols-5 items-center pb-safe z-30"
              aria-label="Navigation mobile"
            >
              {mobilePrimaryTabs.map((tab) => {
                const active = screen === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScreen(tab.id)}
                    className={`min-h-[44px] flex flex-col items-center justify-center transition-colors ${
                      active ? 'text-[#FF8C00]' : 'text-neutral-500 hover:text-[#333333]'
                    }`}
                  >
                    {tab.icon}
                    <span className="text-[10px] font-semibold mt-0.5 tracking-tight">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </main>
        </div>

        {/* Non-intrusive Toast Notification */}
        {toastMessage && (
          <div
            role="status"
            className="fixed top-14 lg:top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#333333] text-white px-4 py-2.5 text-xs font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[#FF8C00]" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Modals */}
        <ShareModal
          open={shareOpen}
          onClose={() => {
            setShareOpen(false);
            setShareTarget(null);
          }}
          reading={activeShareReading}
          address={activeShareAddress}
          settings={settings}
        />

        <SaveFavoriteModal
          open={saveOpen}
          onClose={() => setSaveOpen(false)}
          reading={reading}
          address={address}
          onSave={handleAddFavorite}
        />
      </div>
    </APIProvider>
  );
}

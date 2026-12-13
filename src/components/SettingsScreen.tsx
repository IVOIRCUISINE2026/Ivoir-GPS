import React, { useState } from 'react';
import { Bell, CheckCircle2, Download, HardDriveDownload, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import type { AppSettings, GpsReading, MapTypeOption, OfflineZone } from '../types';
import { IVORY_COAST_PRESETS } from '../hooks/useHighPrecisionLocation';
import { analyzeEnvironment } from '../services/environmentAnalyzer';
import { formatTimestampFR } from '../utils/geo';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsScreenProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  offlineZones: OfflineZone[];
  onAddOfflineZone: (zone: OfflineZone) => void;
  onRemoveOfflineZone: (id: string) => void;
  currentReading: GpsReading;
}

const MAP_TYPES: Array<{ id: MapTypeOption; label: string }> = [
  { id: 'satellite', label: 'Satellite' },
  { id: 'hybrid', label: 'Hybride' },
  { id: 'roadmap', label: 'Plan' },
  { id: 'terrain', label: 'Relief' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  offlineZones,
  onAddOfflineZone,
  onRemoveOfflineZone,
  currentReading,
}) => {
  const [downloadingZoneId, setDownloadingZoneId] = useState<string | null>(null);
  const [showIOSInstall, setShowIOSInstall] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const handleDownloadZone = async (
    id: string,
    name: string,
    region: string,
    lat: number,
    lng: number
  ) => {
    setDownloadingZoneId(id);
    try {
      const [r100, r500, r1000] = await Promise.all([
        analyzeEnvironment(lat, lng, 100, { forceRefresh: true }),
        analyzeEnvironment(lat, lng, 500, { forceRefresh: true }),
        analyzeEnvironment(lat, lng, 1000, { forceRefresh: true }),
      ]);
      const totalFeatures =
        r100.features.length + r500.features.length + r1000.features.length;

      onAddOfflineZone({
        id,
        name,
        region,
        lat,
        lng,
        radiusKm: 2,
        sizeMb: Number((1.4 + totalFeatures * 0.03).toFixed(1)),
        downloadedAt: Date.now(),
        cachedFeaturesCount: totalFeatures,
      });
    } finally {
      setDownloadingZoneId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-white px-4 sm:px-6 py-5 pb-24 lg:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="border-b border-neutral-200 pb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#333333]">Paramètres</h1>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1">
              Unités, format des coordonnées, carte et gestion du mode hors ligne
            </p>
          </div>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              Installer Ivoir’GPS
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSInstall((v) => !v)}
              className="min-h-[44px] px-4 py-2 rounded-2xl border border-[#FF8C00] text-[#FF8C00] text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4" />
              Installer sur iPhone
            </button>
          )}
        </div>

        {showIOSInstall && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-[#333333]">
            Dans Safari sur iOS : touchez le bouton <strong>Partager</strong>, puis sélectionnez{' '}
            <strong>Sur l’écran d’accueil</strong> pour installer Ivoir’GPS hors ligne.
          </div>
        )}

        {/* Units & Coordinate Format */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#333333]">Unités de mesure</h2>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'metres', label: 'Mètres (m / km)' },
                  { id: 'pieds', label: 'Pieds (pi / mi)' },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, units: u.id })}
                  className={`min-h-[44px] px-3 rounded-2xl text-xs font-semibold border transition-colors ${
                    settings.units === u.id
                      ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                      : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#333333]">Format des coordonnées</h2>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'decimal', label: 'Décimal (-4.0083°)' },
                  { id: 'dms', label: 'DMS (4°0\'30"O)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, coordFormat: f.id })}
                  className={`min-h-[44px] px-3 rounded-2xl text-xs font-semibold border transition-colors ${
                    settings.coordFormat === f.id
                      ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                      : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Default map type */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#333333]">Type de carte par défaut</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MAP_TYPES.map((mt) => (
              <button
                key={mt.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, defaultMapType: mt.id })}
                className={`min-h-[44px] px-3 rounded-2xl text-xs font-semibold border transition-colors ${
                  settings.defaultMapType === mt.id
                    ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                    : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                {mt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Toggles: Notifications, High Precision, Consent */}
        <section className="rounded-3xl border border-neutral-200 bg-white divide-y divide-neutral-100 overflow-hidden">
          <div className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-[#FF8C00] mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-bold text-[#333333]">
                  Notifications de précision atteinte
                </div>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Alerte dès que le filtre de Kalman valide une précision ≤ 5 mètres
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.notifications}
              onClick={() =>
                onUpdateSettings({ ...settings, notifications: !settings.notifications })
              }
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
                settings.notifications ? 'bg-[#FF8C00]' : 'bg-neutral-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.notifications ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#FF8C00] mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-bold text-[#333333]">
                  Autorisation de géolocalisation active
                </div>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Consentement révocable à tout moment. Aucune donnée n’est partagée sans votre accord.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.locationConsent}
              onClick={() =>
                onUpdateSettings({ ...settings, locationConsent: !settings.locationConsent })
              }
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
                settings.locationConsent ? 'bg-[#FF8C00]' : 'bg-neutral-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.locationConsent ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Offline zones downloadable */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center">
                <HardDriveDownload className="w-5 h-5 text-[#FF8C00]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#333333]">
                  Mode hors ligne & Zones téléchargeables
                </h2>
                <p className="text-xs text-neutral-600">
                  Mettez en cache les données topographiques et environnementales pour travailler sans réseau
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={downloadingZoneId === 'current'}
              onClick={() =>
                void handleDownloadZone(
                  'current',
                  'Ma zone actuelle',
                  `${currentReading.lat.toFixed(3)}°, ${currentReading.lng.toFixed(3)}°`,
                  currentReading.lat,
                  currentReading.lng
                )
              }
              className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              {downloadingZoneId === 'current'
                ? 'Téléchargement...'
                : 'Télécharger ma zone'}
            </button>
          </div>

          {/* Preset Côte d'Ivoire zones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {IVORY_COAST_PRESETS.map((preset) => {
              const saved = offlineZones.find((z) => z.id === preset.id);
              const isBusy = downloadingZoneId === preset.id;
              return (
                <div
                  key={preset.id}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#333333] truncate">{preset.label}</div>
                    <div className="text-xs text-neutral-500 truncate">{preset.region}</div>
                    {saved && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          En cache · {saved.sizeMb} Mo · {saved.cachedFeaturesCount} repères
                        </span>
                      </div>
                    )}
                  </div>

                  {saved ? (
                    <button
                      type="button"
                      onClick={() => onRemoveOfflineZone(saved.id)}
                      className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 bg-white text-neutral-500 hover:text-red-600 flex items-center justify-center shrink-0"
                      aria-label={`Supprimer ${preset.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleDownloadZone(
                          preset.id,
                          preset.label,
                          preset.region,
                          preset.lat,
                          preset.lng
                        )
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-semibold text-[#333333] whitespace-nowrap shrink-0"
                    >
                      {isBusy ? 'Téléch...' : 'Télécharger'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {offlineZones.some((z) => z.id === 'current') && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs text-[#333333]">
                <span className="font-bold">Ma zone actuelle en cache</span> ·{' '}
                {formatTimestampFR(
                  offlineZones.find((z) => z.id === 'current')!.downloadedAt
                )}
              </div>
              <button
                type="button"
                onClick={() => onRemoveOfflineZone('current')}
                className="text-xs font-semibold text-neutral-600 hover:text-red-600"
              >
                Retirer
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  Gauge,
  MapPin,
  RefreshCw,
  Ruler,
  Satellite,
  Trash2,
} from 'lucide-react';
import type { AppSettings, GpsReading, MeasurePoint } from '../types';
import { IVORY_COAST_PRESETS } from '../hooks/useHighPrecisionLocation';
import {
  bearingDegrees,
  cardinalDirection,
  formatAltitude,
  formatDistance,
  formatDualCoord,
  formatTimestampFR,
  haversineDistance,
} from '../utils/geo';
import { CompassDial } from './CompassDial';

interface PositionDetailsScreenProps {
  reading: GpsReading;
  address: string | null;
  geoError: string | null;
  settings: AppSettings;
  activePresetId: string | null;
  onSelectPreset: (id: string | null) => void;
  onRefresh: () => void;
  onCopy: () => void;
  measureMode: boolean;
  measurePoints: MeasurePoint[];
  onToggleMeasureMode: () => void;
  onClearMeasure: () => void;
  onUseCurrentAsMeasureStart: () => void;
  onOpenMap: () => void;
}

export const PositionDetailsScreen: React.FC<PositionDetailsScreenProps> = ({
  reading,
  address,
  geoError,
  settings,
  activePresetId,
  onSelectPreset,
  onRefresh,
  onCopy,
  measureMode,
  measurePoints,
  onToggleMeasureMode,
  onClearMeasure,
  onUseCurrentAsMeasureStart,
  onOpenMap,
}) => {
  const dual = formatDualCoord(reading.lat, reading.lng);

  const measureDistance =
    measurePoints.length >= 2
      ? haversineDistance(measurePoints[0], measurePoints[1])
      : null;
  const measureBearing =
    measurePoints.length >= 2
      ? bearingDegrees(measurePoints[0], measurePoints[1])
      : null;

  return (
    <div className="h-full overflow-y-auto bg-white px-4 sm:px-6 py-5 pb-24 lg:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#333333]">
              Détails de la position
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1">
              {address || 'Acquisition de l’adresse locale en cours...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCopy}
              className="min-h-[44px] px-4 py-2 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-sm font-semibold text-[#333333] flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Copy className="w-4 h-4 text-[#FF8C00]" />
              Copier
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Actualiser
            </button>
          </div>
        </div>

        {/* Precision status + User guidance when > 5m */}
        <section
          className={`rounded-3xl border p-5 ${
            reading.isExactValidated
              ? 'border-emerald-200 bg-emerald-50/60'
              : 'border-amber-200 bg-amber-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {reading.isExactValidated ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-[#FF8C00] shrink-0" />
              )}
              <div>
                <div className="text-base font-bold text-[#333333]">
                  {reading.isExactValidated
                    ? 'Précision atteinte — Position exacte validée'
                    : 'Amélioration en cours — Affinage Kalman actif'}
                </div>
                <p className="text-xs text-neutral-700 mt-0.5">
                  Rayon d’erreur actuel :{' '}
                  <span className="font-mono font-bold tabular-nums">
                    ±{reading.accuracy.toFixed(1)} m
                  </span>{' '}
                  (objectif ≤ 5 m · {reading.sampleCount} mesures moyennées)
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                reading.isExactValidated
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#FF8C00] text-white'
              }`}
            >
              {reading.isExactValidated ? 'Validée ≤ 5 m' : 'Affinage > 5 m'}
            </span>
          </div>

          {!reading.isExactValidated && (
            <div className="mt-4 pt-3 border-t border-amber-200/80 text-xs text-[#333333] space-y-1">
              <div className="font-semibold">Conseils pour atteindre une précision ≤ 5 m :</div>
              <ul className="list-disc pl-5 space-y-0.5 text-neutral-700">
                <li>Sortez à l’extérieur à ciel dégagé pour capter plus de satellites.</li>
                <li>Activez le GPS haute précision dans les réglages de votre appareil.</li>
                <li>Évitez les bâtiments hauts, toits métalliques et arbres denses.</li>
              </ul>
            </div>
          )}

          {geoError && (
            <p className="mt-3 text-xs text-neutral-700 font-medium">{geoError}</p>
          )}
        </section>

        {/* Coordinates + Compass grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <section className="md:col-span-2 rounded-3xl border border-neutral-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Crosshair className="w-5 h-5 text-[#FF8C00]" />
              <h2 className="text-base font-bold text-[#333333]">Coordonnées & Télémétrie</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5">
                <div className="text-xs text-neutral-500">Latitude</div>
                <div className="font-mono text-lg font-bold text-[#333333] mt-0.5 tabular-nums">
                  {dual.latDec}
                </div>
                <div className="font-mono text-xs text-neutral-600 mt-0.5 tabular-nums">
                  {dual.latDms}
                </div>
              </div>

              <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5">
                <div className="text-xs text-neutral-500">Longitude</div>
                <div className="font-mono text-lg font-bold text-[#333333] mt-0.5 tabular-nums">
                  {dual.lngDec}
                </div>
                <div className="font-mono text-xs text-neutral-600 mt-0.5 tabular-nums">
                  {dual.lngDms}
                </div>
              </div>

              <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5">
                <div className="text-xs text-neutral-500">Altitude (NMM)</div>
                <div className="font-mono text-lg font-bold text-[#333333] mt-0.5 tabular-nums">
                  {formatAltitude(reading.altitude, settings.units)}
                </div>
                <div className="text-xs text-neutral-600 mt-0.5">
                  {reading.barometricCorrected
                    ? 'Corrigée niveau de la mer / baromètre'
                    : 'Mesure GNSS brute'}
                </div>
              </div>

              <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5">
                <div className="text-xs text-neutral-500">Horodatage</div>
                <div className="font-mono text-sm font-bold text-[#333333] mt-1 tabular-nums">
                  {formatTimestampFR(reading.timestamp)}
                </div>
                <div className="text-xs text-neutral-600 mt-0.5">
                  Brute ±{reading.rawAccuracy} m · Kalman ±{reading.accuracy} m
                </div>
              </div>
            </div>

            <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
              <div className="flex items-center gap-2">
                <Satellite className="w-4 h-4 text-[#FF8C00]" />
                <span>Constellations & capteurs : {reading.sourcesUsed.join(' · ')}</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                <Gauge className="w-4 h-4 text-[#FF8C00]" />
                <span>{reading.speed !== null ? `${(reading.speed * 3.6).toFixed(1)} km/h` : '0.0 km/h'}</span>
              </div>
            </div>
          </section>

          {/* Compass */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 flex flex-col items-center justify-center">
            <div className="flex items-center gap-2 self-start mb-3">
              <Compass className="w-5 h-5 text-[#FF8C00]" />
              <h2 className="text-base font-bold text-[#333333]">Boussole & Cap</h2>
            </div>
            <CompassDial heading={reading.heading} size="lg" />
          </section>
        </div>

        {/* Distance measurement between two points */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center">
                <Ruler className="w-4 h-4 text-[#FF8C00]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#333333]">
                  Mesure de distance entre deux points
                </h2>
                <p className="text-xs text-neutral-600">
                  Touchez deux points sur la carte pour calculer la distance et le cap
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onUseCurrentAsMeasureStart}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] whitespace-nowrap"
              >
                Partir d’ici (Point A)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!measureMode) onToggleMeasureMode();
                  onOpenMap();
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-xs font-semibold whitespace-nowrap"
              >
                {measureMode ? 'Placer sur la carte' : 'Mesurer sur la carte'}
              </button>
              {measurePoints.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMeasure}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Effacer
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5">
              <div className="text-xs text-neutral-500">Point A</div>
              <div className="font-mono text-xs font-semibold text-[#333333] mt-1 tabular-nums">
                {measurePoints[0]
                  ? `${measurePoints[0].lat.toFixed(6)}°, ${measurePoints[0].lng.toFixed(6)}°`
                  : 'Non défini'}
              </div>
            </div>
            <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5">
              <div className="text-xs text-neutral-500">Point B</div>
              <div className="font-mono text-xs font-semibold text-[#333333] mt-1 tabular-nums">
                {measurePoints[1]
                  ? `${measurePoints[1].lat.toFixed(6)}°, ${measurePoints[1].lng.toFixed(6)}°`
                  : 'Non défini'}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FF8C00]/10 border border-[#FF8C00]/25 p-3.5">
              <div className="text-xs text-neutral-700">Distance & Azimut</div>
              <div className="font-mono text-lg font-bold text-[#333333] mt-0.5 tabular-nums">
                {measureDistance !== null
                  ? formatDistance(measureDistance, settings.units)
                  : '—'}
              </div>
              {measureBearing !== null && (
                <div className="text-xs font-semibold text-[#FF8C00] tabular-nums">
                  Cap {Math.round(measureBearing)}° ({cardinalDirection(measureBearing)})
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Côte d'Ivoire terrain selector */}
        <section className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FF8C00]" />
              <h2 className="text-sm font-bold text-[#333333]">
                Source du signal GNSS
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectPreset(null)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                activePresetId === null
                  ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                  : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              GPS réel de l’appareil
            </button>
          </div>
          <p className="text-xs text-neutral-600 mb-3">
            Utilisez votre GPS réel ou sélectionnez un site de référence en Côte d’Ivoire pour tester la convergence Kalman et l’analyse d’environnement :
          </p>
          <div className="flex flex-wrap gap-2">
            {IVORY_COAST_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                  activePresetId === preset.id
                    ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                    : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

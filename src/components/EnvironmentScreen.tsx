import React from 'react';
import {
  Building2,
  Droplets,
  Eye,
  Landmark,
  Mountain,
  RefreshCw,
  Route as RouteIcon,
  Trees,
} from 'lucide-react';
import type {
  AnalysisRadius,
  AppSettings,
  EnvironmentLayerKey,
  EnvironmentReport,
} from '../types';
import { formatDistance, formatTimestampFR } from '../utils/geo';

interface EnvironmentScreenProps {
  report: EnvironmentReport | null;
  loading: boolean;
  radius: AnalysisRadius;
  onRadiusChange: (r: AnalysisRadius) => void;
  onRefresh: () => void;
  activeLayers: Record<EnvironmentLayerKey, boolean>;
  onToggleLayer: (layer: EnvironmentLayerKey) => void;
  showRadiusRing: boolean;
  onToggleRadiusRing: () => void;
  onViewOnMap: () => void;
  settings: AppSettings;
}

const RADII: AnalysisRadius[] = [50, 100, 500, 1000];

const LAYER_META: Array<{ key: EnvironmentLayerKey; label: string }> = [
  { key: 'vegetation', label: 'Végétation' },
  { key: 'habitations', label: 'Habitations' },
  { key: 'voies', label: 'Voies' },
  { key: 'eau', label: 'Eau' },
  { key: 'equipements', label: 'Équipements' },
];

export const EnvironmentScreen: React.FC<EnvironmentScreenProps> = ({
  report,
  loading,
  radius,
  onRadiusChange,
  onRefresh,
  activeLayers,
  onToggleLayer,
  showRadiusRing,
  onToggleRadiusRing,
  onViewOnMap,
  settings,
}) => {
  return (
    <div className="h-full overflow-y-auto bg-white px-4 sm:px-6 py-5 pb-24 lg:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#333333] text-balance">
              Analyse de l’environnement
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1">
              {report
                ? `Source : ${report.dataSource} · Mis à jour à ${formatTimestampFR(report.generatedAt).split(' ').slice(-1)[0]}`
                : 'Analyse des éléments naturels et bâtis autour de votre position'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewOnMap}
              className="min-h-[44px] px-4 py-2 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-sm font-semibold text-[#333333] flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Eye className="w-4 h-4 text-[#FF8C00]" />
              Voir sur la carte
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
          </div>
        </div>

        {/* Radius selector & Map layers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-[#333333]">Rayon d’analyse</span>
              <button
                type="button"
                onClick={onToggleRadiusRing}
                className={`text-xs font-semibold px-2.5 py-1 rounded-xl border transition-colors ${
                  showRadiusRing
                    ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                    : 'bg-white text-neutral-600 border-neutral-200'
                }`}
              >
                {showRadiusRing ? 'Cercle visible' : 'Afficher cercle'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {RADII.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRadiusChange(r)}
                  className={`min-h-[44px] rounded-2xl text-sm font-semibold border transition-colors tabular-nums ${
                    radius === r
                      ? 'bg-[#FF8C00] text-white border-[#FF8C00] shadow-xs'
                      : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {r >= 1000 ? '1 km' : `${r} m`}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-4">
            <div className="text-sm font-semibold text-[#333333] mb-3">
              Calques activables sur la carte
            </div>
            <div className="flex flex-wrap gap-2">
              {LAYER_META.map((layer) => {
                const active = activeLayers[layer.key];
                return (
                  <button
                    key={layer.key}
                    type="button"
                    onClick={() => onToggleLayer(layer.key)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                        : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    {layer.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {loading && !report && (
          <div className="rounded-3xl border border-neutral-200 p-8 text-center">
            <RefreshCw className="w-7 h-7 text-[#FF8C00] animate-spin mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#333333]">
              Analyse OpenStreetMap et relief en cours dans un rayon de {radius} m...
            </p>
          </div>
        )}

        {report && (
          <>
            {/* Vegetation + Habitations primary cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Vegetation */}
              <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#FF8C00]/10 flex items-center justify-center">
                      <Trees className="w-5 h-5 text-[#FF8C00]" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#333333]">Végétation</h2>
                      <p className="text-xs text-neutral-600">
                        Couvert : {report.vegetation.coverDensity}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-2xl font-bold text-[#333333]">
                      {report.vegetation.vegetatedPercent}%
                    </span>
                    <div className="text-[11px] text-neutral-500">végétalisé</div>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-neutral-100 overflow-hidden mb-4">
                  <div
                    className="h-full bg-[#FF8C00] rounded-full transition-all duration-300"
                    style={{ width: `${report.vegetation.vegetatedPercent}%` }}
                  />
                </div>

                <div className="text-xs text-neutral-600 mb-3">
                  Type dominant :{' '}
                  <span className="font-semibold text-[#333333]">
                    {report.vegetation.dominantType}
                  </span>
                </div>

                <div className="space-y-2 border-t border-neutral-100 pt-3">
                  {report.vegetation.breakdown.map((item) => (
                    <div key={item.label} className="flex items-center justify-between text-xs">
                      <span className="text-[#333333]">{item.label}</span>
                      <span className="font-mono font-semibold text-neutral-700 tabular-nums">
                        {item.percent}%
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Habitations */}
              <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#FF8C00]/10 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-[#FF8C00]" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#333333]">Habitations & Bâti</h2>
                      <p className="text-xs text-neutral-600">
                        Densité : {report.habitations.densityLabel}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-2xl font-bold text-[#333333]">
                      {report.habitations.count}
                    </span>
                    <div className="text-[11px] text-neutral-500">détectées</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-neutral-50 border border-neutral-100 px-3.5 py-2.5 flex items-center justify-between text-xs mb-3">
                  <span className="text-neutral-600">Habitation la plus proche</span>
                  <span className="font-mono font-semibold text-[#333333] tabular-nums">
                    {report.habitations.nearestDistanceMeters !== null
                      ? formatDistance(report.habitations.nearestDistanceMeters, settings.units)
                      : 'Aucune dans ce rayon'}
                  </span>
                </div>

                <div className="space-y-2 border-t border-neutral-100 pt-3">
                  {report.habitations.typesBreakdown.length > 0 ? (
                    report.habitations.typesBreakdown.map((item) => (
                      <div key={item.label} className="flex items-center justify-between text-xs">
                        <span className="text-[#333333]">{item.label}</span>
                        <span className="font-mono font-semibold text-neutral-700 tabular-nums">
                          {item.count}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-neutral-500">
                      Aucune structure bâtie recensée dans un rayon de {radius} m.
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* Voies, Eau, Relief */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center">
                    <RouteIcon className="w-4 h-4 text-[#FF8C00]" />
                  </div>
                  <h3 className="text-sm font-bold text-[#333333]">Voies d’accès</h3>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Routes</span>
                    <span className="font-mono font-semibold tabular-nums">{report.voies.routesCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Pistes</span>
                    <span className="font-mono font-semibold tabular-nums">{report.voies.pistesCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Sentiers</span>
                    <span className="font-mono font-semibold tabular-nums">{report.voies.sentiersCount}</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-neutral-100 text-xs text-neutral-600">
                  Plus proche :{' '}
                  <span className="font-semibold text-[#333333]">
                    {report.voies.nearestDistanceMeters !== null
                      ? `${report.voies.nearestName} (${formatDistance(report.voies.nearestDistanceMeters, settings.units)})`
                      : 'Aucune'}
                  </span>
                </div>
              </section>

              <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center">
                    <Droplets className="w-4 h-4 text-[#FF8C00]" />
                  </div>
                  <h3 className="text-sm font-bold text-[#333333]">Hydrographie</h3>
                </div>
                <div className="text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Points / cours d’eau</span>
                    <span className="font-mono font-semibold tabular-nums">{report.eau.count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Types</span>
                    <span className="font-medium text-[#333333] text-right">
                      {report.eau.types.length > 0 ? report.eau.types.join(', ') : 'Aucun'}
                    </span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-neutral-100 text-xs text-neutral-600">
                  Plus proche :{' '}
                  <span className="font-semibold text-[#333333]">
                    {report.eau.nearestDistanceMeters !== null
                      ? `${report.eau.nearestName} (${formatDistance(report.eau.nearestDistanceMeters, settings.units)})`
                      : 'Aucun dans le rayon'}
                  </span>
                </div>
              </section>

              <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center">
                    <Mountain className="w-4 h-4 text-[#FF8C00]" />
                  </div>
                  <h3 className="text-sm font-bold text-[#333333]">Relief & Pente</h3>
                </div>
                <div className="text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Configuration</span>
                    <span className="font-semibold text-[#333333]">{report.relief.terrainType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Pente estimée</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {report.relief.slopePercent}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Amplitude NMM</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {report.relief.minAltitude !== null && report.relief.maxAltitude !== null
                        ? `${report.relief.minAltitude}–${report.relief.maxAltitude} m`
                        : '—'}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            {/* Equipments */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center">
                  <Landmark className="w-4 h-4 text-[#FF8C00]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#333333]">Équipements & Services</h3>
                  <p className="text-xs text-neutral-600">
                    Écoles, santé, marchés, lieux de culte, stations et services financiers
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 mb-4">
                {[
                  { label: 'Écoles', val: report.equipements.ecoles },
                  { label: 'Santé', val: report.equipements.sante },
                  { label: 'Marchés', val: report.equipements.marches },
                  { label: 'Cultes', val: report.equipements.cultes },
                  { label: 'Stations', val: report.equipements.stations },
                  { label: 'Banques', val: report.equipements.banques },
                ].map((eq) => (
                  <div
                    key={eq.label}
                    className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3 text-center"
                  >
                    <div className="font-mono text-lg font-bold text-[#333333] tabular-nums">
                      {eq.val}
                    </div>
                    <div className="text-[11px] text-neutral-600 mt-0.5">{eq.label}</div>
                  </div>
                ))}
              </div>

              {report.equipements.nearestItems.length > 0 && (
                <div className="border-t border-neutral-100 pt-3 divide-y divide-neutral-100">
                  {report.equipements.nearestItems.map((item, idx) => (
                    <div
                      key={`${item.label}-${idx}`}
                      className="py-2 flex items-center justify-between text-xs gap-3"
                    >
                      <div className="truncate">
                        <span className="font-semibold text-[#333333]">{item.label}</span>
                        <span className="text-neutral-500"> · {item.category}</span>
                      </div>
                      <span className="font-mono font-semibold text-[#FF8C00] shrink-0 tabular-nums">
                        {formatDistance(item.distanceMeters, settings.units)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

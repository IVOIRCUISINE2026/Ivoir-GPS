import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Download, Navigation, PlusCircle, Trash2 } from 'lucide-react';
import type { AppSettings, HistoryEntry } from '../types';
import {
  downloadTextFile,
  exportToCSV,
  exportToGPX,
  exportToTXT,
  formatAltitude,
  formatCoord,
  formatTimestampFR,
  historyToExportPoints,
} from '../utils/geo';

interface HistoryScreenProps {
  history: HistoryEntry[];
  settings: AppSettings;
  onCaptureNow: () => void;
  onClearHistory: () => void;
  onDeleteEntry: (id: string) => void;
  onFocusLocation: (lat: number, lng: number) => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  history,
  settings,
  onCaptureNow,
  onClearHistory,
  onDeleteEntry,
  onFocusLocation,
}) => {
  const [filterExactOnly, setFilterExactOnly] = useState(false);

  const visibleHistory = useMemo(
    () => (filterExactOnly ? history.filter((h) => h.isExactValidated) : history),
    [history, filterExactOnly]
  );

  const handleExport = (format: 'txt' | 'csv' | 'gpx') => {
    if (visibleHistory.length === 0) return;
    const pts = historyToExportPoints(visibleHistory);
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'txt') {
      downloadTextFile(`ivoirgps-historique-${stamp}.txt`, exportToTXT(pts, settings), 'text/plain;charset=utf-8');
    } else if (format === 'csv') {
      downloadTextFile(`ivoirgps-historique-${stamp}.csv`, exportToCSV(pts), 'text/csv;charset=utf-8');
    } else {
      downloadTextFile(`ivoirgps-historique-${stamp}.gpx`, exportToGPX(pts), 'application/gpx+xml;charset=utf-8');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-white px-4 sm:px-6 py-5 pb-24 lg:pb-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#333333]">
              Historique des positions
            </h1>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1">
              {history.length} relevé{history.length > 1 ? 's' : ''} horodaté{history.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {visibleHistory.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleExport('txt')}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF8C00]" />
                  TXT
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('csv')}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF8C00]" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('gpx')}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF8C00]" />
                  GPX
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onCaptureNow}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              Capturer ce point
            </button>
          </div>
        </div>

        {/* Filter & clear bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterExactOnly(false)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                !filterExactOnly
                  ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                  : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              Tous les relevés
            </button>
            <button
              type="button"
              onClick={() => setFilterExactOnly(true)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filterExactOnly
                  ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                  : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              Validés ≤ 5 m uniquement
            </button>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 hover:text-red-600 hover:bg-red-50 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Vider l’historique
            </button>
          )}
        </div>

        {visibleHistory.length === 0 ? (
          <div className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-8 text-center">
            <Clock className="w-8 h-8 text-[#FF8C00] mx-auto mb-2" />
            <h2 className="text-base font-bold text-[#333333]">Aucun relevé enregistré</h2>
            <p className="text-xs text-neutral-600 mt-1 max-w-sm mx-auto">
              Les positions validées à ≤ 5 m sont enregistrées automatiquement, ou cliquez sur « Capturer ce point ».
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 rounded-3xl border border-neutral-200 bg-white overflow-hidden">
            {visibleHistory.map((entry) => (
              <div
                key={entry.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-neutral-50/70 transition-colors"
              >
                <div className="space-y-1 min-w-[200px]">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <span>{formatTimestampFR(entry.timestamp)}</span>
                    <span>·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        entry.isExactValidated ? 'text-emerald-700' : 'text-[#FF8C00]'
                      }`}
                    >
                      {entry.isExactValidated && <CheckCircle2 className="w-3.5 h-3.5" />}
                      ±{entry.accuracy.toFixed(1)} m
                    </span>
                  </div>
                  <div className="font-mono text-sm font-bold text-[#333333] tabular-nums">
                    {formatCoord(entry.lat, true, settings.coordFormat)} ·{' '}
                    {formatCoord(entry.lng, false, settings.coordFormat)}
                  </div>
                  <div className="text-xs text-neutral-600">
                    {entry.address ? `${entry.address} · ` : ''}
                    Alt. {formatAltitude(entry.altitude, settings.units)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-red-600 hover:bg-red-50"
                    aria-label="Supprimer le relevé"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onFocusLocation(entry.lat, entry.lng)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Carte
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

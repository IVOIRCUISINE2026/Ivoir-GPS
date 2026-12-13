import React, { useMemo, useState } from 'react';
import { Bookmark, Download, MapPin, Navigation, Search, Share2, Trash2 } from 'lucide-react';
import type { AppSettings, FavoritePlace, GpsReading } from '../types';
import {
  downloadTextFile,
  exportToCSV,
  exportToGPX,
  exportToTXT,
  favoritesToExportPoints,
  formatAltitude,
  formatCoord,
  formatDistance,
  formatTimestampFR,
  haversineDistance,
} from '../utils/geo';

interface FavoritesScreenProps {
  favorites: FavoritePlace[];
  currentReading: GpsReading;
  settings: AppSettings;
  onFocusLocation: (lat: number, lng: number) => void;
  onDeleteFavorite: (id: string) => void;
  onShareFavorite: (fav: FavoritePlace) => void;
  onOpenSaveCurrent: () => void;
}

export const FavoritesScreen: React.FC<FavoritesScreenProps> = ({
  favorites,
  currentReading,
  settings,
  onFocusLocation,
  onDeleteFavorite,
  onShareFavorite,
  onOpenSaveCurrent,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous');

  const categories = ['Tous', 'Terrain', 'Habitation', 'Plantation', 'Point d’eau', 'Équipement', 'Autre'];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return favorites.filter((f) => {
      const matchesCat = selectedCategory === 'Tous' || f.category === selectedCategory;
      const matchesQuery =
        !q ||
        f.name.toLowerCase().includes(q) ||
        (f.notes?.toLowerCase().includes(q) ?? false) ||
        (f.address?.toLowerCase().includes(q) ?? false);
      return matchesCat && matchesQuery;
    });
  }, [favorites, query, selectedCategory]);

  const handleExport = (format: 'txt' | 'csv' | 'gpx') => {
    if (filtered.length === 0) return;
    const pts = favoritesToExportPoints(filtered);
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'txt') {
      downloadTextFile(`ivoirgps-favoris-${stamp}.txt`, exportToTXT(pts, settings), 'text/plain;charset=utf-8');
    } else if (format === 'csv') {
      downloadTextFile(`ivoirgps-favoris-${stamp}.csv`, exportToCSV(pts), 'text/csv;charset=utf-8');
    } else {
      downloadTextFile(`ivoirgps-favoris-${stamp}.gpx`, exportToGPX(pts), 'application/gpx+xml;charset=utf-8');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-white px-4 sm:px-6 py-5 pb-24 lg:pb-8">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#333333]">Lieux favoris</h1>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1">
              {favorites.length} lieu{favorites.length > 1 ? 'x' : ''} enregistré{favorites.length > 1 ? 's' : ''} localement
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {favorites.length > 0 && (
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
              onClick={onOpenSaveCurrent}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Bookmark className="w-4 h-4" />
              Enregistrer position
            </button>
          </div>
        </div>

        {/* Search & category filters */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un lieu par nom, adresse ou note..."
              className="w-full h-11 pl-10 pr-4 rounded-2xl border border-neutral-200 text-sm text-[#333333] focus:outline-none focus:border-[#FF8C00]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                    : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Favorites list */}
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-8 text-center">
            <MapPin className="w-8 h-8 text-[#FF8C00] mx-auto mb-2" />
            <h2 className="text-base font-bold text-[#333333]">Aucun lieu favori trouvé</h2>
            <p className="text-xs text-neutral-600 mt-1 max-w-sm mx-auto">
              Enregistrez votre position actuelle depuis la carte ou cliquez sur le bouton ci-dessus pour conserver un repère terrain.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((fav) => {
              const dist = haversineDistance(
                { lat: currentReading.lat, lng: currentReading.lng },
                { lat: fav.lat, lng: fav.lng }
              );
              return (
                <article
                  key={fav.id}
                  className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-5 transition-colors hover:border-neutral-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-neutral-500">
                        {fav.category} · {formatTimestampFR(fav.createdAt)}
                      </div>
                      <h3 className="text-base font-bold text-[#333333] mt-0.5">{fav.name}</h3>
                      {fav.address && (
                        <p className="text-xs text-neutral-600 mt-0.5">{fav.address}</p>
                      )}
                    </div>

                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className="font-bold text-[#FF8C00]">
                        à {formatDistance(dist, settings.units)}
                      </div>
                      <div className="text-neutral-500">±{fav.accuracy.toFixed(1)} m</div>
                    </div>
                  </div>

                  <div className="mt-3 rounded-2xl bg-neutral-50 border border-neutral-100 px-3.5 py-2.5 font-mono text-xs text-[#333333] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                    <span>
                      {formatCoord(fav.lat, true, settings.coordFormat)} ·{' '}
                      {formatCoord(fav.lng, false, settings.coordFormat)}
                    </span>
                    <span className="text-neutral-600">
                      Alt. {formatAltitude(fav.altitude, settings.units)}
                    </span>
                  </div>

                  {fav.notes && (
                    <p className="mt-2.5 text-xs text-neutral-700">{fav.notes}</p>
                  )}

                  <div className="mt-3 pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onShareFavorite(fav)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#333333] flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#FF8C00]" />
                      Partager
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFavorite(fav.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-red-50 text-xs font-semibold text-neutral-600 hover:text-red-600 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusLocation(fav.lat, fav.lng)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Centrer sur carte
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

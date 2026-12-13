import React, { useState } from 'react';
import { BookmarkCheck, X } from 'lucide-react';
import type { FavoritePlace, GpsReading } from '../types';
import { formatDualCoord } from '../utils/geo';

interface SaveFavoriteModalProps {
  open: boolean;
  onClose: () => void;
  reading: GpsReading;
  address: string | null;
  onSave: (place: FavoritePlace) => void;
}

const CATEGORIES: FavoritePlace['category'][] = [
  'Terrain',
  'Habitation',
  'Plantation',
  'Point d’eau',
  'Équipement',
  'Autre',
];

export const SaveFavoriteModal: React.FC<SaveFavoriteModalProps> = ({
  open,
  onClose,
  reading,
  address,
  onSave,
}) => {
  const [name, setName] = useState(address ? address.split(',')[0] : '');
  const [category, setCategory] = useState<FavoritePlace['category']>('Terrain');
  const [notes, setNotes] = useState('');

  if (!open) return null;

  const dual = formatDualCoord(reading.lat, reading.lng);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || `Repère ${dual.latDec}`;
    onSave({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      category,
      lat: reading.lat,
      lng: reading.lng,
      altitude: reading.altitude,
      accuracy: reading.accuracy,
      address: address ?? undefined,
      notes: notes.trim() || undefined,
      createdAt: Date.now(),
    });
    setName('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Enregistrer le lieu"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-neutral-200 p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#333333]">Enregistrer le lieu</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-2 font-mono text-xs text-neutral-600">
          {dual.latDec} / {dual.lngDec} · ±{reading.accuracy.toFixed(1)} m
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="fav-name" className="block text-sm font-semibold text-[#333333] mb-1.5">
              Nom du lieu
            </label>
            <input
              id="fav-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Parcelle cacao Nord, Villa Cocody..."
              className="w-full h-11 rounded-2xl border border-neutral-200 px-4 text-sm text-[#333333] focus:outline-none focus:border-[#FF8C00]"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#333333] mb-1.5">Catégorie</span>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap truncate ${
                    category === cat
                      ? 'bg-[#FF8C00] text-white border-[#FF8C00]'
                      : 'bg-white text-[#333333] border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="fav-notes" className="block text-sm font-semibold text-[#333333] mb-1.5">
              Notes terrain (optionnel)
            </label>
            <textarea
              id="fav-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bornes, accès piste, observations..."
              className="w-full rounded-2xl border border-neutral-200 px-4 py-2.5 text-sm text-[#333333] focus:outline-none focus:border-[#FF8C00]"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] rounded-2xl border border-neutral-200 text-sm font-semibold text-[#333333] hover:bg-neutral-50 transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold transition-colors"
          >
            <BookmarkCheck className="w-4 h-4" />
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  );
};

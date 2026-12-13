import React, { useState } from 'react';
import { Check, Copy, Link2, MessageCircle, MessageSquare, Share2, X } from 'lucide-react';
import type { AppSettings, GpsReading } from '../types';
import { formatAltitude, formatDualCoord, formatTimestampFR } from '../utils/geo';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  reading: GpsReading;
  address: string | null;
  settings: AppSettings;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onClose,
  reading,
  address,
  settings,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const dual = formatDualCoord(reading.lat, reading.lng);
  const mapUrl = `https://www.google.com/maps?q=${reading.lat.toFixed(6)},${reading.lng.toFixed(6)}`;
  const shareText = [
    `Position Ivoir'GPS`,
    address ? `Lieu : ${address}` : null,
    `Latitude : ${dual.latDec} (${dual.latDms})`,
    `Longitude : ${dual.lngDec} (${dual.lngDms})`,
    `Altitude : ${formatAltitude(reading.altitude, settings.units)}`,
    `Précision : ±${reading.accuracy.toFixed(1)} m`,
    `Date : ${formatTimestampFR(reading.timestamp)}`,
    `Carte : ${mapUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Ma position Ivoir'GPS",
          text: shareText,
          url: mapUrl,
        });
        return;
      } catch {
        // User canceled native share
      }
    }
    await copyText(shareText, 'full');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Partager ma position"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-neutral-200 p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#333333]">Partager ma position</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-1 text-xs text-neutral-600">
          Partage sécurisé : votre position est transmise uniquement à votre demande.
        </p>

        <div className="mt-4 rounded-2xl bg-neutral-50 border border-neutral-200 p-3.5 font-mono text-xs text-[#333333] space-y-1">
          <div>Lat : {dual.latDec} · {dual.latDms}</div>
          <div>Lon : {dual.lngDec} · {dual.lngDms}</div>
          <div className="text-neutral-600">
            Alt : {formatAltitude(reading.altitude, settings.units)} · Précision : ±{reading.accuracy.toFixed(1)} m
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-[#FF8C00] hover:bg-[#E07B00] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>

          <a
            href={`sms:?body=${encodeURIComponent(shareText)}`}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4 text-[#FF8C00]" />
            Par SMS
          </a>

          <button
            type="button"
            onClick={() => void copyText(mapUrl, 'link')}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {copiedKey === 'link' ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Link2 className="w-4 h-4 text-[#FF8C00]" />
            )}
            {copiedKey === 'link' ? 'Lien copié' : 'Copier le lien'}
          </button>

          <button
            type="button"
            onClick={() => void copyText(shareText, 'full')}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#333333] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {copiedKey === 'full' ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4 text-[#FF8C00]" />
            )}
            {copiedKey === 'full' ? 'Copié' : 'Copier fiche'}
          </button>
        </div>

        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="mt-3 w-full min-h-[46px] flex items-center justify-center gap-2 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-semibold transition-colors"
          >
            <Share2 className="w-4 h-4" />
            Partage système de l’appareil
          </button>
        )}
      </div>
    </div>
  );
};

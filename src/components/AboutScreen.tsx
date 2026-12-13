import React from 'react';
import { Check, Copy, Lock, Mail, Phone, Satellite, User } from 'lucide-react';
import { useState } from 'react';

export const AboutScreen: React.FC = () => {
  const [copiedPhone, setCopiedPhone] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText('0704002387');
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-white px-4 sm:px-6 py-5 pb-24 lg:pb-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="border-b border-neutral-200 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-[#333333]">À propos d’Ivoir’GPS</h1>
          <p className="text-xs sm:text-sm text-neutral-600 mt-1">
            Application de géolocalisation de haute précision et d’analyse environnementale
          </p>
        </div>

        {/* Identity card */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-[#FF8C00] flex items-center justify-center shrink-0 shadow-sm">
            <Satellite className="w-8 h-8 text-white" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-[#333333]">Ivoir’GPS</h2>
            <p className="text-sm text-neutral-700 leading-relaxed">
              Conçue pour les levés de terrain, la localisation précise en zones urbaines ou rurales de Côte d’Ivoire, et l’évaluation immédiate du couvert végétal, du bâti et du relief.
            </p>
          </div>
        </section>

        {/* Creator & Contact */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-6 space-y-4">
          <h3 className="text-base font-bold text-[#333333]">Conception & Contact</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-[#FF8C00]" />
              </div>
              <div>
                <div className="text-xs text-neutral-500">Conception</div>
                <div className="text-sm font-bold text-[#333333]">Jean Cyrille Ahoret</div>
              </div>
            </div>

            <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FF8C00]/10 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-[#FF8C00]" />
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Contact</div>
                  <a
                    href="tel:0704002387"
                    className="font-mono text-sm font-bold text-[#333333] hover:text-[#FF8C00] tabular-nums"
                  >
                    0704002387
                  </a>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyPhone()}
                className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center"
                aria-label="Copier le numéro"
              >
                {copiedPhone ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4 text-[#FF8C00]" />
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Privacy & Technical commitments */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#FF8C00]" />
            <h3 className="text-base font-bold text-[#333333]">
              Confidentialité & Consentement
            </h3>
          </div>
          <p className="text-sm text-neutral-700 leading-relaxed">
            Votre position géographique est utilisée uniquement avec votre accord explicite et n’est jamais partagée ni transmise à des tiers sans votre consentement actif. Vos favoris, votre historique et vos zones hors ligne restent stockés localement sur votre appareil.
          </p>
          <p className="text-xs text-neutral-500 leading-relaxed pt-2 border-t border-neutral-100">
            Sources cartographiques : Imagerie satellite & élévation Google Maps Platform (soumise aux{' '}
            <a
              href="https://maps.google.com/help/terms_maps/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#FF8C00]"
            >
              Conditions d’utilisation Google Maps
            </a>
            {' '}et à la{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#FF8C00]"
            >
              Politique de confidentialité Google
            </a>
            ), données environnementales OpenStreetMap et algorithme de filtrage de Kalman multi-constellations (GPS, GLONASS, Galileo, BeiDou).
          </p>
          <div className="pt-2 flex items-center gap-2 text-xs text-neutral-600">
            <Mail className="w-4 h-4 text-[#FF8C00]" />
            <span>Support terrain : 0704002387 · Conception Jean Cyrille Ahoret</span>
          </div>
        </section>
      </div>
    </div>
  );
};

import React from 'react';
import { cardinalDirection } from '../utils/geo';

interface CompassDialProps {
  heading: number | null;
  size?: 'sm' | 'lg';
}

export const CompassDial: React.FC<CompassDialProps> = ({ heading, size = 'lg' }) => {
  const deg = heading ?? 0;
  const isSmall = size === 'sm';
  const dim = isSmall ? 84 : 180;

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative flex items-center justify-center rounded-full bg-white border border-neutral-200 shadow-sm"
        style={{ width: dim, height: dim }}
      >
        <svg
          viewBox="0 0 160 160"
          className="w-full h-full"
          aria-label={`Boussole indiquant ${heading !== null ? `${Math.round(deg)} degrés` : 'cap indisponible'}`}
        >
          {/* Outer degree ticks */}
          {Array.from({ length: 24 }).map((_, idx) => {
            const angle = idx * 15;
            const isMajor = angle % 90 === 0;
            const r1 = isMajor ? 64 : 68;
            const r2 = 74;
            const rad = ((angle - 90) * Math.PI) / 180;
            return (
              <line
                key={angle}
                x1={80 + r1 * Math.cos(rad)}
                y1={80 + r1 * Math.sin(rad)}
                x2={80 + r2 * Math.cos(rad)}
                y2={80 + r2 * Math.sin(rad)}
                stroke={isMajor ? '#FF8C00' : '#D4D4D8'}
                strokeWidth={isMajor ? 2.2 : 1.2}
                strokeLinecap="round"
              />
            );
          })}

          {/* Cardinal labels */}
          <text x="80" y="23" textAnchor="middle" fill="#FF8C00" fontSize="13" fontWeight="700">
            N
          </text>
          <text x="139" y="84" textAnchor="middle" fill="#333333" fontSize="12" fontWeight="600">
            E
          </text>
          <text x="80" y="145" textAnchor="middle" fill="#333333" fontSize="12" fontWeight="600">
            S
          </text>
          <text x="21" y="84" textAnchor="middle" fill="#333333" fontSize="12" fontWeight="600">
            O
          </text>

          {/* Rotating needle */}
          <g
            transform={`rotate(${deg} 80 80)`}
            style={{ transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <polygon points="80,32 87,80 80,74 73,80" fill="#FF8C00" />
            <polygon points="80,128 87,80 80,86 73,80" fill="#E4E4E7" />
            <circle cx="80" cy="80" r="6" fill="#FFFFFF" stroke="#FF8C00" strokeWidth="3" />
          </g>
        </svg>
      </div>
      {!isSmall && (
        <div className="mt-3 text-center">
          <div className="font-mono text-2xl font-bold text-[#333333] tabular-nums">
            {heading !== null ? `${Math.round(deg)}°` : '—°'}{' '}
            <span className="text-[#FF8C00]">{cardinalDirection(heading)}</span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {heading !== null ? 'Cap magnétique / GNSS actif' : 'Déplacez l’appareil pour cap'}
          </p>
        </div>
      )}
    </div>
  );
};

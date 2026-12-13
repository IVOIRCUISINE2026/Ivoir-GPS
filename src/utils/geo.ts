import type { AppSettings, CoordFormat, FavoritePlace, HistoryEntry, UnitSystem } from '../types';

export function toDMS(decimal: number, isLat: boolean): string {
  const abs = Math.abs(decimal);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = ((minFloat - min) * 60).toFixed(1);
  const hemi = isLat ? (decimal >= 0 ? 'N' : 'S') : decimal >= 0 ? 'E' : 'O';
  return `${deg}°${min}'${sec}"${hemi}`;
}

export function formatCoord(decimal: number, isLat: boolean, format: CoordFormat): string {
  if (format === 'dms') {
    return toDMS(decimal, isLat);
  }
  return `${decimal.toFixed(6)}°`;
}

export function formatDualCoord(lat: number, lng: number) {
  return {
    latDec: `${lat.toFixed(6)}°`,
    latDms: toDMS(lat, true),
    lngDec: `${lng.toFixed(6)}°`,
    lngDms: toDMS(lng, false),
  };
}

export function formatAltitude(meters: number | null, units: UnitSystem): string {
  if (meters === null || Number.isNaN(meters)) return '—';
  if (units === 'pieds') {
    return `${Math.round(meters * 3.28084)} pi`;
  }
  return `${Math.round(meters)} m`;
}

export function formatDistance(meters: number, units: UnitSystem): string {
  if (units === 'pieds') {
    const feet = meters * 3.28084;
    if (feet >= 5280) {
      return `${(feet / 5280).toFixed(2)} mi`;
    }
    return `${Math.round(feet)} pi`;
  }
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}

export function haversineDistance(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function bearingDegrees(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function cardinalDirection(deg: number | null): string {
  if (deg === null || Number.isNaN(deg)) return '—';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const idx = Math.round(((deg % 360) / 22.5)) % 16;
  return dirs[idx];
}

export function formatTimestampFR(ts: number): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ts));
}

/**
 * 2D + Altitude Kalman filter for GNSS coordinate stabilization and accuracy convergence.
 */
export class KalmanGeoFilter {
  private variance = -1;
  private lat = 0;
  private lng = 0;
  private altitude: number | null = null;
  private timestamp = 0;
  private sampleCount = 0;
  private readonly minAccuracyMeters = 1.5;

  reset() {
    this.variance = -1;
    this.lat = 0;
    this.lng = 0;
    this.altitude = null;
    this.timestamp = 0;
    this.sampleCount = 0;
  }

  process(
    lat: number,
    lng: number,
    accuracy: number,
    altitude: number | null,
    timestamp: number,
    speedMps = 3
  ) {
    const clampedAcc = Math.max(accuracy, this.minAccuracyMeters);
    this.sampleCount += 1;

    if (this.variance < 0) {
      this.lat = lat;
      this.lng = lng;
      this.altitude = altitude;
      this.timestamp = timestamp;
      this.variance = clampedAcc * clampedAcc;
    } else {
      const dtSec = Math.max(0, (timestamp - this.timestamp) / 1000);
      if (dtSec > 0) {
        // Process noise proportional to elapsed time and motion
        this.variance += dtSec * speedMps * speedMps * 0.45;
        this.timestamp = timestamp;
      }

      const measurementVar = clampedAcc * clampedAcc;
      const k = this.variance / (this.variance + measurementVar);

      this.lat += k * (lat - this.lat);
      this.lng += k * (lng - this.lng);
      if (altitude !== null) {
        this.altitude = this.altitude === null ? altitude : this.altitude + k * (altitude - this.altitude);
      }
      this.variance = (1 - k) * this.variance;
    }

    const filteredAccuracy = Math.max(1.2, Math.sqrt(this.variance));
    return {
      lat: this.lat,
      lng: this.lng,
      altitude: this.altitude,
      accuracy: Number(filteredAccuracy.toFixed(1)),
      sampleCount: this.sampleCount,
    };
  }
}

export interface ExportPoint {
  name: string;
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number;
  timestamp: number;
  notes?: string;
}

export function favoritesToExportPoints(items: FavoritePlace[]): ExportPoint[] {
  return items.map((f) => ({
    name: f.name,
    lat: f.lat,
    lng: f.lng,
    altitude: f.altitude,
    accuracy: f.accuracy,
    timestamp: f.createdAt,
    notes: f.notes || f.address || f.category,
  }));
}

export function historyToExportPoints(items: HistoryEntry[]): ExportPoint[] {
  return items.map((h, i) => ({
    name: h.address ? h.address : `Relevé #${items.length - i}`,
    lat: h.lat,
    lng: h.lng,
    altitude: h.altitude,
    accuracy: h.accuracy,
    timestamp: h.timestamp,
    notes: h.isExactValidated ? 'Précision validée ≤ 5 m' : 'Affinage en cours',
  }));
}

export function exportToTXT(points: ExportPoint[], settings: AppSettings): string {
  const header = [
    "IVOIR'GPS — EXPORT DE COORDONNÉES",
    `Généré le : ${formatTimestampFR(Date.now())}`,
    `Format : ${settings.coordFormat === 'dms' ? 'Degrés Minutes Secondes (DMS)' : 'Décimal'}`,
    `Nombre de points : ${points.length}`,
    '------------------------------------------------------------',
  ];
  const lines = points.map((p, idx) => {
    const dual = formatDualCoord(p.lat, p.lng);
    return [
      `${idx + 1}. ${p.name}`,
      `   Latitude  : ${dual.latDec} (${dual.latDms})`,
      `   Longitude : ${dual.lngDec} (${dual.lngDms})`,
      `   Altitude  : ${formatAltitude(p.altitude, settings.units)}`,
      `   Précision : ±${p.accuracy.toFixed(1)} m`,
      `   Date      : ${formatTimestampFR(p.timestamp)}`,
      p.notes ? `   Note      : ${p.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  });
  return [...header, ...lines].join('\n\n');
}

export function exportToCSV(points: ExportPoint[]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = 'Nom,Latitude,Longitude,Latitude_DMS,Longitude_DMS,Altitude_m,Precision_m,Horodatage_ISO,Notes';
  const rows = points.map((p) =>
    [
      esc(p.name),
      p.lat.toFixed(6),
      p.lng.toFixed(6),
      esc(toDMS(p.lat, true)),
      esc(toDMS(p.lng, false)),
      p.altitude !== null ? Math.round(p.altitude) : '',
      p.accuracy.toFixed(1),
      new Date(p.timestamp).toISOString(),
      esc(p.notes || ''),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function exportToGPX(points: ExportPoint[]): string {
  const escXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const wpts = points
    .map(
      (p) => `  <wpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">
    ${p.altitude !== null ? `<ele>${p.altitude.toFixed(1)}</ele>` : ''}
    <time>${new Date(p.timestamp).toISOString()}</time>
    <name>${escXml(p.name)}</name>
    ${p.notes ? `<desc>${escXml(p.notes)}</desc>` : ''}
  </wpt>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Ivoir'GPS (Jean Cyrille Ahoret)" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>Export Ivoir'GPS</name>
    <time>${new Date().toISOString()}</time>
  </metadata>
${wpts}
</gpx>`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

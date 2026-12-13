export type AppScreen =
  | 'carte'
  | 'details'
  | 'environnement'
  | 'favoris'
  | 'historique'
  | 'parametres'
  | 'apropos';

export type MapTypeOption = 'satellite' | 'hybrid' | 'roadmap' | 'terrain';
export type UnitSystem = 'metres' | 'pieds';
export type CoordFormat = 'decimal' | 'dms';
export type AnalysisRadius = 50 | 100 | 500 | 1000;

export type GpsSourceMode = 'gnss' | 'acquiring' | 'simulation' | 'paused';

export type EnvironmentLayerKey =
  | 'vegetation'
  | 'habitations'
  | 'voies'
  | 'eau'
  | 'equipements';

export interface GpsReading {
  lat: number;
  lng: number;
  rawLat: number;
  rawLng: number;
  altitude: number | null;
  rawAltitude: number | null;
  barometricCorrected: boolean;
  accuracy: number;
  rawAccuracy: number;
  heading: number | null;
  speed: number | null;
  timestamp: number;
  sampleCount: number;
  isExactValidated: boolean;
  sourceMode: GpsSourceMode;
  sourcesUsed: string[];
}

export interface FavoritePlace {
  id: string;
  name: string;
  category: 'Terrain' | 'Habitation' | 'Plantation' | 'Point d’eau' | 'Équipement' | 'Autre';
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number;
  address?: string;
  notes?: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number;
  heading: number | null;
  isExactValidated: boolean;
  address?: string;
  timestamp: number;
}

export interface OfflineZone {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  radiusKm: number;
  sizeMb: number;
  downloadedAt: number;
  cachedFeaturesCount: number;
}

export interface AppSettings {
  units: UnitSystem;
  coordFormat: CoordFormat;
  defaultMapType: MapTypeOption;
  notifications: boolean;
  locationConsent: boolean;
  highPrecisionMode: boolean;
}

export interface EnvironmentFeature {
  id: string;
  layer: EnvironmentLayerKey;
  subType: string;
  name: string;
  lat: number;
  lng: number;
  distanceMeters: number;
}

export interface EnvironmentReport {
  lat: number;
  lng: number;
  radius: AnalysisRadius;
  generatedAt: number;
  dataSource: 'OpenStreetMap Live' | 'Données locales en cache' | 'Estimation locale hors ligne';
  vegetation: {
    dominantType: string;
    coverDensity: 'Faible' | 'Modérée' | 'Dense' | 'Très dense';
    vegetatedPercent: number;
    breakdown: Array<{ label: string; percent: number }>;
  };
  habitations: {
    count: number;
    nearestDistanceMeters: number | null;
    densityLabel: 'Isolé' | 'Faible' | 'Modérée' | 'Dense';
    typesBreakdown: Array<{ label: string; count: number }>;
  };
  voies: {
    routesCount: number;
    pistesCount: number;
    sentiersCount: number;
    nearestDistanceMeters: number | null;
    nearestName: string | null;
  };
  eau: {
    count: number;
    types: string[];
    nearestDistanceMeters: number | null;
    nearestName: string | null;
  };
  equipements: {
    ecoles: number;
    sante: number;
    marches: number;
    cultes: number;
    stations: number;
    banques: number;
    nearestItems: Array<{ label: string; category: string; distanceMeters: number }>;
  };
  relief: {
    terrainType: 'Plaine / Plat' | 'Pente douce' | 'Colline' | 'Bas-fond';
    slopePercent: number;
    minAltitude: number | null;
    maxAltitude: number | null;
  };
  features: EnvironmentFeature[];
}

export interface MeasurePoint {
  lat: number;
  lng: number;
  label: string;
}

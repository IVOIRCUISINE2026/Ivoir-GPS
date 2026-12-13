import type {
  AnalysisRadius,
  EnvironmentFeature,
  EnvironmentReport,
} from '../types';
import { haversineDistance } from '../utils/geo';

const OSM_CACHE_KEY = 'ivoirgps_osm_cache_v1';

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function getCacheMap(): Record<string, EnvironmentReport> {
  try {
    const raw = localStorage.getItem(OSM_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, EnvironmentReport>) : {};
  } catch {
    return {};
  }
}

function saveToCache(key: string, report: EnvironmentReport) {
  try {
    const map = getCacheMap();
    const keys = Object.keys(map);
    if (keys.length > 25) {
      delete map[keys[0]];
    }
    map[key] = report;
    localStorage.setItem(OSM_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildCacheKey(lat: number, lng: number, radius: AnalysisRadius): string {
  return `${lat.toFixed(3)}_${lng.toFixed(3)}_${radius}`;
}

function classifyVegetation(tags: Record<string, string>): string | null {
  const natural = tags.natural;
  const landuse = tags.landuse;
  const crop = tags.crop;

  if (crop || landuse === 'orchard' || tags.trees) {
    if (crop === 'cocoa' || crop === 'coffee') return 'Plantation (cacao / café)';
    if (crop === 'rubber') return 'Plantation (hévéa)';
    if (crop === 'oil_palm') return 'Plantation (palmier à huile)';
    if (crop === 'cashew') return 'Plantation (anacarde)';
    return 'Plantation (cacao, hévéa, palmier, anacarde)';
  }
  if (natural === 'wood' || landuse === 'forest') return 'Forêt';
  if (natural === 'grassland' || natural === 'heath') return 'Savane';
  if (natural === 'scrub') return 'Broussailles';
  if (landuse === 'farmland') return 'Cultures';
  if (landuse === 'meadow' || landuse === 'grass' || tags.leisure === 'park' || tags.leisure === 'garden') {
    return 'Pelouse / jardin';
  }
  return null;
}

function classifyBuilding(tags: Record<string, string>): string {
  const b = tags.building;
  if (b === 'apartments' || b === 'commercial' || b === 'office' || (tags['building:levels'] && Number(tags['building:levels']) >= 3)) {
    return 'Immeubles';
  }
  if (b === 'detached' || b === 'villa') return 'Villas';
  if (b === 'courtyard' || b === 'compound') return 'Cours communes';
  if (tags.place === 'village' || tags.place === 'hamlet') return 'Villages / hameaux';
  return 'Maisons';
}

function classifyRoad(tags: Record<string, string>): 'Routes' | 'Pistes' | 'Sentiers' {
  const hw = tags.highway;
  if (hw === 'track' || hw === 'unclassified') return 'Pistes';
  if (hw === 'path' || hw === 'footway' || hw === 'cycleway' || hw === 'steps') return 'Sentiers';
  return 'Routes';
}

function classifyWater(tags: Record<string, string>): string | null {
  const ww = tags.waterway;
  const nat = tags.natural;
  const water = tags.water;

  if (water === 'lagoon' || nat === 'coastline') return 'Lagunes';
  if (water === 'lake' || water === 'reservoir' || nat === 'water') return 'Lacs';
  if (ww === 'river' || ww === 'canal') return 'Rivières';
  if (ww === 'stream' || ww === 'drain' || nat === 'wetland') return 'Marigots';
  return null;
}

function classifyAmenity(tags: Record<string, string>): {
  bucket: 'ecoles' | 'sante' | 'marches' | 'cultes' | 'stations' | 'banques';
  label: string;
} | null {
  const am = tags.amenity;
  if (am === 'school' || am === 'college' || am === 'university' || am === 'kindergarten') {
    return { bucket: 'ecoles', label: 'Écoles' };
  }
  if (am === 'hospital' || am === 'clinic' || am === 'doctors' || am === 'pharmacy') {
    return { bucket: 'sante', label: 'Centres de santé' };
  }
  if (am === 'marketplace' || tags.shop === 'supermarket') {
    return { bucket: 'marches', label: 'Marchés' };
  }
  if (am === 'place_of_worship') {
    return { bucket: 'cultes', label: 'Lieux de culte' };
  }
  if (am === 'fuel') {
    return { bucket: 'stations', label: 'Stations-service' };
  }
  if (am === 'bank' || am === 'atm' || am === 'money_transfer') {
    return { bucket: 'banques', label: 'Banques / paiement' };
  }
  return null;
}

export async function sampleReliefFromGoogleElevation(
  lat: number,
  lng: number,
  radius: AnalysisRadius
): Promise<{
  terrainType: EnvironmentReport['relief']['terrainType'];
  slopePercent: number;
  minAltitude: number | null;
  maxAltitude: number | null;
}> {
  const fallback = {
    terrainType: 'Pente douce' as const,
    slopePercent: 2.4,
    minAltitude: null,
    maxAltitude: null,
  };

  try {
    if (typeof google === 'undefined' || !google.maps?.importLibrary) {
      return fallback;
    }
    const { ElevationService } = (await google.maps.importLibrary(
      'elevation'
    )) as google.maps.ElevationLibrary;
    const elevator = new ElevationService();
    const dLat = (radius * 0.65) / 111320;
    const dLng = (radius * 0.65) / (111320 * Math.cos((lat * Math.PI) / 180));
    const samplePoints = [
      { lat, lng },
      { lat: lat + dLat, lng },
      { lat: lat - dLat, lng },
      { lat, lng: lng + dLng },
      { lat, lng: lng - dLng },
    ];
    const { results } = await elevator.getElevationForLocations({ locations: samplePoints });
    if (!results || results.length < 2) return fallback;

    const elevations = results.map((r) => r.elevation);
    const minAlt = Math.round(Math.min(...elevations));
    const maxAlt = Math.round(Math.max(...elevations));
    const centerAlt = elevations[0];
    const span = maxAlt - minAlt;
    const slope = Number(((span / Math.max(radius * 1.3, 30)) * 100).toFixed(1));

    let terrainType: EnvironmentReport['relief']['terrainType'] = 'Plaine / Plat';
    if (slope >= 8) {
      terrainType = centerAlt >= (minAlt + maxAlt) / 2 ? 'Colline' : 'Bas-fond';
    } else if (slope >= 2.5) {
      terrainType = centerAlt <= minAlt + 1.5 && span >= 3 ? 'Bas-fond' : 'Pente douce';
    }

    return {
      terrainType,
      slopePercent: slope,
      minAltitude: minAlt,
      maxAltitude: maxAlt,
    };
  } catch {
    return fallback;
  }
}

export function buildLocalFallbackReport(
  lat: number,
  lng: number,
  radius: AnalysisRadius,
  source: EnvironmentReport['dataSource'],
  relief: EnvironmentReport['relief']
): EnvironmentReport {
  // Contextual local estimation based on Ivorian geographic zones when Overpass is unreachable offline
  const isCoastalAbidjan = lat < 5.45 && lng > -4.3 && lng < -3.7;
  const isBancoForest = lat > 5.36 && lat < 5.43 && lng > -4.08 && lng < -4.02;

  const vegPercent = isBancoForest ? 84 : isCoastalAbidjan ? 22 : 62;
  const dominantVeg = isBancoForest
    ? 'Forêt'
    : isCoastalAbidjan
      ? 'Pelouse / jardin'
      : 'Plantation (cacao, hévéa, palmier, anacarde)';

  const baseCount = Math.max(1, Math.round((radius / 100) * (isBancoForest ? 1.5 : isCoastalAbidjan ? 14 : 5)));
  const features: EnvironmentFeature[] = [
    {
      id: 'local-veg-1',
      layer: 'vegetation',
      subType: dominantVeg,
      name: dominantVeg,
      lat: lat + 0.00045,
      lng: lng + 0.00035,
      distanceMeters: Math.round(radius * 0.38),
    },
    {
      id: 'local-hab-1',
      layer: 'habitations',
      subType: isCoastalAbidjan ? 'Immeubles' : 'Maisons',
      name: isCoastalAbidjan ? 'Bâti urbain proche' : 'Habitation voisine',
      lat: lat - 0.00032,
      lng: lng + 0.00041,
      distanceMeters: Math.round(radius * 0.32),
    },
    {
      id: 'local-road-1',
      layer: 'voies',
      subType: isBancoForest ? 'Sentiers' : 'Routes',
      name: isBancoForest ? 'Sentier forestier' : 'Voie d’accès principale',
      lat: lat + 0.00022,
      lng: lng - 0.00028,
      distanceMeters: Math.round(radius * 0.25),
    },
  ];

  return {
    lat,
    lng,
    radius,
    generatedAt: Date.now(),
    dataSource: source,
    vegetation: {
      dominantType: dominantVeg,
      coverDensity: vegPercent >= 70 ? 'Très dense' : vegPercent >= 45 ? 'Dense' : vegPercent >= 20 ? 'Modérée' : 'Faible',
      vegetatedPercent: vegPercent,
      breakdown: [
        { label: dominantVeg, percent: Math.round(vegPercent * 0.72) },
        { label: 'Broussailles', percent: Math.round(vegPercent * 0.28) },
      ],
    },
    habitations: {
      count: baseCount,
      nearestDistanceMeters: Math.round(radius * 0.32),
      densityLabel: baseCount > 25 ? 'Dense' : baseCount > 8 ? 'Modérée' : baseCount > 2 ? 'Faible' : 'Isolé',
      typesBreakdown: isCoastalAbidjan
        ? [
            { label: 'Immeubles', count: Math.ceil(baseCount * 0.55) },
            { label: 'Villas', count: Math.floor(baseCount * 0.45) },
          ]
        : [
            { label: 'Maisons', count: Math.ceil(baseCount * 0.65) },
            { label: 'Cours communes', count: Math.floor(baseCount * 0.35) },
          ],
    },
    voies: {
      routesCount: isBancoForest ? 1 : 3,
      pistesCount: isBancoForest ? 2 : 1,
      sentiersCount: isBancoForest ? 4 : 1,
      nearestDistanceMeters: Math.round(radius * 0.25),
      nearestName: isBancoForest ? 'Sentier pédestre du Banco' : 'Voie urbaine locale',
    },
    eau: {
      count: isCoastalAbidjan ? 1 : 0,
      types: isCoastalAbidjan ? ['Lagunes'] : [],
      nearestDistanceMeters: isCoastalAbidjan ? Math.round(radius * 0.78) : null,
      nearestName: isCoastalAbidjan ? 'Lagune Ébrié' : null,
    },
    equipements: {
      ecoles: isCoastalAbidjan ? 2 : 0,
      sante: isCoastalAbidjan ? 1 : 0,
      marches: isCoastalAbidjan ? 1 : 0,
      cultes: 1,
      stations: isCoastalAbidjan ? 1 : 0,
      banques: isCoastalAbidjan ? 2 : 0,
      nearestItems: [
        { label: 'Lieu de culte local', category: 'Lieux de culte', distanceMeters: Math.round(radius * 0.55) },
      ],
    },
    relief,
    features,
  };
}

export async function analyzeEnvironment(
  lat: number,
  lng: number,
  radius: AnalysisRadius,
  options?: { forceRefresh?: boolean }
): Promise<EnvironmentReport> {
  const cacheKey = buildCacheKey(lat, lng, radius);
  const cache = getCacheMap();

  if (!options?.forceRefresh && cache[cacheKey]) {
    const cached = cache[cacheKey];
    return { ...cached, dataSource: 'Données locales en cache' };
  }

  const reliefPromise = sampleReliefFromGoogleElevation(lat, lng, radius);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const relief = await reliefPromise;
    return buildLocalFallbackReport(lat, lng, radius, 'Estimation locale hors ligne', relief);
  }

  const query = `
[out:json][timeout:12];
(
  node(around:${radius},${lat},${lng})[~"^(natural|landuse|building|highway|waterway|amenity|place)$"~"."];
  way(around:${radius},${lat},${lng})[~"^(natural|landuse|building|highway|waterway|amenity)$"~"."];
);
out center 250;
  `.trim();

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 11000);
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);

    if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
    const data = (await res.json()) as { elements?: OsmElement[] };
    const elements = data.elements ?? [];
    const relief = await reliefPromise;

    const vegCounts: Record<string, number> = {};
    const buildingCounts: Record<string, number> = {};
    let totalBuildings = 0;
    let nearestBuildingDist: number | null = null;

    let routesCount = 0;
    let pistesCount = 0;
    let sentiersCount = 0;
    let nearestRoadDist: number | null = null;
    let nearestRoadName: string | null = null;

    const waterTypes = new Set<string>();
    let waterCount = 0;
    let nearestWaterDist: number | null = null;
    let nearestWaterName: string | null = null;

    const equipCounts = {
      ecoles: 0,
      sante: 0,
      marches: 0,
      cultes: 0,
      stations: 0,
      banques: 0,
    };
    const nearestAmenities: Array<{ label: string; category: string; distanceMeters: number }> = [];
    const features: EnvironmentFeature[] = [];

    for (const el of elements) {
      const tags = el.tags;
      if (!tags) continue;
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;

      const dist = Math.round(haversineDistance({ lat, lng }, { lat: elLat, lng: elLng }));
      const name = tags.name || tags['name:fr'] || '';

      const veg = classifyVegetation(tags);
      if (veg) {
        vegCounts[veg] = (vegCounts[veg] ?? 0) + 1;
        if (features.length < 120) {
          features.push({
            id: `${el.type}-${el.id}`,
            layer: 'vegetation',
            subType: veg,
            name: name || veg,
            lat: elLat,
            lng: elLng,
            distanceMeters: dist,
          });
        }
      }

      if (tags.building || tags.place === 'village' || tags.place === 'hamlet') {
        const bType = classifyBuilding(tags);
        buildingCounts[bType] = (buildingCounts[bType] ?? 0) + 1;
        totalBuildings += 1;
        if (nearestBuildingDist === null || dist < nearestBuildingDist) {
          nearestBuildingDist = dist;
        }
        if (features.length < 120) {
          features.push({
            id: `${el.type}-${el.id}`,
            layer: 'habitations',
            subType: bType,
            name: name || bType,
            lat: elLat,
            lng: elLng,
            distanceMeters: dist,
          });
        }
      }

      if (tags.highway) {
        const rType = classifyRoad(tags);
        if (rType === 'Routes') routesCount += 1;
        else if (rType === 'Pistes') pistesCount += 1;
        else sentiersCount += 1;

        if (nearestRoadDist === null || dist < nearestRoadDist) {
          nearestRoadDist = dist;
          nearestRoadName = name || rType;
        }
        if (features.length < 120) {
          features.push({
            id: `${el.type}-${el.id}`,
            layer: 'voies',
            subType: rType,
            name: name || rType,
            lat: elLat,
            lng: elLng,
            distanceMeters: dist,
          });
        }
      }

      const water = classifyWater(tags);
      if (water) {
        waterCount += 1;
        waterTypes.add(water);
        if (nearestWaterDist === null || dist < nearestWaterDist) {
          nearestWaterDist = dist;
          nearestWaterName = name || water;
        }
        if (features.length < 120) {
          features.push({
            id: `${el.type}-${el.id}`,
            layer: 'eau',
            subType: water,
            name: name || water,
            lat: elLat,
            lng: elLng,
            distanceMeters: dist,
          });
        }
      }

      const amen = classifyAmenity(tags);
      if (amen) {
        equipCounts[amen.bucket] += 1;
        nearestAmenities.push({
          label: name || amen.label,
          category: amen.label,
          distanceMeters: dist,
        });
        if (features.length < 120) {
          features.push({
            id: `${el.type}-${el.id}`,
            layer: 'equipements',
            subType: amen.label,
            name: name || amen.label,
            lat: elLat,
            lng: elLng,
            distanceMeters: dist,
          });
        }
      }
    }

    const vegTotal = Object.values(vegCounts).reduce((a, b) => a + b, 0);
    const vegEntries = Object.entries(vegCounts).sort((a, b) => b[1] - a[1]);

    // Estimate vegetated surface % from OSM vegetation hits vs built-up density
    let vegetatedPercent = 18;
    if (vegTotal > 0) {
      const ratio = vegTotal / Math.max(1, vegTotal + totalBuildings * 0.45);
      vegetatedPercent = Math.min(94, Math.max(12, Math.round(ratio * 88)));
    } else if (totalBuildings === 0) {
      vegetatedPercent = 58;
    } else if (totalBuildings > 30) {
      vegetatedPercent = 9;
    }

    const dominantType =
      vegEntries[0]?.[0] ?? (totalBuildings > 15 ? 'Pelouse / jardin' : 'Broussailles');

    const vegBreakdown =
      vegEntries.length > 0
        ? vegEntries.slice(0, 4).map(([label, count]) => ({
            label,
            percent: Math.round((count / vegTotal) * 100),
          }))
        : [{ label: dominantType, percent: 100 }];

    const coverDensity: EnvironmentReport['vegetation']['coverDensity'] =
      vegetatedPercent >= 70
        ? 'Très dense'
        : vegetatedPercent >= 45
          ? 'Dense'
          : vegetatedPercent >= 20
            ? 'Modérée'
            : 'Faible';

    const densityLabel: EnvironmentReport['habitations']['densityLabel'] =
      totalBuildings >= 35
        ? 'Dense'
        : totalBuildings >= 10
          ? 'Modérée'
          : totalBuildings >= 2
            ? 'Faible'
            : 'Isolé';

    const typesBreakdown = Object.entries(buildingCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({ label, count }));

    nearestAmenities.sort((a, b) => a.distanceMeters - b.distanceMeters);

    const report: EnvironmentReport = {
      lat,
      lng,
      radius,
      generatedAt: Date.now(),
      dataSource: 'OpenStreetMap Live',
      vegetation: {
        dominantType,
        coverDensity,
        vegetatedPercent,
        breakdown: vegBreakdown,
      },
      habitations: {
        count: totalBuildings,
        nearestDistanceMeters: nearestBuildingDist,
        densityLabel,
        typesBreakdown,
      },
      voies: {
        routesCount,
        pistesCount,
        sentiersCount,
        nearestDistanceMeters: nearestRoadDist,
        nearestName: nearestRoadName,
      },
      eau: {
        count: waterCount,
        types: Array.from(waterTypes),
        nearestDistanceMeters: nearestWaterDist,
        nearestName: nearestWaterName,
      },
      equipements: {
        ...equipCounts,
        nearestItems: nearestAmenities.slice(0, 8),
      },
      relief,
      features,
    };

    saveToCache(cacheKey, report);
    return report;
  } catch {
    const relief = await reliefPromise;
    const fallback = buildLocalFallbackReport(
      lat,
      lng,
      radius,
      'Estimation locale hors ligne',
      relief
    );
    saveToCache(cacheKey, fallback);
    return fallback;
  }
}

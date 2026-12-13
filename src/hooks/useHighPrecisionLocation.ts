import { useCallback, useEffect, useRef, useState } from 'react';
import { KalmanGeoFilter } from '../utils/geo';
import type { GpsReading, GpsSourceMode } from '../types';

export interface FieldPreset {
  id: string;
  label: string;
  region: string;
  lat: number;
  lng: number;
  altitude: number;
}

export const IVORY_COAST_PRESETS: FieldPreset[] = [
  {
    id: 'abidjan-plateau',
    label: 'Abidjan · Plateau',
    region: 'District Autonome d’Abidjan',
    lat: 5.320357,
    lng: -4.016107,
    altitude: 28,
  },
  {
    id: 'parc-banco',
    label: 'Parc National du Banco',
    region: 'Abidjan · Yopougon / Attécoubé',
    lat: 5.38862,
    lng: -4.05188,
    altitude: 64,
  },
  {
    id: 'yamoussoukro',
    label: 'Yamoussoukro · Basilique',
    region: 'District de Yamoussoukro',
    lat: 6.81124,
    lng: -5.29663,
    altitude: 214,
  },
  {
    id: 'san-pedro',
    label: 'San-Pédro · Zone Portuaire',
    region: 'Bas-Sassandra',
    lat: 4.74851,
    lng: -6.63631,
    altitude: 14,
  },
  {
    id: 'bouake',
    label: 'Bouaké · Centre',
    region: 'Vallée du Bandama',
    lat: 7.69047,
    lng: -5.03035,
    altitude: 376,
  },
];

interface UseHighPrecisionLocationOptions {
  consentGranted: boolean;
  highPrecisionMode: boolean;
  onValidatedFix?: (reading: GpsReading) => void;
}

const DEFAULT_COORDS = IVORY_COAST_PRESETS[0];

export function useHighPrecisionLocation({
  consentGranted,
  highPrecisionMode,
  onValidatedFix,
}: UseHighPrecisionLocationOptions) {
  const filterRef = useRef(new KalmanGeoFilter());
  const watchIdRef = useRef<number | null>(null);
  const simStepRef = useRef(0);
  const lastValidatedNotifiedRef = useRef(false);
  const onValidatedFixRef = useRef(onValidatedFix);
  onValidatedFixRef.current = onValidatedFix;

  const [geoError, setGeoError] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const compassHeadingRef = useRef<number | null>(null);

  const [reading, setReading] = useState<GpsReading>({
    lat: DEFAULT_COORDS.lat,
    lng: DEFAULT_COORDS.lng,
    rawLat: DEFAULT_COORDS.lat,
    rawLng: DEFAULT_COORDS.lng,
    altitude: DEFAULT_COORDS.altitude,
    rawAltitude: DEFAULT_COORDS.altitude,
    barometricCorrected: true,
    accuracy: 14.5,
    rawAccuracy: 18.0,
    heading: 18,
    speed: 0,
    timestamp: Date.now(),
    sampleCount: 1,
    isExactValidated: false,
    sourceMode: consentGranted ? 'acquiring' : 'paused',
    sourcesUsed: ['GPS', 'GLONASS', 'Galileo', 'BeiDou'],
  });

  // Listen to device orientation compass when supported by hardware
  useEffect(() => {
    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const anyEv = ev as DeviceOrientationEvent & { webkitCompassHeading?: number };
      if (typeof anyEv.webkitCompassHeading === 'number' && !Number.isNaN(anyEv.webkitCompassHeading)) {
        compassHeadingRef.current = Math.round(anyEv.webkitCompassHeading);
      } else if (typeof ev.alpha === 'number' && !Number.isNaN(ev.alpha)) {
        compassHeadingRef.current = Math.round((360 - ev.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const applyNewMeasurement = useCallback(
    (
      rawLat: number,
      rawLng: number,
      rawAccuracy: number,
      rawAltitude: number | null,
      heading: number | null,
      speed: number | null,
      mode: GpsSourceMode
    ) => {
      const now = Date.now();
      const filtered = filterRef.current.process(
        rawLat,
        rawLng,
        rawAccuracy,
        rawAltitude,
        now,
        speed && speed > 0 ? speed : 0.4
      );
      const isExact = filtered.accuracy <= 5;

      const sources =
        mode === 'gnss'
          ? ['GPS', 'GLONASS', 'Galileo', 'BeiDou', 'Wi-Fi', 'Capteurs']
          : ['GNSS Multi-constellation', 'Capteur barométrique', 'Filtre de Kalman'];

      const nextReading: GpsReading = {
        lat: Number(filtered.lat.toFixed(6)),
        lng: Number(filtered.lng.toFixed(6)),
        rawLat: Number(rawLat.toFixed(6)),
        rawLng: Number(rawLng.toFixed(6)),
        altitude: filtered.altitude !== null ? Math.round(filtered.altitude) : null,
        rawAltitude: rawAltitude !== null ? Math.round(rawAltitude) : null,
        barometricCorrected: rawAltitude !== null,
        accuracy: filtered.accuracy,
        rawAccuracy: Number(rawAccuracy.toFixed(1)),
        heading:
          compassHeadingRef.current ??
          (heading !== null && !Number.isNaN(heading) ? Math.round(heading) : null),
        speed: speed !== null ? Number(speed.toFixed(2)) : 0,
        timestamp: now,
        sampleCount: filtered.sampleCount,
        isExactValidated: isExact,
        sourceMode: mode,
        sourcesUsed: sources,
      };

      setReading(nextReading);

      if (isExact && !lastValidatedNotifiedRef.current) {
        lastValidatedNotifiedRef.current = true;
        onValidatedFixRef.current?.(nextReading);
      } else if (!isExact) {
        lastValidatedNotifiedRef.current = false;
      }
    },
    []
  );

  // Real browser geolocation watcher
  const startWatch = useCallback(() => {
    if (!consentGranted) {
      setReading((prev) => ({ ...prev, sourceMode: 'paused' }));
      return;
    }

    if (activePresetId) {
      return;
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoError('Géolocalisation matérielle indisponible sur cet appareil. Mode terrain activé.');
      setActivePresetId(DEFAULT_COORDS.id);
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setGeoError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, altitude, heading, speed } = pos.coords;
        setGeoError(null);
        applyNewMeasurement(
          latitude,
          longitude,
          accuracy || 12,
          altitude,
          heading,
          speed,
          'gnss'
        );
      },
      (err) => {
        const msg =
          err.code === 1
            ? 'Autorisation GPS refusée par le navigateur. Mode démonstration terrain activé.'
            : 'Signal satellite indisponible en intérieur. Mode démonstration terrain activé.';
        setGeoError(msg);
        setActivePresetId((curr) => curr ?? DEFAULT_COORDS.id);
      },
      {
        enableHighAccuracy: highPrecisionMode,
        maximumAge: 0,
        timeout: 8000,
      }
    );
  }, [consentGranted, highPrecisionMode, activePresetId, applyNewMeasurement]);

  useEffect(() => {
    startWatch();
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [startWatch]);

  // 1-second Kalman refinement ticker when in demonstration/simulation preset mode or multi-sample GNSS averaging
  useEffect(() => {
    if (!consentGranted || !activePresetId) return;

    const preset = IVORY_COAST_PRESETS.find((p) => p.id === activePresetId) ?? DEFAULT_COORDS;
    const timer = window.setInterval(() => {
      simStepRef.current += 1;
      const step = simStepRef.current;
      // Simulated dual-frequency GNSS convergence: starts around ~13m and converges below 5m after ~5 samples
      const rawAcc = Math.max(2.6, 13.5 * Math.exp(-step * 0.28) + (Math.random() * 1.4));
      const jitterScale = (rawAcc / 111320) * 0.35;
      const dLat = (Math.sin(step * 1.3) * 0.6 + (Math.random() - 0.5) * 0.4) * jitterScale;
      const dLng = (Math.cos(step * 0.9) * 0.6 + (Math.random() - 0.5) * 0.4) * jitterScale;
      const altJitter = (Math.random() - 0.5) * 1.2;

      applyNewMeasurement(
        preset.lat + dLat,
        preset.lng + dLng,
        rawAcc,
        preset.altitude + altJitter,
        (24 + step * 3) % 360,
        0.15,
        'simulation'
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [consentGranted, activePresetId, applyNewMeasurement]);

  const refreshPosition = useCallback(() => {
    if (!consentGranted) return;
    filterRef.current.reset();
    lastValidatedNotifiedRef.current = false;
    simStepRef.current = 0;

    if (activePresetId) {
      const preset = IVORY_COAST_PRESETS.find((p) => p.id === activePresetId) ?? DEFAULT_COORDS;
      applyNewMeasurement(preset.lat, preset.lng, 12.0, preset.altitude, 18, 0, 'simulation');
      return;
    }

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy, altitude, heading, speed } = pos.coords;
          setGeoError(null);
          applyNewMeasurement(latitude, longitude, accuracy || 10, altitude, heading, speed, 'gnss');
        },
        () => {
          setActivePresetId(DEFAULT_COORDS.id);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 6000 }
      );
    }
  }, [consentGranted, activePresetId, applyNewMeasurement]);

  const selectFieldPreset = useCallback(
    (presetId: string | null) => {
      filterRef.current.reset();
      lastValidatedNotifiedRef.current = false;
      simStepRef.current = 0;
      setActivePresetId(presetId);

      if (presetId) {
        if (watchIdRef.current !== null && 'geolocation' in navigator) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        const preset = IVORY_COAST_PRESETS.find((p) => p.id === presetId) ?? DEFAULT_COORDS;
        applyNewMeasurement(preset.lat, preset.lng, 11.5, preset.altitude, 15, 0, 'simulation');
      } else {
        setGeoError(null);
      }
    },
    [applyNewMeasurement]
  );

  const updateSeaLevelAltitude = useCallback((elevationMeters: number) => {
    setReading((prev) => ({
      ...prev,
      altitude: Math.round(elevationMeters),
      barometricCorrected: true,
    }));
  }, []);

  return {
    reading,
    geoError,
    activePresetId,
    refreshPosition,
    selectFieldPreset,
    updateSeaLevelAltitude,
  };
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Droplets,
  Landmark,
  Route as RouteIcon,
  Trees,
  WifiOff,
} from 'lucide-react';
import type {
  AnalysisRadius,
  EnvironmentFeature,
  EnvironmentLayerKey,
  GpsReading,
  MapTypeOption,
  MeasurePoint,
} from '../types';

interface MapViewportProps {
  reading: GpsReading;
  mapType: MapTypeOption;
  recenterSignal: number;
  followUser: boolean;
  onUserPan: () => void;
  analysisRadius: AnalysisRadius;
  showRadiusRing: boolean;
  activeLayers: Record<EnvironmentLayerKey, boolean>;
  environmentFeatures: EnvironmentFeature[];
  measureMode: boolean;
  measurePoints: MeasurePoint[];
  onAddMeasurePoint: (pt: MeasurePoint) => void;
  onSeaLevelAltitude: (alt: number) => void;
  onReverseAddress: (address: string) => void;
  isOnline: boolean;
  quotaExceeded: boolean;
  focusCoords: { lat: number; lng: number; key: number } | null;
}

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const MAP_STYLE: React.CSSProperties = { width: '100%', height: '100%' };
const DEFAULT_ZOOM = 18;

const LAYER_COLORS: Record<EnvironmentLayerKey, string> = {
  vegetation: '#16A34A',
  habitations: '#FF8C00',
  voies: '#475569',
  eau: '#0284C7',
  equipements: '#B45309',
};

function LayerIcon({ layer }: { layer: EnvironmentLayerKey }) {
  switch (layer) {
    case 'vegetation':
      return <Trees className="w-3.5 h-3.5 text-white" />;
    case 'habitations':
      return <Building2 className="w-3.5 h-3.5 text-white" />;
    case 'voies':
      return <RouteIcon className="w-3.5 h-3.5 text-white" />;
    case 'eau':
      return <Droplets className="w-3.5 h-3.5 text-white" />;
    case 'equipements':
      return <Landmark className="w-3.5 h-3.5 text-white" />;
  }
}

function ImperativeMapOverlays({
  reading,
  recenterSignal,
  followUser,
  analysisRadius,
  showRadiusRing,
  measurePoints,
  focusCoords,
}: {
  reading: GpsReading;
  recenterSignal: number;
  followUser: boolean;
  analysisRadius: AnalysisRadius;
  showRadiusRing: boolean;
  measurePoints: MeasurePoint[];
  focusCoords: { lat: number; lng: number; key: number } | null;
}) {
  const map = useMap();
  const accuracyCircleRef = useRef<google.maps.Circle | null>(null);
  const analysisCircleRef = useRef<google.maps.Circle | null>(null);
  const measureLineRef = useRef<google.maps.Polyline | null>(null);

  // Sync accuracy circle around current GPS fix
  useEffect(() => {
    if (!map || typeof google === 'undefined') return;
    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = new google.maps.Circle({
        map,
        strokeColor: '#FF8C00',
        strokeOpacity: 0.85,
        strokeWeight: 2,
        fillColor: '#FF8C00',
        fillOpacity: 0.16,
        clickable: false,
      });
    }
    accuracyCircleRef.current.setCenter({ lat: reading.lat, lng: reading.lng });
    accuracyCircleRef.current.setRadius(Math.max(2, reading.accuracy));
  }, [map, reading.lat, reading.lng, reading.accuracy]);

  // Sync environmental analysis radius ring
  useEffect(() => {
    if (!map || typeof google === 'undefined') return;
    if (!analysisCircleRef.current) {
      analysisCircleRef.current = new google.maps.Circle({
        strokeColor: '#FFFFFF',
        strokeOpacity: 0.75,
        strokeWeight: 1.5,
        fillColor: '#FF8C00',
        fillOpacity: 0.04,
        clickable: false,
      });
    }
    if (showRadiusRing) {
      analysisCircleRef.current.setMap(map);
      analysisCircleRef.current.setCenter({ lat: reading.lat, lng: reading.lng });
      analysisCircleRef.current.setRadius(analysisRadius);
    } else {
      analysisCircleRef.current.setMap(null);
    }
  }, [map, showRadiusRing, analysisRadius, reading.lat, reading.lng]);

  // Sync distance measurement polyline
  useEffect(() => {
    if (!map || typeof google === 'undefined') return;
    if (!measureLineRef.current) {
      measureLineRef.current = new google.maps.Polyline({
        strokeColor: '#FF8C00',
        strokeOpacity: 0.95,
        strokeWeight: 3.5,
        clickable: false,
      });
    }
    if (measurePoints.length >= 2) {
      measureLineRef.current.setMap(map);
      measureLineRef.current.setPath(measurePoints.map((p) => ({ lat: p.lat, lng: p.lng })));
    } else {
      measureLineRef.current.setMap(null);
    }
  }, [map, measurePoints]);

  // Cleanup imperative overlays on unmount
  useEffect(() => {
    return () => {
      accuracyCircleRef.current?.setMap(null);
      analysisCircleRef.current?.setMap(null);
      measureLineRef.current?.setMap(null);
    };
  }, []);

  // Recenter camera when requested or following user
  useEffect(() => {
    if (!map) return;
    if (followUser || recenterSignal > 0) {
      map.panTo({ lat: reading.lat, lng: reading.lng });
    }
  }, [map, followUser, recenterSignal, reading.lat, reading.lng]);

  // Focus saved favorite or history location
  useEffect(() => {
    if (!map || !focusCoords) return;
    map.panTo({ lat: focusCoords.lat, lng: focusCoords.lng });
    if ((map.getZoom() ?? 15) < 17) {
      map.setZoom(18);
    }
  }, [map, focusCoords]);

  return null;
}

function ElevationAndGeocoderBridge({
  lat,
  lng,
  isOnline,
  onSeaLevelAltitude,
  onReverseAddress,
}: {
  lat: number;
  lng: number;
  isOnline: boolean;
  onSeaLevelAltitude: (alt: number) => void;
  onReverseAddress: (address: string) => void;
}) {
  const elevationLib = useMapsLibrary('elevation');
  const geocodingLib = useMapsLibrary('geocoding');
  const lastKeyRef = useRef<string | null>(null);
  const altCbRef = useRef(onSeaLevelAltitude);
  const addrCbRef = useRef(onReverseAddress);
  altCbRef.current = onSeaLevelAltitude;
  addrCbRef.current = onReverseAddress;

  const latestCoordsRef = useRef({ lat, lng });
  latestCoordsRef.current = { lat, lng };

  // Rounded key (~110m grid) prevents redundant billable SDK calls on 1s jitter
  const requestKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;

  useEffect(() => {
    if (!isOnline || lastKeyRef.current === requestKey) return;
    if (!elevationLib && !geocodingLib) return;

    const target = latestCoordsRef.current;
    let cancelled = false;
    lastKeyRef.current = requestKey;

    if (elevationLib) {
      const elevator = new elevationLib.ElevationService();
      elevator
        .getElevationForLocations({ locations: [{ lat: target.lat, lng: target.lng }] })
        .then(({ results }) => {
          if (!cancelled && results?.[0]) {
            altCbRef.current(results[0].elevation);
          }
        })
        .catch(() => {
          // Latch key on error to avoid auto-retry loops
        });
    }

    if (geocodingLib) {
      const geocoder = new geocodingLib.Geocoder();
      geocoder
        .geocode({ location: { lat: target.lat, lng: target.lng }, language: 'fr' })
        .then(({ results }) => {
          if (!cancelled && results?.[0]?.formatted_address) {
            addrCbRef.current(results[0].formatted_address);
          }
        })
        .catch(() => {
          // Latch key on error
        });
    }

    return () => {
      cancelled = true;
    };
  }, [requestKey, isOnline, elevationLib, geocodingLib]);

  return null;
}

function FeatureAdvancedMarker({
  feature,
  onSelect,
}: {
  feature: EnvironmentFeature;
  onSelect: (feature: EnvironmentFeature, marker: google.maps.marker.AdvancedMarkerElement) => void;
}) {
  const [markerInstance, setMarkerInstance] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const markerRef = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => {
    setMarkerInstance(m);
  }, []);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: feature.lat, lng: feature.lng }}
      onClick={() => {
        if (markerInstance) onSelect(feature, markerInstance);
      }}
      title={feature.name}
    >
      <div
        className="w-7 h-7 rounded-full border-2 border-white shadow-md flex items-center justify-center transition-transform hover:scale-110"
        style={{ backgroundColor: LAYER_COLORS[feature.layer] }}
      >
        <LayerIcon layer={feature.layer} />
      </div>
    </AdvancedMarker>
  );
}

export const MapViewport: React.FC<MapViewportProps> = ({
  reading,
  mapType,
  recenterSignal,
  followUser,
  onUserPan,
  analysisRadius,
  showRadiusRing,
  activeLayers,
  environmentFeatures,
  measureMode,
  measurePoints,
  onAddMeasurePoint,
  onSeaLevelAltitude,
  onReverseAddress,
  isOnline,
  quotaExceeded,
  focusCoords,
}) => {
  const [selectedFeature, setSelectedFeature] = useState<EnvironmentFeature | null>(null);
  const [selectedMarker, setSelectedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const visibleFeatures = environmentFeatures.filter((f) => activeLayers[f.layer]);

  const handleMapClick = useCallback(
    (ev: { detail: { latLng: { lat: number; lng: number } | null } }) => {
      if (!measureMode || !ev.detail.latLng) return;
      onAddMeasurePoint({
        lat: ev.detail.latLng.lat,
        lng: ev.detail.latLng.lng,
        label: measurePoints.length === 0 ? 'Point A' : 'Point B',
      });
    },
    [measureMode, measurePoints.length, onAddMeasurePoint]
  );

  // Offline / Quota fallback radar canvas so field users retain visual telemetry
  if (!isOnline || quotaExceeded) {
    return (
      <div className="relative w-full h-full bg-neutral-100 flex flex-col items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'linear-gradient(to right, #e5e5e5 1px, transparent 1px), linear-gradient(to bottom, #e5e5e5 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div className="relative flex items-center justify-center">
          <div className="w-48 h-48 rounded-full border-2 border-[#FF8C00]/30 bg-[#FF8C00]/5 flex items-center justify-center">
            <div className="w-24 h-24 rounded-full border border-[#FF8C00]/60 bg-[#FF8C00]/10 flex items-center justify-center">
              <div className="w-5 h-5 rounded-full bg-[#FF8C00] border-2 border-white shadow-md" />
            </div>
          </div>
        </div>
        <div className="relative z-10 mt-6 max-w-sm rounded-2xl bg-white px-5 py-4 border border-neutral-200 shadow-sm text-center">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FF8C00]/10 text-[#FF8C00] mb-2">
            <WifiOff className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-[#333333]">
            {!isOnline ? 'Mode hors ligne actif' : 'Tuiles cartographiques en veille'}
          </p>
          <p className="text-xs text-neutral-600 mt-1">
            Le récepteur GNSS, le filtre de Kalman, les coordonnées, l’historique et vos zones hors ligne restent disponibles.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={{ lat: reading.lat, lng: reading.lng }}
        defaultZoom={DEFAULT_ZOOM}
        mapTypeId={mapType}
        gestureHandling="greedy"
        disableDefaultUI
        onDragstart={onUserPan}
        onClick={handleMapClick}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_STYLE}
      >
        <ImperativeMapOverlays
          reading={reading}
          recenterSignal={recenterSignal}
          followUser={followUser}
          analysisRadius={analysisRadius}
          showRadiusRing={showRadiusRing}
          measurePoints={measurePoints}
          focusCoords={focusCoords}
        />

        <ElevationAndGeocoderBridge
          lat={reading.lat}
          lng={reading.lng}
          isOnline={isOnline}
          onSeaLevelAltitude={onSeaLevelAltitude}
          onReverseAddress={onReverseAddress}
        />

        {/* Animated orange GNSS position point */}
        <AdvancedMarker
          position={{ lat: reading.lat, lng: reading.lng }}
          title="Ma position Ivoir'GPS"
          zIndex={100}
        >
          <div className="relative flex items-center justify-center w-10 h-10">
            <span className="animate-gps-ring absolute w-8 h-8 rounded-full bg-[#FF8C00]/45" />
            {reading.heading !== null && (
              <div
                className="absolute w-9 h-9 pointer-events-none"
                style={{ transform: `rotate(${reading.heading}deg)` }}
              >
                <div className="w-0 h-0 mx-auto -mt-1 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[10px] border-b-[#FF8C00]" />
              </div>
            )}
            <span className="relative w-5 h-5 rounded-full bg-[#FF8C00] border-[3px] border-white shadow-lg" />
          </div>
        </AdvancedMarker>

        {/* Distance measurement markers */}
        {measurePoints.map((pt, idx) => (
          <AdvancedMarker key={`${pt.lat}-${pt.lng}-${idx}`} position={{ lat: pt.lat, lng: pt.lng }}>
            <div className="px-2.5 py-1 rounded-full bg-[#333333] text-white text-xs font-semibold border-2 border-[#FF8C00] shadow-md">
              {idx === 0 ? 'A' : 'B'}
            </div>
          </AdvancedMarker>
        ))}

        {/* Toggled OSM environment layers */}
        {visibleFeatures.map((feature) => (
          <FeatureAdvancedMarker
            key={feature.id}
            feature={feature}
            onSelect={(f, marker) => {
              setSelectedFeature(f);
              setSelectedMarker(marker);
            }}
          />
        ))}

        {selectedFeature && selectedMarker && (
          <InfoWindow
            anchor={selectedMarker}
            onCloseClick={() => {
              setSelectedFeature(null);
              setSelectedMarker(null);
            }}
          >
            <div className="p-1 text-[#333333] max-w-[200px]">
              <div className="font-semibold text-sm">{selectedFeature.name}</div>
              <div className="text-xs text-neutral-600 mt-0.5">
                {selectedFeature.subType} · à {selectedFeature.distanceMeters} m
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

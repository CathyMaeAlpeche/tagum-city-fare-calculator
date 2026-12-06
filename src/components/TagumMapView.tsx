import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import React, {useEffect, useRef, useState} from 'react';
import {TAGUM_CENTER} from '../data/tagumLocations';
import {computeOsrmRoutes} from '../services/osrmService';
import {
  ComputedRouteOption,
  LatLngLiteral,
  SelectedPlace,
} from '../types/location';

interface TagumMapViewProps {
  pickup: SelectedPlace | null;
  destination: SelectedPlace | null;
  pickingMode: 'pickup' | 'destination' | null;
  onMapClickPick: (latLng: LatLngLiteral) => void;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  onSelectRouteIndex: (idx: number) => void;
  onRoutesComputed: (routes: ComputedRouteOption[]) => void;
  onRouteLoadingChange: (loading: boolean) => void;
  onRouteError: (error: string | null) => void;
  retryToken: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function serializeCoord(pt: LatLngLiteral | null): string {
  if (!pt) return '';
  return `${pt.lat.toFixed(6)},${pt.lng.toFixed(6)}`;
}

function createPinIcon(role: 'pickup' | 'destination'): L.DivIcon {
  const isPickup = role === 'pickup';
  const html = isPickup
    ? `<div style="width:36px;height:36px;border-radius:9999px;background:#FFFFFF;border:3px solid #D6457A;color:#B83265;font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(35,24,32,0.22);">A</div>`
    : `<div style="width:36px;height:36px;border-radius:9999px;background:#D6457A;border:3px solid #FFFFFF;color:#FFFFFF;font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(35,24,32,0.22);">B</div>`;

  return L.divIcon({
    html,
    className: 'tagum-custom-marker',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

export const TagumMapView: React.FC<TagumMapViewProps> = ({
  pickup,
  destination,
  pickingMode,
  onMapClickPick,
  routes,
  selectedRouteIndex,
  onSelectRouteIndex,
  onRoutesComputed,
  onRouteLoadingChange,
  onRouteError,
  retryToken,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routeLayersRef = useRef<L.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const [tileNotice, setTileNotice] = useState(false);
  const [routingActive, setRoutingActive] = useState(false);

  const pickingModeRef = useRef(pickingMode);
  const onMapClickPickRef = useRef(onMapClickPick);
  const onRoutesComputedRef = useRef(onRoutesComputed);
  const onRouteLoadingChangeRef = useRef(onRouteLoadingChange);
  const onRouteErrorRef = useRef(onRouteError);
  const onSelectRouteIndexRef = useRef(onSelectRouteIndex);

  useEffect(() => {
    pickingModeRef.current = pickingMode;
    onMapClickPickRef.current = onMapClickPick;
    onRoutesComputedRef.current = onRoutesComputed;
    onRouteLoadingChangeRef.current = onRouteLoadingChange;
    onRouteErrorRef.current = onRouteError;
    onSelectRouteIndexRef.current = onSelectRouteIndex;
  });

  // Initialize Leaflet map + OpenStreetMap tiles once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [TAGUM_CENTER.lat, TAGUM_CENTER.lng],
      zoom: 13,
      zoomControl: true,
    });

    const tileLayer = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }
    );

    let tileErrorCount = 0;
    tileLayer.on('tileerror', () => {
      tileErrorCount += 1;
      if (tileErrorCount >= 4) {
        setTileNotice(true);
      }
    });
    tileLayer.on('tileload', () => {
      setTileNotice(false);
    });

    tileLayer.addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (!pickingModeRef.current) return;
      onMapClickPickRef.current({
        lat: ev.latlng.lat,
        lng: ev.latlng.lng,
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      pickupMarkerRef.current = null;
      destMarkerRef.current = null;
      routeLayersRef.current = [];
    };
  }, []);

  // Update cursor styling when picking a point on the map
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    container.style.cursor = pickingMode ? 'crosshair' : '';
  }, [pickingMode]);

  // Sync pickup marker (A)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickupMarkerRef.current) {
      pickupMarkerRef.current.remove();
      pickupMarkerRef.current = null;
    }

    if (pickup) {
      const marker = L.marker([pickup.location.lat, pickup.location.lng], {
        icon: createPinIcon('pickup'),
        title: `Pickup: ${pickup.name}`,
      }).addTo(map);

      marker.bindPopup(
        `<div style="font-size:12px;color:#231820;max-width:220px;line-height:1.4;">
          <div style="font-weight:700;color:#B83265;margin-bottom:2px;">Pickup · ${escapeHtml(pickup.name)}</div>
          <div style="color:#6B5360;">${escapeHtml(pickup.address)}</div>
        </div>`
      );

      pickupMarkerRef.current = marker;
    }
  }, [pickup]);

  // Sync destination marker (B)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }

    if (destination) {
      const marker = L.marker(
        [destination.location.lat, destination.location.lng],
        {
          icon: createPinIcon('destination'),
          title: `Destination: ${destination.name}`,
        }
      ).addTo(map);

      marker.bindPopup(
        `<div style="font-size:12px;color:#231820;max-width:220px;line-height:1.4;">
          <div style="font-weight:700;color:#B83265;margin-bottom:2px;">Destination · ${escapeHtml(destination.name)}</div>
          <div style="color:#6B5360;">${escapeHtml(destination.address)}</div>
        </div>`
      );

      destMarkerRef.current = marker;
    }
  }, [destination]);

  const pickupLat = pickup?.location.lat ?? null;
  const pickupLng = pickup?.location.lng ?? null;
  const destLat = destination?.location.lat ?? null;
  const destLng = destination?.location.lng ?? null;

  const originKey = pickup ? serializeCoord(pickup.location) : '';
  const destKey = destination ? serializeCoord(destination.location) : '';

  // Fetch road routes from OSRM whenever pickup/destination coordinates change
  useEffect(() => {
    if (
      pickupLat == null ||
      pickupLng == null ||
      destLat == null ||
      destLng == null
    ) {
      routeLayersRef.current.forEach((layer) => layer.remove());
      routeLayersRef.current = [];
      lastFetchedKeyRef.current = null;
      setRoutingActive(false);
      onRoutesComputedRef.current([]);
      onRouteErrorRef.current(null);
      onRouteLoadingChangeRef.current(false);
      return;
    }

    const requestKey = `${originKey}->${destKey}::retry=${retryToken}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    const controller = new AbortController();
    let cancelled = false;

    onRouteErrorRef.current(null);
    onRouteLoadingChangeRef.current(true);
    setRoutingActive(true);

    computeOsrmRoutes(
      {lat: pickupLat, lng: pickupLng},
      {lat: destLat, lng: destLng},
      controller.signal
    )
      .then((computed) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        setRoutingActive(false);
        onRouteLoadingChangeRef.current(false);
        onRoutesComputedRef.current(computed);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        lastFetchedKeyRef.current = null;
        setRoutingActive(false);
        onRouteLoadingChangeRef.current(false);
        onRoutesComputedRef.current([]);

        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to calculate the road route from OSRM right now. Please check your connection and try again.';
        onRouteErrorRef.current(message);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    originKey,
    destKey,
    pickupLat,
    pickupLng,
    destLat,
    destLng,
    retryToken,
  ]);

  // Draw route polylines and fit map viewport whenever computed routes or selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    routeLayersRef.current.forEach((layer) => layer.remove());
    routeLayersRef.current = [];

    if (routes.length === 0) {
      if (pickup && destination) {
        const bounds = L.latLngBounds([
          [pickup.location.lat, pickup.location.lng],
          [destination.location.lat, destination.location.lng],
        ]);
        map.fitBounds(bounds, {padding: [56, 56], maxZoom: 16});
      }
      return;
    }

    const created: L.Polyline[] = [];

    // Draw alternative routes underneath
    routes.forEach((option, idx) => {
      if (idx === selectedRouteIndex || option.path.length === 0) return;
      const altPoly = L.polyline(option.path, {
        color: '#B58999',
        weight: 5,
        opacity: 0.65,
      }).addTo(map);

      altPoly.on('click', () => {
        onSelectRouteIndexRef.current(idx);
      });
      created.push(altPoly);
    });

    // Draw selected route on top
    const selected = routes[selectedRouteIndex] ?? routes[0];
    if (selected && selected.path.length > 0) {
      const primaryPoly = L.polyline(selected.path, {
        color: '#D6457A',
        weight: 6,
        opacity: 0.95,
      }).addTo(map);
      primaryPoly.bringToFront();
      created.push(primaryPoly);

      map.fitBounds(primaryPoly.getBounds(), {
        padding: [48, 48],
        maxZoom: 16,
      });
    }

    routeLayersRef.current = created;

    return () => {
      created.forEach((layer) => layer.remove());
    };
  }, [routes, selectedRouteIndex, pickup, destination]);

  // Pan cleanly when only one pin is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || routes.length > 0) return;

    if (pickup && !destination) {
      map.setView(
        [pickup.location.lat, pickup.location.lng],
        Math.max(map.getZoom(), 15),
        {animate: true}
      );
    } else if (!pickup && destination) {
      map.setView(
        [destination.location.lat, destination.location.lng],
        Math.max(map.getZoom(), 15),
        {animate: true}
      );
    }
  }, [pickup, destination, routes.length]);

  return (
    <div className="relative isolate z-0 w-full h-[380px] sm:h-[460px] lg:h-[640px] rounded-2xl overflow-hidden border border-[#EED9E2] bg-[#FFF5F8]">
      {pickingMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-[#231820] text-white text-xs font-medium px-4 py-2 rounded-full shadow-lg whitespace-nowrap pointer-events-none">
          Click anywhere on the Tagum City map to set{' '}
          {pickingMode === 'pickup' ? 'Pickup (A)' : 'Destination (B)'}
        </div>
      )}

      {routingActive && !pickingMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 border border-[#EED9E2] text-[#231820] text-xs font-medium px-3.5 py-1.5 rounded-full shadow-md whitespace-nowrap pointer-events-none">
          Calculating road route via OSRM...
        </div>
      )}

      {tileNotice && (
        <div className="absolute bottom-9 left-3 z-[1000] bg-white/95 border border-[#FECACA] text-[#991B1B] text-[11px] font-medium px-3 py-1.5 rounded-lg shadow-sm">
          Some OpenStreetMap tiles failed to load. Check your internet
          connection.
        </div>
      )}

      <div
        ref={mapContainerRef}
        className="w-full h-full"
        aria-label="Interactive Tagum City OpenStreetMap"
      />
    </div>
  );
};

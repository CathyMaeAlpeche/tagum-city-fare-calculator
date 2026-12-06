import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {TAGUM_CENTER} from '../data/tagumLocations';
import {ComputedRouteOption, SelectedPlace} from '../types/location';
import {checkAndDispatchQuotaError} from '../utils/mapsQuota';

interface TagumMapViewProps {
  pickup: SelectedPlace | null;
  destination: SelectedPlace | null;
  pickingMode: 'pickup' | 'destination' | null;
  onMapClickPick: (latLng: google.maps.LatLngLiteral) => void;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  onSelectRouteIndex: (idx: number) => void;
  onRoutesComputed: (routes: ComputedRouteOption[]) => void;
  onRouteLoadingChange: (loading: boolean) => void;
  onRouteError: (error: string | null) => void;
  retryToken: number;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function serializeCoord(pt: google.maps.LatLngLiteral | null): string {
  if (!pt) return '';
  return `${pt.lat.toFixed(6)},${pt.lng.toFixed(6)}`;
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
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const [pickupMarkerRef, pickupMarker] = useAdvancedMarkerRef();
  const [destMarkerRef, destMarker] = useAdvancedMarkerRef();
  const [activeInfo, setActiveInfo] = useState<'pickup' | 'destination' | null>(
    null
  );

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  // Store latest callback props in refs to avoid unstable useEffect dependencies
  const onRoutesComputedRef = useRef(onRoutesComputed);
  const onRouteLoadingChangeRef = useRef(onRouteLoadingChange);
  const onRouteErrorRef = useRef(onRouteError);
  const onSelectRouteIndexRef = useRef(onSelectRouteIndex);

  useEffect(() => {
    onRoutesComputedRef.current = onRoutesComputed;
    onRouteLoadingChangeRef.current = onRouteLoadingChange;
    onRouteErrorRef.current = onRouteError;
    onSelectRouteIndexRef.current = onSelectRouteIndex;
  });

  const pickupLat = pickup?.location.lat ?? null;
  const pickupLng = pickup?.location.lng ?? null;
  const destLat = destination?.location.lat ?? null;
  const destLng = destination?.location.lng ?? null;

  const originKey = pickup ? serializeCoord(pickup.location) : '';
  const destKey = destination ? serializeCoord(destination.location) : '';

  // Compute routes whenever origin/destination primitives change
  useEffect(() => {
    if (
      pickupLat == null ||
      pickupLng == null ||
      destLat == null ||
      destLng == null
    ) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRoutesComputedRef.current([]);
      onRouteErrorRef.current(null);
      onRouteLoadingChangeRef.current(false);
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}::retry=${retryToken}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: {lat: pickupLat, lng: pickupLng},
        destination: {lat: destLat, lng: destLng},
        travelMode: 'DRIVING',
        computeAlternativeRoutes: true,
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'viewport',
          'routeLabels',
          'legs',
        ],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    onRouteErrorRef.current(null);
    onRouteLoadingChangeRef.current(true);

    activePromise
      .then((response) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingChangeRef.current(false);

        const rawRoutes = response.routes ?? [];
        if (rawRoutes.length === 0) {
          onRoutesComputedRef.current([]);
          onRouteErrorRef.current(
            'Google Maps could not find a road route between these two points. Try adjusting the pins closer to a road.'
          );
          return;
        }

        const formatted: ComputedRouteOption[] = rawRoutes.map((r, i) => {
          const isDefault =
            r.routeLabels?.includes(routesLib.RouteLabel.DEFAULT_ROUTE) ??
            i === 0;
          return {
            index: i,
            isDefault,
            label: isDefault
              ? 'Recommended Road Route'
              : `Alternative Route ${i}`,
            distanceMeters: r.distanceMeters ?? 0,
            durationMillis: r.durationMillis ?? 0,
            route: r,
          };
        });

        // Sort so default route appears first
        formatted.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
        const reindexed = formatted.map((item, idx) => ({
          ...item,
          index: idx,
          label: item.isDefault
            ? 'Recommended Road Route'
            : `Alternative Route ${idx}`,
        }));

        onRoutesComputedRef.current(reindexed);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingChangeRef.current(false);
        onRoutesComputedRef.current([]);
        checkAndDispatchQuotaError(err);
        onRouteErrorRef.current(
          'Unable to calculate the road route from Google Maps. Please verify your network or API key and try again.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    map,
    originKey,
    destKey,
    pickupLat,
    pickupLng,
    destLat,
    destLng,
    retryToken,
  ]);

  // Draw polylines and fit map viewport whenever computed routes or selected route changes
  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || routes.length === 0) return;

    const created: google.maps.Polyline[] = [];

    // Draw unselected alternative routes first so primary sits cleanly on top
    routes.forEach((option, idx) => {
      if (idx === selectedRouteIndex) return;
      const altPolylines = option.route.createPolylines({
        polylineOptions: {
          strokeColor: '#B58999',
          strokeOpacity: 0.6,
          strokeWeight: 5,
          clickable: true,
          zIndex: 10,
        },
      });
      altPolylines.forEach((poly) => {
        poly.addListener('click', () => {
          onSelectRouteIndexRef.current(idx);
        });
        poly.setMap(map);
        created.push(poly);
      });
    });

    const selected = routes[selectedRouteIndex] ?? routes[0];
    if (selected) {
      const primaryPolylines = selected.route.createPolylines({
        polylineOptions: {
          strokeColor: '#D6457A',
          strokeOpacity: 0.96,
          strokeWeight: 7,
          zIndex: 20,
        },
      });
      primaryPolylines.forEach((poly) => {
        poly.setMap(map);
        created.push(poly);
      });

      if (selected.route.viewport) {
        map.fitBounds(selected.route.viewport, {
          top: 56,
          right: 40,
          bottom: 56,
          left: 40,
        });
      }
    }

    polylinesRef.current = created;

    return () => {
      created.forEach((p) => p.setMap(null));
    };
  }, [map, routes, selectedRouteIndex]);

  // Pan to single pin when only one endpoint is selected
  useEffect(() => {
    if (!map || routes.length > 0) return;
    if (pickup && !destination) {
      map.panTo(pickup.location);
      if ((map.getZoom() ?? 13) < 15) map.setZoom(15);
    } else if (!pickup && destination) {
      map.panTo(destination.location);
      if ((map.getZoom() ?? 13) < 15) map.setZoom(15);
    }
  }, [map, pickup, destination, routes.length]);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      if (!pickingMode || !ev.detail.latLng) return;
      onMapClickPick({
        lat: ev.detail.latLng.lat,
        lng: ev.detail.latLng.lng,
      });
    },
    [pickingMode, onMapClickPick]
  );

  return (
    <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[640px] rounded-2xl overflow-hidden border border-[#EED9E2] bg-[#FFF5F8]">
      {pickingMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-[#231820] text-white text-xs font-medium px-4 py-2 rounded-full shadow-lg whitespace-nowrap">
          Click anywhere on the Tagum City map to set{' '}
          {pickingMode === 'pickup' ? 'Pickup (A)' : 'Destination (B)'}
        </div>
      )}

      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={TAGUM_CENTER}
        defaultZoom={13}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{width: '100%', height: '100%'}}
      >
        {pickup && (
          <AdvancedMarker
            ref={pickupMarkerRef}
            position={pickup.location}
            title={`Pickup: ${pickup.name}`}
            onClick={() => setActiveInfo('pickup')}
          >
            <div className="flex flex-col items-center">
              <div className="w-9 h-9 rounded-full bg-white border-[3px] border-[#D6457A] text-[#B83265] font-display font-bold text-sm flex items-center justify-center shadow-md">
                A
              </div>
            </div>
          </AdvancedMarker>
        )}

        {destination && (
          <AdvancedMarker
            ref={destMarkerRef}
            position={destination.location}
            title={`Destination: ${destination.name}`}
            onClick={() => setActiveInfo('destination')}
          >
            <div className="flex flex-col items-center">
              <div className="w-9 h-9 rounded-full bg-[#D6457A] border-[3px] border-white text-white font-display font-bold text-sm flex items-center justify-center shadow-md">
                B
              </div>
            </div>
          </AdvancedMarker>
        )}

        {activeInfo === 'pickup' && pickup && pickupMarker && (
          <InfoWindow
            anchor={pickupMarker}
            maxWidth={240}
            onCloseClick={() => setActiveInfo(null)}
          >
            <div className="text-xs text-[#231820] p-0.5">
              <p className="font-semibold text-[#B83265] mb-0.5">
                Pickup · {pickup.name}
              </p>
              <p className="text-[#6B5360]">{pickup.address}</p>
            </div>
          </InfoWindow>
        )}

        {activeInfo === 'destination' && destination && destMarker && (
          <InfoWindow
            anchor={destMarker}
            maxWidth={240}
            onCloseClick={() => setActiveInfo(null)}
          >
            <div className="text-xs text-[#231820] p-0.5">
              <p className="font-semibold text-[#B83265] mb-0.5">
                Destination · {destination.name}
              </p>
              <p className="text-[#6B5360]">{destination.address}</p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

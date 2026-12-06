import {ComputedRouteOption, LatLngLiteral} from '../types/location';

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';

// Urban motorcycle/tricycle travel time calibration factor over OSRM car free-flow speed
const URBAN_TWO_WHEELER_TIME_FACTOR = 1.45;

interface OsrmRouteRaw {
  distance: number;
  duration: number;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][]; // [lng, lat]
  };
}

interface OsrmResponseRaw {
  code: string;
  message?: string;
  routes?: OsrmRouteRaw[];
}

export async function computeOsrmRoutes(
  origin: LatLngLiteral,
  destination: LatLngLiteral,
  signal?: AbortSignal
): Promise<ComputedRouteOption[]> {
  const coords = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    alternatives: 'true',
  });

  const response = await fetch(`${OSRM_BASE}/${coords}?${params}`, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(
      `Road routing service returned HTTP ${response.status}. Please try again.`
    );
  }

  const data = (await response.json()) as OsrmResponseRaw;

  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new Error(
      data.message ||
        'OSRM could not find a road route between these points. Try adjusting the pins closer to a road.'
    );
  }

  return data.routes.map((route, idx) => {
    // Convert GeoJSON [lng, lat] pairs to Leaflet [lat, lng] pairs
    const path: [number, number][] = route.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng]
    );

    return {
      index: idx,
      isDefault: idx === 0,
      label: idx === 0 ? 'Recommended Road Route' : `Alternative Route ${idx}`,
      distanceMeters: route.distance,
      durationMillis: Math.max(
        60000,
        Math.round(route.duration * URBAN_TWO_WHEELER_TIME_FACTOR * 1000)
      ),
      path,
    };
  });
}

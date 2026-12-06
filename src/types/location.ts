export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface SelectedPlace {
  name: string;
  address: string;
  location: LatLngLiteral;
  osmId?: string;
  source: 'directory' | 'nominatim' | 'gps' | 'map-pin';
}

export interface ComputedRouteOption {
  index: number;
  isDefault: boolean;
  label: string;
  distanceMeters: number;
  durationMillis: number;
  /** Array of [lat, lng] coordinates for Leaflet L.polyline */
  path: [number, number][];
}

export interface SelectedPlace {
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  placeId?: string;
  source: 'directory' | 'google' | 'gps' | 'map-pin';
}

export interface ComputedRouteOption {
  index: number;
  isDefault: boolean;
  label: string;
  distanceMeters: number;
  durationMillis: number;
  route: google.maps.routes.Route;
}

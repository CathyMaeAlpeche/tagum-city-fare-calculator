import {TagumDirectoryEntry} from '../data/tagumLocations';
import {LatLngLiteral, SelectedPlace} from '../types/location';

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
// Tagum City bounding viewbox: left(lon), top(lat), right(lon), bottom(lat)
const TAGUM_VIEWBOX = '125.70,7.55,125.93,7.35';
const MIN_REQUEST_INTERVAL_MS = 1100;

export interface NominatimSearchResult {
  placeId: string;
  name: string;
  displayName: string;
  location: LatLngLiteral;
  typeLabel: string;
}

interface RawNominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  type?: string;
  category?: string;
  address?: {
    road?: string;
    suburb?: string;
    neighbourhood?: string;
    quarter?: string;
    village?: string;
    city?: string;
    town?: string;
    state?: string;
  };
}

let queueTail: Promise<void> = Promise.resolve();
let lastRequestTimestamp = 0;

const searchCache: Record<string, NominatimSearchResult[]> = {};
const reverseCache: Record<string, {name: string; address: string}> = {};

/**
 * Enforces Nominatim's 1-request-per-second usage policy across all
 * user-submitted searches and reverse geocoding lookups.
 */
function enqueueNominatimTask<T>(task: () => Promise<T>): Promise<T> {
  const run = queueTail.then(async () => {
    const now = Date.now();
    const elapsed = now - lastRequestTimestamp;
    if (elapsed < MIN_REQUEST_INTERVAL_MS) {
      await new Promise((resolve) =>
        window.setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed)
      );
    }
    lastRequestTimestamp = Date.now();
    return task();
  });

  // Keep queue alive even if a single request fails
  queueTail = run.then(
    () => undefined,
    () => undefined
  );

  return run;
}

function formatReadableName(item: RawNominatimItem): string {
  if (item.name && item.name.trim()) return item.name.trim();
  const firstSegment = item.display_name.split(',')[0]?.trim();
  return firstSegment || 'Tagum City Location';
}

export async function searchNominatimPlaces(
  query: string,
  limit = 5
): Promise<NominatimSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const biasedQuery = trimmed.toLowerCase().includes('tagum')
    ? trimmed
    : `${trimmed}, Tagum City, Davao del Norte, Philippines`;

  const cacheKey = `${biasedQuery.toLowerCase()}::${limit}`;
  if (searchCache[cacheKey]) {
    return searchCache[cacheKey];
  }

  return enqueueNominatimTask(async () => {
    if (searchCache[cacheKey]) {
      return searchCache[cacheKey];
    }

    const params = new URLSearchParams({
      q: biasedQuery,
      format: 'jsonv2',
      addressdetails: '1',
      countrycodes: 'ph',
      viewbox: TAGUM_VIEWBOX,
      bounded: '0',
      limit: String(limit),
    });

    const response = await fetch(`${NOMINATIM_BASE}/search?${params}`, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (response.status === 429) {
      throw new Error(
        'OpenStreetMap search rate limit reached. Please wait a moment and try again.'
      );
    }
    if (!response.ok) {
      throw new Error(
        `Location search failed (HTTP ${response.status}). Please try again.`
      );
    }

    const data = (await response.json()) as RawNominatimItem[];
    const mapped: NominatimSearchResult[] = data
      .filter((item) => item.lat && item.lon)
      .map((item) => ({
        placeId: String(item.place_id),
        name: formatReadableName(item),
        displayName: item.display_name,
        location: {
          lat: parseFloat(item.lat),
          lng: parseFloat(item.lon),
        },
        typeLabel: item.type ? item.type.replace(/_/g, ' ') : 'place',
      }));

    searchCache[cacheKey] = mapped;
    return mapped;
  });
}

export async function resolveDirectoryEntryViaNominatim(
  entry: TagumDirectoryEntry,
  resolvedCache: Record<string, SelectedPlace>
): Promise<SelectedPlace> {
  if (resolvedCache[entry.id]) {
    return resolvedCache[entry.id];
  }

  // Primary query using full curated searchQuery
  let results = await searchNominatimPlaces(entry.searchQuery, 2);

  // Fallback query using shortLabel + barangay if exact name wasn't indexed verbatim
  if (results.length === 0) {
    const fallbackQuery = `${entry.shortLabel}, ${entry.barangay}, Tagum City, Davao del Norte, Philippines`;
    results = await searchNominatimPlaces(fallbackQuery, 2);
  }

  // Secondary fallback to barangay center if specific establishment isn't mapped in OSM
  if (results.length === 0 && entry.category !== 'Barangays') {
    const barangayQuery = `${entry.barangay}, Tagum City, Davao del Norte, Philippines`;
    results = await searchNominatimPlaces(barangayQuery, 1);
  }

  if (results.length === 0) {
    throw new Error(
      `Could not find "${entry.shortLabel}" in OpenStreetMap yet. Try searching a nearby landmark or pinning it directly on the map.`
    );
  }

  const best = results[0];
  const resolved: SelectedPlace = {
    name: entry.name,
    address: best.displayName || `${entry.barangay}, Tagum City`,
    location: best.location,
    osmId: best.placeId,
    source: 'directory',
  };

  resolvedCache[entry.id] = resolved;
  return resolved;
}

export async function reverseGeocodeViaNominatim(
  coords: LatLngLiteral
): Promise<{name: string; address: string; osmId?: string}> {
  const key = `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;
  if (reverseCache[key]) {
    return reverseCache[key];
  }

  return enqueueNominatimTask(async () => {
    if (reverseCache[key]) {
      return reverseCache[key];
    }

    const params = new URLSearchParams({
      lat: String(coords.lat),
      lon: String(coords.lng),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '18',
    });

    const response = await fetch(`${NOMINATIM_BASE}/reverse?${params}`, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Reverse geocoding failed (HTTP ${response.status}).`);
    }

    const data = (await response.json()) as RawNominatimItem & {error?: string};
    if (data.error || !data.display_name) {
      throw new Error('No street address found for this pin.');
    }

    const shortName =
      data.name?.trim() ||
      data.address?.road ||
      data.address?.suburb ||
      data.address?.village ||
      data.display_name.split(',')[0]?.trim() ||
      'Selected Location';

    const resolved = {
      name: shortName,
      address: data.display_name,
      osmId: data.place_id ? String(data.place_id) : undefined,
    };

    reverseCache[key] = resolved;
    return resolved;
  });
}

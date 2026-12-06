import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Crosshair,
  Loader2,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react';
import {TAGUM_LOCATIONS, TagumDirectoryEntry} from '../data/tagumLocations';
import {
  NominatimSearchResult,
  resolveDirectoryEntryViaNominatim,
  searchNominatimPlaces,
} from '../services/nominatimService';
import {SelectedPlace} from '../types/location';

interface LocationAutocompleteInputProps {
  id: string;
  label: string;
  placeholder: string;
  accentRole: 'pickup' | 'destination';
  value: SelectedPlace | null;
  queryText: string;
  onQueryChange: (text: string) => void;
  onSelectPlace: (place: SelectedPlace) => void;
  onClear: () => void;
  onUseCurrentLocation?: () => void;
  gpsLoading?: boolean;
  onTogglePickOnMap: () => void;
  isPickingOnMap: boolean;
  resolvedCacheRef: React.MutableRefObject<Record<string, SelectedPlace>>;
}

const POPULAR_IDS = [
  'gov-davnor-capitol',
  'sch-tcnhs',
  'gov-new-city-hall',
  'hosp-drmc',
  'mall-gmall',
  'mall-robinsons',
  'mkt-overland-terminal',
  'mkt-new-public-market',
];

export const LocationAutocompleteInput: React.FC<
  LocationAutocompleteInputProps
> = ({
  id,
  label,
  placeholder,
  accentRole,
  value,
  queryText,
  onQueryChange,
  onSelectPlace,
  onClear,
  onUseCurrentLocation,
  gpsLoading = false,
  onTogglePickOnMap,
  isPickingOnMap,
  resolvedCacheRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const [osmLoading, setOsmLoading] = useState(false);
  const [osmError, setOsmError] = useState<string | null>(null);
  const [osmResults, setOsmResults] = useState<NominatimSearchResult[]>([]);
  const [lastSearchedQuery, setLastSearchedQuery] = useState<string | null>(
    null
  );

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const directoryMatches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) {
      return TAGUM_LOCATIONS.filter((entry) =>
        POPULAR_IDS.includes(entry.id)
      );
    }

    const scored: Array<{entry: TagumDirectoryEntry; score: number}> = [];
    for (const entry of TAGUM_LOCATIONS) {
      const nameL = entry.name.toLowerCase();
      const shortL = entry.shortLabel.toLowerCase();
      const brgyL = entry.barangay.toLowerCase();
      const aliasExact = entry.aliases.some((a) => a === q);
      const aliasStart = entry.aliases.some((a) => a.startsWith(q));
      const aliasIncludes = entry.aliases.some((a) => a.includes(q));

      let score = 0;
      if (aliasExact || shortL === q || nameL === q) score = 100;
      else if (shortL.startsWith(q) || aliasStart) score = 80;
      else if (nameL.startsWith(q)) score = 70;
      else if (aliasIncludes) score = 60;
      else if (nameL.includes(q)) score = 50;
      else if (brgyL.includes(q)) score = 35;

      if (score > 0) {
        scored.push({entry, score});
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 6).map((s) => s.entry);
  }, [queryText]);

  const handleSelectDirectoryEntry = useCallback(
    async (entry: TagumDirectoryEntry) => {
      setResolveError(null);
      const cached = resolvedCacheRef.current[entry.id];
      if (cached) {
        onSelectPlace(cached);
        setIsOpen(false);
        return;
      }

      setResolvingId(entry.id);
      try {
        const resolved = await resolveDirectoryEntryViaNominatim(
          entry,
          resolvedCacheRef.current
        );
        onSelectPlace(resolved);
        setIsOpen(false);
      } catch (err: unknown) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to reach OpenStreetMap Nominatim right now. Please try again.';
        setResolveError(message);
      } finally {
        setResolvingId(null);
      }
    },
    [onSelectPlace, resolvedCacheRef]
  );

  // User-submitted Nominatim search only (no keystroke autocomplete)
  const handleSubmitOsmSearch = useCallback(async () => {
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      setOsmError('Enter at least 2 characters to search OpenStreetMap.');
      setIsOpen(true);
      return;
    }

    setIsOpen(true);
    setResolveError(null);
    setOsmError(null);
    setOsmLoading(true);
    setLastSearchedQuery(trimmed);

    try {
      const results = await searchNominatimPlaces(trimmed, 5);
      setOsmResults(results);
    } catch (err: unknown) {
      setOsmResults([]);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach OpenStreetMap Nominatim search.';
      setOsmError(message);
    } finally {
      setOsmLoading(false);
    }
  }, [queryText]);

  const handleSelectOsmResult = useCallback(
    (result: NominatimSearchResult) => {
      setResolveError(null);
      const resolved: SelectedPlace = {
        name: result.name,
        address: result.displayName,
        location: result.location,
        osmId: result.placeId,
        source: 'nominatim',
      };
      onSelectPlace(resolved);
      setIsOpen(false);
    },
    [onSelectPlace]
  );

  const isPickup = accentRole === 'pickup';
  const trimmedQuery = queryText.trim();

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-[#5E4752] tracking-wide"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          {onUseCurrentLocation && (
            <button
              type="button"
              onClick={onUseCurrentLocation}
              disabled={gpsLoading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B83265] hover:text-[#8E214B] transition-colors py-1 px-2 rounded-lg hover:bg-[#FDECF2] whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Navigation className="w-3.5 h-3.5" />
              )}
              <span>{gpsLoading ? 'Locating...' : 'Use GPS'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePickOnMap}
            className={`inline-flex items-center gap-1 text-xs font-medium py-1 px-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPickingOnMap
                ? 'bg-[#D6457A] text-white'
                : 'text-[#6D5360] hover:text-[#B83265] hover:bg-[#FDECF2]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{isPickingOnMap ? 'Click Map...' : 'Pin on Map'}</span>
          </button>
        </div>
      </div>

      <div
        className={`relative flex items-center bg-white border rounded-xl transition-colors ${
          isOpen
            ? 'border-[#D6457A] ring-2 ring-[#F8D4E2]'
            : 'border-[#EED9E2] hover:border-[#DFB8C8]'
        }`}
      >
        <div className="pl-3.5 pr-2.5 flex items-center justify-center shrink-0">
          <span
            aria-hidden="true"
            className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
              isPickup
                ? 'bg-[#FDECF2] text-[#B83265] border border-[#F3BDCE]'
                : 'bg-[#D6457A] text-white'
            }`}
          >
            {isPickup ? 'A' : 'B'}
          </span>
        </div>

        <input
          id={id}
          type="text"
          value={queryText}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setIsOpen(true);
            setResolveError(null);
            setOsmError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSubmitOsmSearch();
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full min-h-[46px] py-2.5 pr-1 text-sm text-[#231820] placeholder:text-[#9A808D] bg-transparent focus:outline-none"
        />

        {resolvingId && (
          <Loader2 className="w-4 h-4 text-[#D6457A] animate-spin mr-1.5 shrink-0" />
        )}

        {trimmedQuery.length >= 2 && (
          <button
            type="button"
            onClick={() => void handleSubmitOsmSearch()}
            disabled={osmLoading}
            title="Search OpenStreetMap (Nominatim)"
            className="mr-1 px-2.5 min-h-[34px] rounded-lg bg-[#FDECF2] hover:bg-[#FADAE6] text-[#9E2452] text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {osmLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Search</span>
          </button>
        )}

        {(queryText || value) && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setResolveError(null);
              setOsmError(null);
              setOsmResults([]);
              setLastSearchedQuery(null);
            }}
            aria-label={`Clear ${label}`}
            className="min-w-[38px] min-h-[40px] flex items-center justify-center text-[#8B717E] hover:text-[#231820] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {value && !isOpen && (
        <p className="mt-1 text-xs text-[#735A66] truncate pl-1">
          {value.address}
        </p>
      )}

      {resolveError && (
        <p
          role="alert"
          className="mt-1.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-1.5"
        >
          {resolveError}
        </p>
      )}

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-white border border-[#ECD3DD] rounded-2xl shadow-xl shadow-[#D6457A]/10 max-h-80 overflow-y-auto">
          {directoryMatches.length > 0 && (
            <div className="py-1.5">
              <div className="px-3.5 py-1.5 text-[11px] font-semibold text-[#8A6D7B] tracking-wide flex items-center justify-between">
                <span>
                  {trimmedQuery
                    ? 'Tagum City Directory Matches'
                    : 'Popular Tagum City Locations'}
                </span>
                <span>{TAGUM_LOCATIONS.length} places</span>
              </div>
              {directoryMatches.map((entry) => {
                const isBusy = resolvingId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={Boolean(resolvingId)}
                    onClick={() => void handleSelectDirectoryEntry(entry)}
                    className="w-full text-left px-3.5 py-2.5 min-h-[44px] hover:bg-[#FFF5F8] transition-colors flex items-start gap-2.5 border-t border-[#FAF0F4] first:border-t-0 cursor-pointer disabled:opacity-60"
                  >
                    <MapPin className="w-4 h-4 text-[#D6457A] mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#231820] truncate">
                        {entry.name}
                      </div>
                      <div className="text-xs text-[#7D6370] truncate">
                        {entry.category} · Brgy. {entry.barangay}
                      </div>
                    </div>
                    {isBusy && (
                      <Loader2 className="w-4 h-4 text-[#D6457A] animate-spin shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {trimmedQuery.length >= 2 && (
            <div className="border-t border-[#F3E2E9] py-2">
              <div className="px-3.5 py-1 text-[11px] font-semibold text-[#8A6D7B] tracking-wide flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1">
                  <Search className="w-3 h-3" />
                  OpenStreetMap Search (Press Enter or Search)
                </span>
                {osmLoading && (
                  <Loader2 className="w-3.5 h-3.5 text-[#D6457A] animate-spin shrink-0" />
                )}
              </div>

              {lastSearchedQuery !== trimmedQuery && !osmLoading && (
                <div className="px-3.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSubmitOsmSearch()}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#FFF5F8] hover:bg-[#FDECF2] border border-[#F1D5E1] text-xs font-semibold text-[#9E2452] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      Search OpenStreetMap for &ldquo;{trimmedQuery}&rdquo;
                    </span>
                  </button>
                </div>
              )}

              {osmError && (
                <div className="px-3.5 py-2 text-xs text-[#991B1B] flex items-center justify-between gap-2">
                  <span>{osmError}</span>
                  <button
                    type="button"
                    onClick={() => void handleSubmitOsmSearch()}
                    className="font-semibold underline text-[#B83265] shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!osmLoading &&
                !osmError &&
                lastSearchedQuery === trimmedQuery &&
                osmResults.length === 0 && (
                  <p className="px-3.5 py-2 text-xs text-[#8A6D7B]">
                    No OpenStreetMap locations found for &ldquo;{trimmedQuery}
                    &rdquo;. Try another landmark name or pin it directly on the
                    map.
                  </p>
                )}

              {osmResults.map((result) => (
                <button
                  key={result.placeId}
                  type="button"
                  disabled={Boolean(resolvingId)}
                  onClick={() => handleSelectOsmResult(result)}
                  className="w-full text-left px-3.5 py-2.5 min-h-[44px] hover:bg-[#FFF5F8] transition-colors flex items-start gap-2.5 border-t border-[#FAF0F4] cursor-pointer disabled:opacity-60"
                >
                  <Search className="w-4 h-4 text-[#9A687B] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#231820] truncate">
                      {result.name}
                    </div>
                    <div className="text-xs text-[#7D6370] truncate">
                      {result.displayName}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, {useMemo, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {Loader2, MapPin, Search} from 'lucide-react';
import {
  LOCATION_CATEGORIES,
  LocationCategory,
  TAGUM_CENTER,
  TAGUM_LOCATIONS,
  TAGUM_SEARCH_RADIUS_METERS,
  TagumDirectoryEntry,
} from '../data/tagumLocations';
import {SelectedPlace} from '../types/location';
import {checkAndDispatchQuotaError} from '../utils/mapsQuota';

interface TagumDirectorySectionProps {
  onAssignPlace: (role: 'pickup' | 'destination', place: SelectedPlace) => void;
  resolvedCacheRef: React.MutableRefObject<Record<string, SelectedPlace>>;
}

export const TagumDirectorySection: React.FC<TagumDirectorySectionProps> = ({
  onAssignPlace,
  resolvedCacheRef,
}) => {
  const placesLib = useMapsLibrary('places');
  const [selectedCategory, setSelectedCategory] = useState<
    LocationCategory | 'All'
  >('All');
  const [filterText, setFilterText] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const filteredLocations = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return TAGUM_LOCATIONS.filter((entry) => {
      const catMatch =
        selectedCategory === 'All' || entry.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.shortLabel.toLowerCase().includes(q) ||
        entry.barangay.toLowerCase().includes(q) ||
        entry.aliases.some((a) => a.includes(q))
      );
    });
  }, [selectedCategory, filterText]);

  const handleAssign = async (
    entry: TagumDirectoryEntry,
    role: 'pickup' | 'destination'
  ) => {
    setDirectoryError(null);
    const cached = resolvedCacheRef.current[entry.id];
    if (cached) {
      onAssignPlace(role, cached);
      return;
    }

    if (!placesLib) {
      setDirectoryError(
        'Google Maps Places service is still loading. Please wait a moment.'
      );
      return;
    }

    const actionKey = `${entry.id}:${role}`;
    setBusyAction(actionKey);
    try {
      const {places} = await placesLib.Place.searchByText({
        textQuery: entry.searchQuery,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias: {
          center: TAGUM_CENTER,
          radius: TAGUM_SEARCH_RADIUS_METERS,
        },
        region: 'ph',
        language: 'en',
        maxResultCount: 1,
      });

      const matched = places?.[0];
      if (!matched || !matched.location) {
        setDirectoryError(
          `Could not locate ${entry.shortLabel} on Google Maps.`
        );
        return;
      }

      const resolved: SelectedPlace = {
        name: entry.name,
        address: matched.formattedAddress || `${entry.barangay}, Tagum City`,
        location: {
          lat: matched.location.lat(),
          lng: matched.location.lng(),
        },
        placeId: matched.id,
        source: 'directory',
      };

      resolvedCacheRef.current[entry.id] = resolved;
      onAssignPlace(role, resolved);
    } catch (err: unknown) {
      checkAndDispatchQuotaError(err);
      setDirectoryError(
        'Unable to resolve location coordinates from Google Maps.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      id="directory"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#F4E4EB]"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#231820] tracking-tight">
            Tagum City Locations Directory
          </h2>
          <p className="mt-1.5 text-sm sm:text-base text-[#6D5360]">
            {TAGUM_LOCATIONS.length} recognizable barangays, schools,
            hospitals, government offices, malls, and landmarks across Tagum
            City. You can also search any custom place in the calculator above.
          </p>
        </div>

        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="w-4 h-4 text-[#8A6D7B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter Tagum places or barangay..."
            aria-label="Filter Tagum City directory"
            className="w-full min-h-[44px] pl-10 pr-4 bg-white border border-[#EED9E2] rounded-xl text-sm text-[#231820] placeholder:text-[#9A808D] focus:outline-none focus:border-[#D6457A] focus:ring-2 focus:ring-[#F8D4E2]"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-6">
        <button
          type="button"
          onClick={() => setSelectedCategory('All')}
          className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'All'
              ? 'bg-[#D6457A] text-white'
              : 'bg-white border border-[#EED9E2] text-[#5E4752] hover:bg-[#FFF5F8]'
          }`}
        >
          All ({TAGUM_LOCATIONS.length})
        </button>
        {LOCATION_CATEGORIES.map((category) => {
          const count = TAGUM_LOCATIONS.filter(
            (l) => l.category === category
          ).length;
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#D6457A] text-white'
                  : 'bg-white border border-[#EED9E2] text-[#5E4752] hover:bg-[#FFF5F8]'
              }`}
            >
              {category} ({count})
            </button>
          );
        })}
      </div>

      {directoryError && (
        <div
          role="alert"
          className="mb-4 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-2.5"
        >
          {directoryError}
        </div>
      )}

      {filteredLocations.length === 0 ? (
        <div className="bg-white border border-[#EED9E2] rounded-2xl p-8 text-center">
          <p className="text-sm text-[#6D5360]">
            No directory locations match &ldquo;{filterText}&rdquo;. Use the
            Pickup or Destination search boxes at the top to search any place in
            Tagum City via Google Maps.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredLocations.map((entry) => {
            const pickupBusy = busyAction === `${entry.id}:pickup`;
            const destBusy = busyAction === `${entry.id}:destination`;
            return (
              <div
                key={entry.id}
                className="bg-white border border-[#EED9E2] rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-[#DDA9BE] transition-colors"
              >
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#D6457A] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#231820] leading-snug">
                      {entry.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#7D6370]">
                      {entry.category} · Brgy. {entry.barangay}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#FAF0F4]">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleAssign(entry, 'pickup')}
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#FFF5F8] hover:bg-[#FDECF2] border border-[#F1D5E1] text-xs font-semibold text-[#9E2452] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {pickupBusy && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Set Pickup</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleAssign(entry, 'destination')}
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#D6457A] hover:bg-[#BE3567] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {destBusy && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Set Destination</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

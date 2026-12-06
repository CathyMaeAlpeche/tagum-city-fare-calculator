import React, {useCallback, useMemo, useRef, useState} from 'react';
import {
  ArrowUpDown,
  Bike,
  Calculator,
  Compass,
  Fuel,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import {FareResultsPanel} from './components/FareResultsPanel';
import {FuelAndRatesSection} from './components/FuelAndRatesSection';
import {LocationAutocompleteInput} from './components/LocationAutocompleteInput';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TagumDirectorySection} from './components/TagumDirectorySection';
import {TagumMapView} from './components/TagumMapView';
import {TAGUM_LOCATIONS} from './data/tagumLocations';
import {
  resolveDirectoryEntryViaNominatim,
  reverseGeocodeViaNominatim,
} from './services/nominatimService';
import {
  ComputedRouteOption,
  LatLngLiteral,
  SelectedPlace,
} from './types/location';
import {
  calculateFareBreakdown,
  DEFAULT_FARE_SETTINGS,
  FareSettings,
  formatPeso,
  formatUpdatedTimestamp,
  loadFareSettings,
  saveFareSettings,
  VehicleRateConfig,
  VehicleType,
} from './utils/fareCalculator';

function TricycleIcon({className}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="5.5" cy="17.5" r="2.5" />
      <circle cx="18.5" cy="17.5" r="2.5" />
      <path d="M8 17.5h8" />
      <path d="M5.5 15V9.5a2 2 0 0 1 2-2h5.5l2.5 4H19" />
      <path d="M13 7.5v10" />
      <path d="M16.5 9.5h2l1 5.5" />
    </svg>
  );
}

interface WorkspaceProps {
  settings: FareSettings;
  onUpdateGasoline: (pricePerLiter: number, fuelTypeLabel: string) => void;
  onUpdateRate: (vehicle: VehicleType, updated: VehicleRateConfig) => void;
  onResetDefaults: () => void;
}

function FareCalculatorWorkspace({
  settings,
  onUpdateGasoline,
  onUpdateRate,
  onResetDefaults,
}: WorkspaceProps) {
  const [vehicle, setVehicle] = useState<VehicleType>('motorcycle');
  const [pickup, setPickup] = useState<SelectedPlace | null>(null);
  const [destination, setDestination] = useState<SelectedPlace | null>(null);
  const [pickupQuery, setPickupQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');

  const [pickingMode, setPickingMode] = useState<
    'pickup' | 'destination' | null
  >(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const [routes, setRoutes] = useState<ComputedRouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const resolvedCacheRef = useRef<Record<string, SelectedPlace>>({});

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

  const breakdown = useMemo(() => {
    if (!selectedRoute) return null;
    return calculateFareBreakdown(
      selectedRoute.distanceMeters,
      selectedRoute.durationMillis,
      vehicle,
      settings
    );
  }, [selectedRoute, vehicle, settings]);

  const handleRoutesComputed = useCallback(
    (computed: ComputedRouteOption[]) => {
      setRoutes(computed);
      setSelectedRouteIndex(0);
    },
    []
  );

  const handleSwapEndpoints = () => {
    const prevPickup = pickup;
    const prevDest = destination;
    const prevPickupQ = pickupQuery;
    const prevDestQ = destinationQuery;
    setPickup(prevDest);
    setDestination(prevPickup);
    setPickupQuery(prevDestQ);
    setDestinationQuery(prevPickupQ);
    setPickingMode(null);
  };

  const handleUseCurrentLocation = useCallback(() => {
    setGpsNotice(null);
    if (!navigator.geolocation) {
      setGpsNotice('GPS geolocation is not supported by your browser.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords: LatLngLiteral = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };

        let resolvedName = 'My Current GPS Location';
        let resolvedAddress = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        let osmId: string | undefined;

        try {
          const rev = await reverseGeocodeViaNominatim(coords);
          resolvedName = rev.name;
          resolvedAddress = rev.address;
          osmId = rev.osmId;
        } catch {
          // Graceful fallback to raw GPS coordinates if Nominatim is unreachable
        }

        const place: SelectedPlace = {
          name: resolvedName,
          address: resolvedAddress,
          location: coords,
          osmId,
          source: 'gps',
        };
        setPickup(place);
        setPickupQuery(place.name);
        setGpsLoading(false);
        setPickingMode(null);
      },
      (geoErr) => {
        setGpsLoading(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsNotice(
            'Location permission was denied. Please allow GPS access or search your pickup location manually.'
          );
        } else {
          setGpsNotice(
            'Unable to detect your GPS location right now. You can search or pin your pickup on the map.'
          );
        }
      },
      {enableHighAccuracy: true, timeout: 10000}
    );
  }, []);

  const handleMapClickPick = useCallback(
    async (latLng: LatLngLiteral) => {
      if (!pickingMode) return;
      const targetRole = pickingMode;
      setPickingMode(null);

      const defaultName =
        targetRole === 'pickup'
          ? 'Pinned Pickup Point'
          : 'Pinned Destination Point';
      const defaultAddress = `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}, Tagum City`;

      const initialPlace: SelectedPlace = {
        name: defaultName,
        address: defaultAddress,
        location: latLng,
        source: 'map-pin',
      };

      if (targetRole === 'pickup') {
        setPickup(initialPlace);
        setPickupQuery(initialPlace.name);
      } else {
        setDestination(initialPlace);
        setDestinationQuery(initialPlace.name);
      }

      // Enrich the pin label with an OpenStreetMap street address without interrupting routing
      try {
        const rev = await reverseGeocodeViaNominatim(latLng);
        const enriched: SelectedPlace = {
          name: rev.name,
          address: rev.address,
          location: latLng,
          osmId: rev.osmId,
          source: 'map-pin',
        };
        if (targetRole === 'pickup') {
          setPickup((curr) =>
            curr &&
            curr.location.lat === latLng.lat &&
            curr.location.lng === latLng.lng
              ? enriched
              : curr
          );
          setPickupQuery((currQ) =>
            currQ === defaultName ? enriched.name : currQ
          );
        } else {
          setDestination((curr) =>
            curr &&
            curr.location.lat === latLng.lat &&
            curr.location.lng === latLng.lng
              ? enriched
              : curr
          );
          setDestinationQuery((currQ) =>
            currQ === defaultName ? enriched.name : currQ
          );
        }
      } catch {
        // Keep coordinate fallback cleanly if reverse lookup fails
      }
    },
    [pickingMode]
  );

  const handleLoadBenchmarkRoute = useCallback(async () => {
    setGpsNotice(null);
    setRouteError(null);

    const davnorEntry = TAGUM_LOCATIONS.find(
      (l) => l.id === 'gov-davnor-capitol'
    );
    const tcnhsEntry = TAGUM_LOCATIONS.find((l) => l.id === 'sch-tcnhs');
    if (!davnorEntry || !tcnhsEntry) return;

    try {
      setRouteLoading(true);
      // Resolve sequentially to respect Nominatim's 1-request-per-second usage policy
      const davnorPlace = await resolveDirectoryEntryViaNominatim(
        davnorEntry,
        resolvedCacheRef.current
      );
      const tcnhsPlace = await resolveDirectoryEntryViaNominatim(
        tcnhsEntry,
        resolvedCacheRef.current
      );

      setPickup(davnorPlace);
      setPickupQuery(davnorPlace.name);
      setDestination(tcnhsPlace);
      setDestinationQuery(tcnhsPlace.name);
    } catch (err: unknown) {
      setRouteLoading(false);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to load sample route from OpenStreetMap Nominatim.';
      setRouteError(message);
    }
  }, []);

  const handleAssignFromDirectory = useCallback(
    (role: 'pickup' | 'destination', place: SelectedPlace) => {
      if (role === 'pickup') {
        setPickup(place);
        setPickupQuery(place.name);
      } else {
        setDestination(place);
        setDestinationQuery(place.name);
      }
      document
        .getElementById('calculator')
        ?.scrollIntoView({behavior: 'smooth'});
    },
    []
  );

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth'});
  };

  return (
    <main>
      {/* Calculator Split Workspace */}
      <section
        id="calculator"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12"
      >
        <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-bold text-[#231820] tracking-tight text-balance">
              Fair Tricycle &amp; Motorcycle Fares in Tagum City
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#6D5360] leading-relaxed">
              Calculate transparent fares based on real OpenStreetMap road
              routes, travel time, fuel efficiency, and today&apos;s gasoline
              price.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6D5360] shrink-0">
            <span>
              Gasoline:{' '}
              <strong className="font-mono-num text-[#B83265]">
                {formatPeso(settings.gasoline.pricePerLiter, 2)}/L
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Updated {formatUpdatedTimestamp(settings.gasoline.lastUpdatedIso)}
            </span>
            <PWAInstallButton variant="compact" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Controls + Fare Output */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-[#EED9E2] rounded-2xl p-5 sm:p-6 space-y-5">
              {/* Vehicle Mode Selector */}
              <div>
                <div className="text-xs font-semibold text-[#5E4752] mb-2">
                  Select Transportation Type
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVehicle('motorcycle')}
                    className={`p-3.5 min-h-[64px] rounded-xl border text-left transition-colors cursor-pointer ${
                      vehicle === 'motorcycle'
                        ? 'bg-[#FDECF2] border-[#D6457A] text-[#6B1D3E]'
                        : 'bg-white border-[#EED9E2] text-[#4E3944] hover:border-[#DDA9BE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">Motorcycle</span>
                      <Bike className="w-4 h-4 text-[#D6457A] shrink-0" />
                    </div>
                    <div className="mt-1 text-xs text-[#7D6370]">
                      Habal-Habal · Min{' '}
                      <span className="font-mono-num font-semibold">
                        {formatPeso(settings.rates.motorcycle.minimumFare)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVehicle('tricycle')}
                    className={`p-3.5 min-h-[64px] rounded-xl border text-left transition-colors cursor-pointer ${
                      vehicle === 'tricycle'
                        ? 'bg-[#FDECF2] border-[#D6457A] text-[#6B1D3E]'
                        : 'bg-white border-[#EED9E2] text-[#4E3944] hover:border-[#DDA9BE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">Tricycle</span>
                      <TricycleIcon className="w-4 h-4 text-[#D6457A] shrink-0" />
                    </div>
                    <div className="mt-1 text-xs text-[#7D6370]">
                      Point-to-point · Min{' '}
                      <span className="font-mono-num font-semibold">
                        {formatPeso(settings.rates.tricycle.minimumFare)}
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Pickup + Swap + Destination */}
              <div className="space-y-3">
                <LocationAutocompleteInput
                  id="pickup-input"
                  label="Pickup Location"
                  placeholder="Type Tagum place, or press Enter to search..."
                  accentRole="pickup"
                  value={pickup}
                  queryText={pickupQuery}
                  onQueryChange={(text) => {
                    setPickupQuery(text);
                    if (pickup && text !== pickup.name) setPickup(null);
                  }}
                  onSelectPlace={(place) => {
                    setPickup(place);
                    setPickupQuery(place.name);
                    setPickingMode(null);
                  }}
                  onClear={() => {
                    setPickup(null);
                    setPickupQuery('');
                  }}
                  onUseCurrentLocation={handleUseCurrentLocation}
                  gpsLoading={gpsLoading}
                  onTogglePickOnMap={() =>
                    setPickingMode((m) => (m === 'pickup' ? null : 'pickup'))
                  }
                  isPickingOnMap={pickingMode === 'pickup'}
                  resolvedCacheRef={resolvedCacheRef}
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="h-px flex-1 bg-[#F4E4EB]" />
                  <button
                    type="button"
                    onClick={handleSwapEndpoints}
                    disabled={!pickup && !destination}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border border-[#EED9E2] bg-[#FFF9FB] hover:bg-[#FDECF2] text-xs font-semibold text-[#6D5360] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#D6457A]" />
                    <span>Swap</span>
                  </button>
                  <div className="h-px flex-1 bg-[#F4E4EB]" />
                </div>

                <LocationAutocompleteInput
                  id="destination-input"
                  label="Destination"
                  placeholder="Type e.g. TCNHS, GMall, or press Enter..."
                  accentRole="destination"
                  value={destination}
                  queryText={destinationQuery}
                  onQueryChange={(text) => {
                    setDestinationQuery(text);
                    if (destination && text !== destination.name)
                      setDestination(null);
                  }}
                  onSelectPlace={(place) => {
                    setDestination(place);
                    setDestinationQuery(place.name);
                    setPickingMode(null);
                  }}
                  onClear={() => {
                    setDestination(null);
                    setDestinationQuery('');
                  }}
                  onTogglePickOnMap={() =>
                    setPickingMode((m) =>
                      m === 'destination' ? null : 'destination'
                    )
                  }
                  isPickingOnMap={pickingMode === 'destination'}
                  resolvedCacheRef={resolvedCacheRef}
                />
              </div>

              {gpsNotice && (
                <p
                  role="alert"
                  className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2"
                >
                  {gpsNotice}
                </p>
              )}
            </div>

            <FareResultsPanel
              vehicle={vehicle}
              settings={settings}
              routes={routes}
              selectedRouteIndex={selectedRouteIndex}
              onSelectRouteIndex={setSelectedRouteIndex}
              breakdown={breakdown}
              isLoading={routeLoading}
              error={routeError}
              onRetryRoute={() => setRetryToken((t) => t + 1)}
              onLoadBenchmarkRoute={() => void handleLoadBenchmarkRoute()}
              onJumpToFuel={() => scrollToSection('fuel-and-rates')}
            />
          </div>

          {/* Right Column: Interactive Leaflet + OpenStreetMap */}
          <div className="lg:col-span-7 space-y-3">
            <TagumMapView
              pickup={pickup}
              destination={destination}
              pickingMode={pickingMode}
              onMapClickPick={(latLng) => void handleMapClickPick(latLng)}
              routes={routes}
              selectedRouteIndex={selectedRouteIndex}
              onSelectRouteIndex={setSelectedRouteIndex}
              onRoutesComputed={handleRoutesComputed}
              onRouteLoadingChange={setRouteLoading}
              onRouteError={setRouteError}
              retryToken={retryToken}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#7D6370]">
              <span>
                Tip: Click &ldquo;Pin on Map&rdquo; next to Pickup or
                Destination to drop a pin anywhere in Tagum City.
              </span>
              {routes.length > 1 && (
                <span>Click any gray route line to compare alternatives.</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Fuel Price & Adjustable Rates Section */}
      <FuelAndRatesSection
        settings={settings}
        onUpdateGasoline={onUpdateGasoline}
        onUpdateRate={onUpdateRate}
        onResetDefaults={onResetDefaults}
      />

      {/* 118 Tagum City Locations Directory */}
      <TagumDirectorySection
        onAssignPlace={handleAssignFromDirectory}
        resolvedCacheRef={resolvedCacheRef}
      />

      {/* Methodology & Open-Source Mapping Stack */}
      <section
        id="methodology"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#F4E4EB]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl font-bold text-[#231820] tracking-tight">
              Transparent Fare Methodology
            </h2>
            <p className="text-sm sm:text-base text-[#6D5360] leading-relaxed">
              Every fare estimate combines actual road distance and travel time
              from OSRM over OpenStreetMap roads with real vehicle fuel
              consumption and your current gasoline price—never straight-line
              guesses.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="bg-white border border-[#EED9E2] rounded-2xl p-4">
                <Compass className="w-5 h-5 text-[#D6457A] mb-2" />
                <h3 className="text-sm font-semibold text-[#231820]">
                  Actual Road Distance
                </h3>
                <p className="mt-1 text-xs text-[#6D5360] leading-relaxed">
                  Follows Tagum City highways and barangay roads (for example,
                  Davnor to TCNHS routes ~5.4 km by road).
                </p>
              </div>
              <div className="bg-white border border-[#EED9E2] rounded-2xl p-4">
                <Fuel className="w-5 h-5 text-[#D6457A] mb-2" />
                <h3 className="text-sm font-semibold text-[#231820]">
                  Real Fuel Costing
                </h3>
                <p className="mt-1 text-xs text-[#6D5360] leading-relaxed">
                  Uses 38 km/L for single motorcycles and 24 km/L for tricycles,
                  multiplied by your saved pump price.
                </p>
              </div>
              <div className="bg-white border border-[#EED9E2] rounded-2xl p-4">
                <ShieldCheck className="w-5 h-5 text-[#D6457A] mb-2" />
                <h3 className="text-sm font-semibold text-[#231820]">
                  Fair Driver &amp; Rider Range
                </h3>
                <p className="mt-1 text-xs text-[#6D5360] leading-relaxed">
                  Displays Minimum, Suggested, and Maximum Reasonable fares so
                  riders avoid overcharging and drivers earn fairly.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#EED9E2] rounded-2xl p-6 space-y-3">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#231820]">
              <Globe className="w-4 h-4 text-[#D6457A]" />
              <span>Open-Source Mapping Stack</span>
            </div>
            <p className="text-xs sm:text-sm text-[#6D5360] leading-relaxed">
              Runs 100% on free, open-source mapping services with no API keys,
              credit cards, or billing accounts required:
            </p>
            <ul className="text-xs text-[#5E4752] space-y-1.5 list-disc list-inside leading-relaxed">
              <li>
                <strong>Leaflet + OpenStreetMap</strong> for interactive maps,
                pins, and map attribution.
              </li>
              <li>
                <strong>Nominatim</strong> for user-submitted place lookups
                (queued at ≤1 request/second with caching).
              </li>
              <li>
                <strong>OSRM</strong> for actual Tagum City road routing, travel
                duration, and alternative paths.
              </li>
            </ul>
            <div className="pt-3 border-t border-[#F4E4EB] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#6D5360]">
                Installable on Android &amp; iOS as a standalone app.
              </span>
              <PWAInstallButton variant="card" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [settings, setSettings] = useState<FareSettings>(() =>
    loadFareSettings()
  );

  const handleUpdateGasoline = useCallback(
    (pricePerLiter: number, fuelTypeLabel: string) => {
      setSettings((prev) => {
        const next: FareSettings = {
          ...prev,
          gasoline: {
            pricePerLiter,
            fuelTypeLabel,
            lastUpdatedIso: new Date().toISOString(),
            isUserUpdated: true,
          },
        };
        saveFareSettings(next);
        return next;
      });
    },
    []
  );

  const handleUpdateRate = useCallback(
    (vehicle: VehicleType, updated: VehicleRateConfig) => {
      setSettings((prev) => {
        const next: FareSettings = {
          ...prev,
          rates: {
            ...prev.rates,
            [vehicle]: updated,
          },
        };
        saveFareSettings(next);
        return next;
      });
    },
    []
  );

  const handleResetDefaults = useCallback(() => {
    const fresh: FareSettings = {
      ...DEFAULT_FARE_SETTINGS,
      gasoline: {
        ...settings.gasoline,
      },
    };
    saveFareSettings(fresh);
    setSettings(fresh);
  }, [settings.gasoline]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9FB] text-[#231820]">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-[#F1DCE5] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#calculator"
            className="inline-flex items-center gap-2 text-base sm:text-lg font-display font-bold tracking-tight text-[#231820] whitespace-nowrap shrink-0"
          >
            <Calculator className="w-5 h-5 text-[#D6457A]" />
            <span>Tagum City Fare Calculator</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E4752]">
            <a
              href="#calculator"
              className="hover:text-[#B83265] transition-colors whitespace-nowrap shrink-0"
            >
              Calculator
            </a>
            <a
              href="#fuel-and-rates"
              className="hover:text-[#B83265] transition-colors whitespace-nowrap shrink-0"
            >
              Fuel &amp; Rates
            </a>
            <a
              href="#directory"
              className="hover:text-[#B83265] transition-colors whitespace-nowrap shrink-0"
            >
              Locations
            </a>
            <a
              href="#methodology"
              className="hover:text-[#B83265] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#fuel-and-rates"
              className="px-4 py-2 min-h-[40px] inline-flex items-center justify-center text-xs sm:text-sm font-semibold text-white bg-[#D6457A] hover:bg-[#BE3567] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Update Gas Price
            </a>
          </div>
        </div>
      </header>

      <FareCalculatorWorkspace
        settings={settings}
        onUpdateGasoline={handleUpdateGasoline}
        onUpdateRate={handleUpdateRate}
        onResetDefaults={handleResetDefaults}
      />

      <footer className="mt-auto bg-white border-t border-[#F1DCE5] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7D6370]">
          <span>
            Tagum City Fare Calculator · Built for commuters and drivers in
            Tagum City, Davao del Norte
          </span>
          <span>
            Map data &copy; OpenStreetMap contributors · Fare estimates only
          </span>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { List, Map as MapIcon } from 'lucide-react';
import { FilterPanel } from './components/FilterPanel';
import { LocationAutocomplete } from './components/LocationAutocomplete';
import { MapCanvas } from './components/MapCanvas';
import { PlaceDetailPanel } from './components/PlaceDetailPanel';
import { PlaceList } from './components/PlaceList';
import { TopBar } from './components/TopBar';
import { useNearbyPlaces } from './hooks/useNearbyPlaces';
import {
  CATEGORY_BY_ID,
  DISTANCE_OPTIONS_METERS,
  type AvailabilityFilter,
  type LatLngLiteral,
  type NearbyPlaceItem,
  type PlaceCategory,
  type RouteSummary,
  type SortOption,
  type TravelMode,
} from './types/places';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

// Default metropolitan hub until the user triggers GPS or chooses a city
const DEFAULT_CENTER: LatLngLiteral = { lat: 37.7749, lng: -122.4194 };
const DEFAULT_LOCATION_LABEL = 'San Francisco, CA';

function NearbyExplorerWorkspace() {
  const [activeCategory, setActiveCategory] = useState<PlaceCategory>('hospital');
  const [searchCenter, setSearchCenter] = useState<LatLngLiteral>(DEFAULT_CENTER);
  const [locationLabel, setLocationLabel] = useState<string>(DEFAULT_LOCATION_LABEL);
  const [pendingViewport, setPendingViewport] =
    useState<google.maps.LatLngBounds | null>(null);

  // Filters
  const [radiusMeters, setRadiusMeters] = useState<number>(5000);
  const [minRating, setMinRating] = useState<number>(0);
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('distance');
  const [keywordFilter, setKeywordFilter] = useState<string>('');

  // Selection & Route state
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [hoveredPlaceId, setHoveredPlaceId] = useState<string | null>(null);
  const [routeDestination, setRouteDestination] = useState<NearbyPlaceItem | null>(null);
  const [routeTravelMode, setRouteTravelMode] = useState<TravelMode>('DRIVING');
  const [routeTrigger, setRouteTrigger] = useState<number>(0);
  const [activeRoute, setActiveRoute] = useState<RouteSummary | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Geolocation & mobile view state
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const {
    places,
    isLoading,
    error,
    detailsById,
    loadingDetailsId,
    fetchPlaceDetails,
    refetch,
  } = useNearbyPlaces(searchCenter, activeCategory, radiusMeters);

  // Filtered & sorted results
  const filteredPlaces = useMemo(() => {
    const normalizedQuery = keywordFilter.trim().toLowerCase();

    return places
      .filter((place) => {
        if (place.distanceMeters > radiusMeters * 1.05) return false;

        if (minRating > 0) {
          if (place.rating === null || place.rating < minRating) return false;
        }

        if (availabilityFilter === 'open') {
          if (place.availability !== 'open') return false;
        } else if (availabilityFilter === 'operational') {
          if (place.availability !== 'open' && place.availability !== 'operational') {
            return false;
          }
        } else if (availabilityFilter === 'closed') {
          if (
            place.availability !== 'closed' &&
            place.availability !== 'temporarily_closed' &&
            place.availability !== 'permanently_closed'
          ) {
            return false;
          }
        }

        if (normalizedQuery) {
          const haystack = `${place.name} ${place.address} ${
            place.primaryTypeDisplayName ?? ''
          }`.toLowerCase();
          if (!haystack.includes(normalizedQuery)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') {
          const rDiff = (b.rating ?? -1) - (a.rating ?? -1);
          if (rDiff !== 0) return rDiff;
          return a.distanceMeters - b.distanceMeters;
        }
        if (sortBy === 'reviews') {
          const cDiff = b.userRatingCount - a.userRatingCount;
          if (cDiff !== 0) return cDiff;
          return a.distanceMeters - b.distanceMeters;
        }
        return a.distanceMeters - b.distanceMeters;
      });
  }, [places, radiusMeters, minRating, availabilityFilter, keywordFilter, sortBy]);

  const selectedPlace = useMemo(
    () => filteredPlaces.find((p) => p.id === selectedPlaceId) ?? null,
    [filteredPlaces, selectedPlaceId]
  );

  const hasActiveFilters =
    minRating > 0 || availabilityFilter !== 'all' || keywordFilter.trim().length > 0;

  const canExpandRadius = radiusMeters < DISTANCE_OPTIONS_METERS[DISTANCE_OPTIONS_METERS.length - 1];

  const handleSelectCategory = useCallback((cat: PlaceCategory) => {
    setActiveCategory(cat);
    setSelectedPlaceId(null);
    setRouteDestination(null);
    setActiveRoute(null);
    setRouteTrigger(0);
    setRouteError(null);
  }, []);

  const handleSelectPlace = useCallback(
    (place: NearbyPlaceItem) => {
      setSelectedPlaceId(place.id);
      void fetchPlaceDetails(place.id);
    },
    [fetchPlaceDetails]
  );

  const handleRequestDirections = useCallback(
    (place: NearbyPlaceItem, mode: TravelMode = routeTravelMode) => {
      setSelectedPlaceId(place.id);
      void fetchPlaceDetails(place.id);
      setRouteDestination(place);
      setRouteTravelMode(mode);
      setRouteTrigger((n) => n + 1);
      setMobileView('map');
    },
    [fetchPlaceDetails, routeTravelMode]
  );

  const handleClearRoute = useCallback(() => {
    setRouteDestination(null);
    setActiveRoute(null);
    setRouteTrigger(0);
    setRouteError(null);
  }, []);

  const handleSelectLocation = useCallback(
    (
      coords: LatLngLiteral,
      label: string,
      viewport?: google.maps.LatLngBounds | null
    ) => {
      setSearchCenter(coords);
      setLocationLabel(label);
      setPendingViewport(viewport ?? null);
      setSelectedPlaceId(null);
      handleClearRoute();
      setGeoNotice(null);
    },
    [handleClearRoute]
  );

  const handleSearchMapCenter = useCallback(
    (newCenter: LatLngLiteral) => {
      setSearchCenter(newCenter);
      setLocationLabel(`${newCenter.lat.toFixed(3)}, ${newCenter.lng.toFixed(3)}`);
      setSelectedPlaceId(null);
      handleClearRoute();
      setGeoNotice(null);
    },
    [handleClearRoute]
  );

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is not supported by your browser. Use the area search instead.');
      return;
    }

    setIsLocating(true);
    setGeoNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: LatLngLiteral = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setSearchCenter(coords);
        setLocationLabel('Current GPS location');
        setSelectedPlaceId(null);
        handleClearRoute();
        setIsLocating(false);
      },
      (geoErr) => {
        setIsLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGeoNotice(
            'Location permission was declined. Search any city or street address below.'
          );
        } else {
          setGeoNotice('Unable to determine your location right now. Try searching an address.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  }, [handleClearRoute]);

  const handleResetFilters = useCallback(() => {
    setMinRating(0);
    setAvailabilityFilter('all');
    setKeywordFilter('');
    setSortBy('distance');
  }, []);

  const handleExpandRadius = useCallback(() => {
    const idx = DISTANCE_OPTIONS_METERS.findIndex((r) => r >= radiusMeters);
    if (idx >= 0 && idx < DISTANCE_OPTIONS_METERS.length - 1) {
      setRadiusMeters(DISTANCE_OPTIONS_METERS[idx + 1]);
    } else {
      setRadiusMeters(DISTANCE_OPTIONS_METERS[DISTANCE_OPTIONS_METERS.length - 1]);
    }
  }, [radiusMeters]);

  const categoryMeta = CATEGORY_BY_ID[activeCategory];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <TopBar
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
        onUseMyLocation={handleUseMyLocation}
        isLocating={isLocating}
      />

      {/* Split Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
        {/* Left Discovery & Filter Sidebar */}
        <aside
          className={`${
            mobileView === 'map' ? 'hidden lg:flex' : 'flex'
          } w-full lg:w-[440px] xl:w-[480px] bg-white border-r border-slate-200 flex-col min-h-0 shrink-0`}
        >
          {selectedPlace ? (
            <PlaceDetailPanel
              place={selectedPlace}
              details={detailsById[selectedPlace.id]}
              isLoadingDetails={loadingDetailsId === selectedPlace.id}
              activeRoute={activeRoute}
              routeTravelMode={routeTravelMode}
              isLoadingRoute={isLoadingRoute}
              routeError={routeError}
              onBack={() => setSelectedPlaceId(null)}
              onComputeRoute={handleRequestDirections}
              onClearRoute={handleClearRoute}
            />
          ) : (
            <>
              {/* Search & Filters Header */}
              <div className="px-4 md:px-5 pt-4 pb-3.5 border-b border-slate-200 shrink-0">
                <LocationAutocomplete
                  currentLocationLabel={locationLabel}
                  searchCenter={searchCenter}
                  onSelectLocation={handleSelectLocation}
                />

                {geoNotice && (
                  <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                    {geoNotice}
                  </p>
                )}

                <FilterPanel
                  activeCategory={activeCategory}
                  onSelectCategory={handleSelectCategory}
                  radiusMeters={radiusMeters}
                  onChangeRadius={setRadiusMeters}
                  minRating={minRating}
                  onChangeMinRating={setMinRating}
                  availabilityFilter={availabilityFilter}
                  onChangeAvailability={setAvailabilityFilter}
                  sortBy={sortBy}
                  onChangeSortBy={setSortBy}
                  keywordFilter={keywordFilter}
                  onChangeKeyword={setKeywordFilter}
                  onResetFilters={handleResetFilters}
                  hasActiveFilters={hasActiveFilters}
                />
              </div>

              {/* Clean Unboxed Results Count Strip */}
              <div className="px-4 md:px-5 py-2.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
                <div className="flex items-center gap-2 min-w-0 truncate">
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {isLoading ? '…' : filteredPlaces.length}
                  </span>
                  <span className="truncate">
                    {categoryMeta.label.toLowerCase()} within{' '}
                    <span className="font-mono tabular-nums">
                      {radiusMeters / 1000} km
                    </span>
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
                  {locationLabel}
                </span>
              </div>

              {/* Scrollable Results List */}
              <div className="flex-1 overflow-y-auto nearpulse-scroll">
                <PlaceList
                  places={filteredPlaces}
                  totalFetched={places.length}
                  category={activeCategory}
                  isLoading={isLoading}
                  error={error}
                  selectedPlaceId={selectedPlaceId}
                  hoveredPlaceId={hoveredPlaceId}
                  onSelectPlace={handleSelectPlace}
                  onHoverPlace={setHoveredPlaceId}
                  onRequestDirections={(place) => handleRequestDirections(place, 'DRIVING')}
                  onRetry={refetch}
                  onResetFilters={handleResetFilters}
                  onExpandRadius={handleExpandRadius}
                  canExpandRadius={canExpandRadius}
                />
              </div>

              {/* Quiet AUP / Emergency Notice & Google Maps Terms Footer */}
              <footer className="px-4 md:px-5 py-2.5 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 leading-relaxed shrink-0">
                <span>
                  For informational search only; in a medical emergency, call local emergency
                  services immediately. Powered by Google Maps ·{' '}
                </span>
                <a
                  href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-slate-700"
                >
                  Terms
                </a>
              </footer>
            </>
          )}
        </aside>

        {/* Right Interactive Map Pane */}
        <section
          aria-label="Interactive nearby places map"
          className={`${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          } flex-1 min-h-[360px] h-full relative bg-slate-100`}
        >
          <MapCanvas
            searchCenter={searchCenter}
            radiusMeters={radiusMeters}
            category={activeCategory}
            places={filteredPlaces}
            selectedPlace={selectedPlace}
            hoveredPlaceId={hoveredPlaceId}
            pendingViewport={pendingViewport}
            routeDestination={routeDestination}
            routeTravelMode={routeTravelMode}
            routeTrigger={routeTrigger}
            activeRoute={activeRoute}
            onViewportConsumed={() => setPendingViewport(null)}
            onSelectPlace={handleSelectPlace}
            onHoverPlace={setHoveredPlaceId}
            onRequestDirections={(place) => handleRequestDirections(place, 'DRIVING')}
            onSearchMapCenter={handleSearchMapCenter}
            onRouteLoading={setIsLoadingRoute}
            onRouteComputed={setActiveRoute}
            onRouteError={setRouteError}
            onClearRoute={handleClearRoute}
          />
        </section>

        {/* Mobile List / Map Switcher (compact, single floating pill button) */}
        <div className="lg:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => setMobileView((v) => (v === 'list' ? 'map' : 'list'))}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {mobileView === 'list' ? (
              <>
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show map</span>
              </>
            ) : (
              <>
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show list ({filteredPlaces.length})</span>
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  if (!MAPS_API_KEY) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-6">
          <h1 className="font-display text-lg font-bold text-slate-950">NearPulse</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Google Maps API key is not configured. Add{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              VITE_GOOGLE_MAPS_API_KEY
            </code>{' '}
            to your environment secrets to enable live nearby search and map tiles.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <APIProvider
        apiKey={MAPS_API_KEY}
        libraries={['places', 'marker', 'geometry', 'routes']}
        language="en"
      >
        <NearbyExplorerWorkspace />
      </APIProvider>
    </div>
  );
}

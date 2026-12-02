import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Droplet,
  Hospital,
  Landmark,
  Navigation,
  RefreshCw,
  Star,
  Utensils,
} from 'lucide-react';
import {
  CATEGORY_BY_ID,
  type LatLngLiteral,
  type NearbyPlaceItem,
  type PlaceCategory,
  type RouteSummary,
  type TravelMode,
} from '../types/places';
import {
  formatDistance,
  formatDurationMillis,
  getAvailabilityDisplay,
  haversineDistanceMeters,
  reportQuotaExceededIfApplicable,
} from '../utils/geo';

interface PlaceMarkerProps {
  place: NearbyPlaceItem;
  isSelected: boolean;
  isHovered: boolean;
  zIndex: number;
  onSelect: (place: NearbyPlaceItem, marker: google.maps.marker.AdvancedMarkerElement) => void;
  onHover: (placeId: string | null) => void;
}

function CategoryGlyph({ category }: { category: PlaceCategory }) {
  switch (category) {
    case 'hospital':
      return <Hospital className="w-3.5 h-3.5 text-white" aria-hidden="true" />;
    case 'blood_bank':
      return <Droplet className="w-3.5 h-3.5 text-white" aria-hidden="true" />;
    case 'atm':
      return <Landmark className="w-3.5 h-3.5 text-white" aria-hidden="true" />;
    case 'restaurant':
      return <Utensils className="w-3.5 h-3.5 text-white" aria-hidden="true" />;
  }
}

function PlaceMarker({
  place,
  isSelected,
  isHovered,
  zIndex,
  onSelect,
  onHover,
}: PlaceMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = CATEGORY_BY_ID[place.category];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={place.location}
      title={place.name}
      zIndex={zIndex}
      onClick={() => {
        if (marker) {
          onSelect(place, marker);
        }
      }}
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div
        className={`relative flex items-center justify-center rounded-full border-2 shadow-md transition-transform duration-150 ${
          isSelected
            ? 'w-9 h-9 scale-115 ring-4 ring-slate-900/20'
            : isHovered
              ? 'w-8 h-8 scale-110'
              : 'w-7 h-7'
        }`}
        style={{
          backgroundColor: isSelected ? '#0F172A' : meta.markerBg,
          borderColor: '#FFFFFF',
        }}
      >
        <CategoryGlyph category={place.category} />
      </div>
    </AdvancedMarker>
  );
}

interface SearchRadiusCircleProps {
  center: LatLngLiteral;
  radiusMeters: number;
  category: PlaceCategory;
}

function SearchRadiusCircle({ center, radiusMeters, category }: SearchRadiusCircleProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    const strokeColor = CATEGORY_BY_ID[category].markerBg;

    if (!circleRef.current) {
      circleRef.current = new google.maps.Circle({
        map,
        center,
        radius: radiusMeters,
        strokeColor,
        strokeOpacity: 0.35,
        strokeWeight: 1.5,
        fillColor: strokeColor,
        fillOpacity: 0.05,
        clickable: false,
      });
    } else {
      circleRef.current.setOptions({
        center,
        radius: radiusMeters,
        strokeColor,
        fillColor: strokeColor,
      });
    }
  }, [map, mapsLib, center.lat, center.lng, radiusMeters, category]);

  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, []);

  return null;
}

interface RouteOverlayProps {
  origin: LatLngLiteral;
  destinationPlace: NearbyPlaceItem | null;
  travelMode: TravelMode;
  routeTrigger: number;
  onRouteLoading: (loading: boolean) => void;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (error: string | null) => void;
}

function RouteOverlay({
  origin,
  destinationPlace,
  travelMode,
  routeTrigger,
  onRouteLoading,
  onRouteComputed,
  onRouteError,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    // Cleanup any existing route polylines before starting or clearing
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib || !destinationPlace || routeTrigger === 0) {
      return;
    }

    let cancelled = false;
    onRouteError(null);
    onRouteLoading(true);

    const request = {
      origin,
      destination: destinationPlace.location,
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const RouteClass = (routesLib as unknown as {
      Route?: {
        computeRoutes: (req: typeof request) => Promise<{
          routes?: Array<{
            distanceMeters?: number;
            durationMillis?: number;
            viewport?: google.maps.LatLngBounds;
            createPolylines: () => google.maps.Polyline[];
          }>;
        }>;
      };
    }).Route;

    if (!RouteClass?.computeRoutes) {
      onRouteLoading(false);
      onRouteError('Routes service is currently unavailable.');
      return;
    }

    RouteClass.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        onRouteLoading(false);

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onRouteComputed(null);
          onRouteError('No route found between your location and this destination.');
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#0F172A',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 64);
        }

        onRouteComputed({
          destinationId: destinationPlace.id,
          destinationName: destinationPlace.name,
          travelMode,
          distanceMeters: primaryRoute.distanceMeters ?? destinationPlace.distanceMeters,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        onRouteLoading(false);
        const quotaHit = reportQuotaExceededIfApplicable(err);
        onRouteComputed(null);
        onRouteError(
          quotaHit
            ? 'Unable to calculate route because the Maps API quota was reached.'
            : 'Unable to calculate a route for this travel mode.'
        );
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [
    map,
    routesLib,
    origin.lat,
    origin.lng,
    destinationPlace?.id,
    travelMode,
    routeTrigger,
  ]);

  return null;
}

interface MapViewportControllerProps {
  searchCenter: LatLngLiteral;
  radiusMeters: number;
  selectedPlace: NearbyPlaceItem | null;
  pendingViewport: google.maps.LatLngBounds | null;
  onViewportConsumed: () => void;
  recenterSignal: number;
}

function MapViewportController({
  searchCenter,
  radiusMeters,
  selectedPlace,
  pendingViewport,
  onViewportConsumed,
  recenterSignal,
}: MapViewportControllerProps) {
  const map = useMap();

  // Fit to autocomplete viewport if provided
  useEffect(() => {
    if (!map || !pendingViewport) return;
    map.fitBounds(pendingViewport, 48);
    onViewportConsumed();
  }, [map, pendingViewport, onViewportConsumed]);

  // Pan and adjust zoom when search center or radius changes
  useEffect(() => {
    if (!map) return;
    map.panTo(searchCenter);
    const zoomForRadius =
      radiusMeters <= 1000
        ? 15
        : radiusMeters <= 3000
          ? 14
          : radiusMeters <= 5000
            ? 13
            : radiusMeters <= 10000
              ? 12
              : 11;
    map.setZoom(zoomForRadius);
  }, [map, searchCenter.lat, searchCenter.lng, radiusMeters, recenterSignal]);

  // Smoothly pan to selected place
  useEffect(() => {
    if (!map || !selectedPlace) return;
    map.panTo(selectedPlace.location);
  }, [map, selectedPlace?.id]);

  return null;
}

export interface MapCanvasProps {
  searchCenter: LatLngLiteral;
  radiusMeters: number;
  category: PlaceCategory;
  places: NearbyPlaceItem[];
  selectedPlace: NearbyPlaceItem | null;
  hoveredPlaceId: string | null;
  pendingViewport: google.maps.LatLngBounds | null;
  routeDestination: NearbyPlaceItem | null;
  routeTravelMode: TravelMode;
  routeTrigger: number;
  activeRoute: RouteSummary | null;
  onViewportConsumed: () => void;
  onSelectPlace: (place: NearbyPlaceItem) => void;
  onHoverPlace: (placeId: string | null) => void;
  onRequestDirections: (place: NearbyPlaceItem) => void;
  onSearchMapCenter: (newCenter: LatLngLiteral) => void;
  onRouteLoading: (loading: boolean) => void;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (error: string | null) => void;
  onClearRoute: () => void;
}

export function MapCanvas({
  searchCenter,
  radiusMeters,
  category,
  places,
  selectedPlace,
  hoveredPlaceId,
  pendingViewport,
  routeDestination,
  routeTravelMode,
  routeTrigger,
  activeRoute,
  onViewportConsumed,
  onSelectPlace,
  onHoverPlace,
  onRequestDirections,
  onSearchMapCenter,
  onRouteLoading,
  onRouteComputed,
  onRouteError,
  onClearRoute,
}: MapCanvasProps) {
  const [infoAnchor, setInfoAnchor] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [cameraCenter, setCameraCenter] = useState<LatLngLiteral>(searchCenter);
  const [recenterSignal, setRecenterSignal] = useState(0);

  // Close anchored InfoWindow if selectedPlace is cleared or no longer in filtered list
  useEffect(() => {
    if (!selectedPlace) {
      setInfoOpen(false);
      setInfoAnchor(null);
    }
  }, [selectedPlace?.id]);

  // Sort markers by descending latitude so southern pins render cleanly above northern pins
  const orderedPlaces = useMemo(() => {
    return [...places].sort((a, b) => b.location.lat - a.location.lat);
  }, [places]);

  const showSearchThisArea = useMemo(() => {
    const movedMeters = haversineDistanceMeters(searchCenter, cameraCenter);
    return movedMeters > Math.max(350, radiusMeters * 0.25);
  }, [searchCenter, cameraCenter, radiusMeters]);

  const handleMarkerSelect = useCallback(
    (place: NearbyPlaceItem, marker: google.maps.marker.AdvancedMarkerElement) => {
      setInfoAnchor(marker);
      setInfoOpen(true);
      onSelectPlace(place);
    },
    [onSelectPlace]
  );

  return (
    <div className="relative w-full h-full min-h-[360px]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={searchCenter}
        defaultZoom={13}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={() => setInfoOpen(false)}
        onCameraChanged={(ev) => {
          const c = ev.detail.center;
          if (c) {
            setCameraCenter({ lat: c.lat, lng: c.lng });
          }
        }}
        className="w-full h-full"
      >
        <MapViewportController
          searchCenter={searchCenter}
          radiusMeters={radiusMeters}
          selectedPlace={selectedPlace}
          pendingViewport={pendingViewport}
          onViewportConsumed={onViewportConsumed}
          recenterSignal={recenterSignal}
        />

        <SearchRadiusCircle
          center={searchCenter}
          radiusMeters={radiusMeters}
          category={category}
        />

        <RouteOverlay
          origin={searchCenter}
          destinationPlace={routeDestination}
          travelMode={routeTravelMode}
          routeTrigger={routeTrigger}
          onRouteLoading={onRouteLoading}
          onRouteComputed={onRouteComputed}
          onRouteError={onRouteError}
        />

        {/* Origin center marker */}
        <AdvancedMarker position={searchCenter} title="Search origin" zIndex={500}>
          <div className="relative flex items-center justify-center">
            <span className="w-4 h-4 rounded-full bg-slate-900 border-[3px] border-white shadow-md block" />
          </div>
        </AdvancedMarker>

        {/* Place markers */}
        {orderedPlaces.map((place, index) => {
          const isSelected = selectedPlace?.id === place.id;
          const isHovered = hoveredPlaceId === place.id;
          const zIndex = isSelected ? 1000 : isHovered ? 900 : index + 1;
          return (
            <PlaceMarker
              key={place.id}
              place={place}
              isSelected={isSelected}
              isHovered={isHovered}
              zIndex={zIndex}
              onSelect={handleMarkerSelect}
              onHover={onHoverPlace}
            />
          );
        })}

        {/* Anchored InfoWindow for marker clicks */}
        {infoOpen && selectedPlace && infoAnchor && (
          <InfoWindow
            anchor={infoAnchor}
            pixelOffset={[0, -6]}
            onCloseClick={() => setInfoOpen(false)}
          >
            <div className="max-w-[240px] p-0.5 text-slate-900 font-sans">
              <p className="text-sm font-semibold leading-snug">{selectedPlace.name}</p>
              <div className="mt-1 flex items-center gap-1.5 text-xs">
                <span
                  className={`font-medium ${
                    getAvailabilityDisplay(selectedPlace.availability).colorClass
                  }`}
                >
                  {getAvailabilityDisplay(selectedPlace.availability).shortLabel}
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {formatDistance(selectedPlace.distanceMeters)}
                </span>
                {selectedPlace.rating !== null && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      {selectedPlace.rating.toFixed(1)}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">
                {selectedPlace.address}
              </p>
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onRequestDirections(selectedPlace)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline cursor-pointer"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Directions</span>
                </button>
                {selectedPlace.googleMapsURI && (
                  <a
                    href={selectedPlace.googleMapsURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Open in Maps
                  </a>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Search This Area floating control (appears only after map pan) */}
      {showSearchThisArea && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={() => onSearchMapCenter(cameraCenter)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
            <span>Search this area</span>
          </button>
        </div>
      )}

      {/* Active Route Floating Summary Bar */}
      {activeRoute && (
        <div className="absolute bottom-4 left-4 right-16 md:right-auto z-20 bg-white border border-slate-200 rounded-lg shadow-md px-3.5 py-2.5 flex items-center justify-between gap-4 max-w-sm">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-950 truncate">
              Route to {activeRoute.destinationName}
            </p>
            <p className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
              {activeRoute.travelMode === 'DRIVING' ? 'Driving' : 'Walking'} ·{' '}
              {formatDurationMillis(activeRoute.durationMillis)} ·{' '}
              {formatDistance(activeRoute.distanceMeters)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClearRoute}
            className="text-xs font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Recenter Map Button */}
      <button
        type="button"
        onClick={() => setRecenterSignal((s) => s + 1)}
        title="Recenter on search origin"
        aria-label="Recenter on search origin"
        className="absolute bottom-4 right-4 z-20 w-10 h-10 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-md flex items-center justify-center text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
      >
        <Crosshair className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

import { AlertCircle, ChevronRight, Navigation, RefreshCw, Star } from 'lucide-react';
import { CATEGORY_BY_ID, type NearbyPlaceItem, type PlaceCategory } from '../types/places';
import { formatDistance, getAvailabilityDisplay } from '../utils/geo';

interface PlaceListProps {
  places: NearbyPlaceItem[];
  totalFetched: number;
  category: PlaceCategory;
  isLoading: boolean;
  error: string | null;
  selectedPlaceId: string | null;
  hoveredPlaceId: string | null;
  onSelectPlace: (place: NearbyPlaceItem) => void;
  onHoverPlace: (placeId: string | null) => void;
  onRequestDirections: (place: NearbyPlaceItem) => void;
  onRetry: () => void;
  onResetFilters: () => void;
  onExpandRadius: () => void;
  canExpandRadius: boolean;
}

export function PlaceList({
  places,
  totalFetched,
  category,
  isLoading,
  error,
  selectedPlaceId,
  hoveredPlaceId,
  onSelectPlace,
  onHoverPlace,
  onRequestDirections,
  onRetry,
  onResetFilters,
  onExpandRadius,
  canExpandRadius,
}: PlaceListProps) {
  const categoryMeta = CATEGORY_BY_ID[category];

  if (isLoading) {
    return (
      <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading places">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="px-4 md:px-5 py-4 animate-pulse">
            <div className="flex items-start justify-between gap-4">
              <div className="h-4 bg-slate-200 rounded w-3/5" />
              <div className="h-4 bg-slate-200 rounded w-14 shrink-0" />
            </div>
            <div className="mt-2 h-3 bg-slate-100 rounded w-2/5" />
            <div className="mt-2 h-3 bg-slate-100 rounded w-4/5" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-5 py-12 text-center">
        <AlertCircle className="w-8 h-8 text-rose-600 mx-auto mb-3" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-900 mb-1">Could not load places</p>
        <p className="text-xs text-slate-500 max-w-xs mx-auto mb-4">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Try again</span>
        </button>
      </div>
    );
  }

  if (places.length === 0) {
    const filteredOut = totalFetched > 0;
    return (
      <div className="px-5 py-12 text-center">
        <p className="text-sm font-semibold text-slate-900 mb-1">
          {filteredOut
            ? `No ${categoryMeta.label.toLowerCase()} match your filters`
            : `No ${categoryMeta.label.toLowerCase()} found in this radius`}
        </p>
        <p className="text-xs text-slate-500 max-w-xs mx-auto mb-5">
          {filteredOut
            ? `${totalFetched} nearby ${categoryMeta.label.toLowerCase()} were found, but none matched your rating, availability, or keyword filters.`
            : `Try expanding your maximum distance radius or moving the map to search another area.`}
        </p>
        <div className="flex items-center justify-center gap-2.5 flex-wrap">
          {filteredOut && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          )}
          {canExpandRadius && (
            <button
              type="button"
              onClick={onExpandRadius}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                filteredOut
                  ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                  : 'text-white bg-slate-900 hover:bg-slate-800'
              }`}
            >
              Expand search radius
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-200/80" role="list">
      {places.map((place, index) => {
        const isSelected = place.id === selectedPlaceId;
        const isHovered = place.id === hoveredPlaceId;
        const availabilityInfo = getAvailabilityDisplay(place.availability);

        return (
          <li
            key={place.id}
            onMouseEnter={() => onHoverPlace(place.id)}
            onMouseLeave={() => onHoverPlace(null)}
            className={`transition-colors duration-150 ${
              isSelected
                ? 'bg-slate-100/90'
                : isHovered
                  ? 'bg-slate-50'
                  : 'bg-white hover:bg-slate-50'
            }`}
          >
            <div className="px-4 md:px-5 py-3.5">
              <button
                type="button"
                onClick={() => onSelectPlace(place)}
                className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded cursor-pointer"
              >
                {/* Title + Distance Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-slate-950 leading-snug truncate">
                      <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {place.name}
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                    {formatDistance(place.distanceMeters)}
                  </span>
                </div>

                {/* Unboxed metadata line: Availability · Rating · Type */}
                <div className="mt-1.5 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs">
                  <span className={`font-medium ${availabilityInfo.colorClass}`}>
                    {availabilityInfo.shortLabel}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  {place.rating !== null ? (
                    <span className="inline-flex items-center gap-1 text-slate-700 font-mono tabular-nums">
                      <Star
                        className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-900">
                        {place.rating.toFixed(1)}
                      </span>
                      <span className="text-slate-500 font-sans">
                        ({place.userRatingCount.toLocaleString()})
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-500">No ratings yet</span>
                  )}
                  {place.primaryTypeDisplayName && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 truncate">
                        {place.primaryTypeDisplayName}
                      </span>
                    </>
                  )}
                </div>

                {/* Address */}
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed line-clamp-1">
                  {place.address}
                </p>
              </button>

              {/* Inline quiet action row */}
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-400 truncate">
                  {place.todayHours ? place.todayHours : 'Tap for hours & details'}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRequestDirections(place)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" aria-hidden="true" />
                    <span>Route</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-900 hover:underline transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Details</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

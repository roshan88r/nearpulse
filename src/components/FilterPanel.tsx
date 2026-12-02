import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  AVAILABILITY_OPTIONS,
  CATEGORIES,
  DISTANCE_OPTIONS_METERS,
  RATING_OPTIONS,
  type AvailabilityFilter,
  type PlaceCategory,
  type SortOption,
} from '../types/places';

interface FilterPanelProps {
  activeCategory: PlaceCategory;
  onSelectCategory: (category: PlaceCategory) => void;
  radiusMeters: number;
  onChangeRadius: (meters: number) => void;
  minRating: number;
  onChangeMinRating: (rating: number) => void;
  availabilityFilter: AvailabilityFilter;
  onChangeAvailability: (status: AvailabilityFilter) => void;
  sortBy: SortOption;
  onChangeSortBy: (sort: SortOption) => void;
  keywordFilter: string;
  onChangeKeyword: (value: string) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export function FilterPanel({
  activeCategory,
  onSelectCategory,
  radiusMeters,
  onChangeRadius,
  minRating,
  onChangeMinRating,
  availabilityFilter,
  onChangeAvailability,
  sortBy,
  onChangeSortBy,
  keywordFilter,
  onChangeKeyword,
  onResetFilters,
  hasActiveFilters,
}: FilterPanelProps) {
  return (
    <div className="space-y-3.5 pt-3">
      {/* Mobile-only category switcher (mirrors desktop TopBar nav) */}
      <div className="md:hidden">
        <div
          role="tablist"
          aria-label="Place categories"
          className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {CATEGORIES.map((cat) => {
            const active = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.id)}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Distance radius segmented control */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-slate-600">Max distance</span>
          <span className="text-xs font-mono tabular-nums text-slate-900 font-medium">
            {radiusMeters >= 1000 ? `${radiusMeters / 1000} km` : `${radiusMeters} m`}
          </span>
        </div>
        <div
          role="group"
          aria-label="Maximum distance"
          className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {DISTANCE_OPTIONS_METERS.map((meters) => {
            const active = radiusMeters === meters;
            return (
              <button
                key={meters}
                type="button"
                onClick={() => onChangeRadius(meters)}
                aria-pressed={active}
                className={`py-1.5 px-2 text-xs font-mono tabular-nums font-medium rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {meters / 1000} km
              </button>
            );
          })}
        </div>
      </div>

      {/* Rating & Availability row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1.5">
            Minimum rating
          </span>
          <div
            role="group"
            aria-label="Minimum rating"
            className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {RATING_OPTIONS.map((opt) => {
              const active = minRating === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeMinRating(opt.value)}
                  aria-pressed={active}
                  className={`py-1.5 px-1.5 text-xs font-medium tabular-nums rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1.5">
            Availability status
          </span>
          <div
            role="group"
            aria-label="Availability status"
            className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {AVAILABILITY_OPTIONS.map((opt) => {
              const active = availabilityFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeAvailability(opt.value)}
                  aria-pressed={active}
                  title={opt.label}
                  className={`py-1.5 px-1 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.value === 'open'
                    ? 'Open'
                    : opt.value === 'operational'
                      ? 'Active'
                      : opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Refine name + Sort + Reset */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <SlidersHorizontal
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={keywordFilter}
            onChange={(e) => onChangeKeyword(e.target.value)}
            placeholder="Filter results by name or street..."
            aria-label="Filter results by name or street"
            className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none transition-colors"
          />
        </div>

        <label htmlFor="sort-select" className="sr-only">
          Sort results by
        </label>
        <select
          id="sort-select"
          value={sortBy}
          onChange={(e) => onChangeSortBy(e.target.value as SortOption)}
          className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-slate-900 focus:outline-none cursor-pointer shrink-0"
        >
          <option value="distance">Sort: Nearest</option>
          <option value="rating">Sort: Highest rated</option>
          <option value="reviews">Sort: Most reviewed</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            title="Reset filters"
            className="h-9 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
}

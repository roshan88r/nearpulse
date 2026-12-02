import { Crosshair } from 'lucide-react';
import { CATEGORIES, type PlaceCategory } from '../types/places';

interface TopBarProps {
  activeCategory: PlaceCategory;
  onSelectCategory: (category: PlaceCategory) => void;
  onUseMyLocation: () => void;
  isLocating: boolean;
}

export function TopBar({
  activeCategory,
  onSelectCategory,
  onUseMyLocation,
  isLocating,
}: TopBarProps) {
  return (
    <header className="h-14 md:h-16 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between gap-8 shrink-0 z-30">
      {/* Zone 1: Single-element brand wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectCategory('hospital');
        }}
        className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 rounded"
      >
        NearPulse
      </a>

      {/* Zone 2: 4 clean single-line text navigation links */}
      <nav
        aria-label="Place categories"
        className="hidden md:flex items-center gap-7 text-sm font-medium"
      >
        {CATEGORIES.map((cat) => {
          const isActive = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-5 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 ${
                isActive
                  ? 'text-slate-950 font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {cat.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onUseMyLocation}
          disabled={isLocating}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isLocating ? 'Locating...' : 'Use My Location'}</span>
        </button>
      </div>
    </header>
  );
}

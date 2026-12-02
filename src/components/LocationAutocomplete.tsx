import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Search, X } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import type { LatLngLiteral } from '../types/places';
import { reportQuotaExceededIfApplicable } from '../utils/geo';

interface LocationAutocompleteProps {
  currentLocationLabel: string;
  searchCenter: LatLngLiteral;
  onSelectLocation: (
    coords: LatLngLiteral,
    label: string,
    viewport?: google.maps.LatLngBounds | null
  ) => void;
}

export function LocationAutocomplete({
  currentLocationLabel,
  searchCenter,
  onSelectLocation,
}: LocationAutocompleteProps) {
  const placesLib = useMapsLibrary('places');
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const { suggestions, isLoading, resetSession } = useAutocompleteSuggestions(
    inputValue,
    searchCenter
  );

  useEffect(() => {
    setHighlightedIndex(-1);
  }, [suggestions]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleChooseSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['location', 'viewport', 'formattedAddress', 'displayName'],
        });

        if (place.location) {
          const coords: LatLngLiteral = {
            lat: place.location.lat(),
            lng: place.location.lng(),
          };
          const label =
            place.displayName ||
            place.formattedAddress ||
            suggestion.placePrediction.text.text;
          onSelectLocation(coords, label, place.viewport ?? null);
        }
        setInputValue('');
        setIsOpen(false);
        resetSession();
      } catch (err) {
        reportQuotaExceededIfApplicable(err);
      }
    },
    [placesLib, onSelectLocation, resetSession]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0) {
      e.preventDefault();
      void handleChooseSuggestion(suggestions[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor="location-search-input" className="sr-only">
        Search area or address
      </label>
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id="location-search-input"
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={`Near ${currentLocationLabel} — change area...`}
          autoComplete="off"
          className="w-full h-10 pl-10 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-slate-900 focus:outline-none transition-colors duration-150"
        />
        {inputValue && (
          <button
            type="button"
            onClick={() => {
              setInputValue('');
              resetSession();
            }}
            aria-label="Clear location search"
            className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && inputValue.trim().length >= 2 && (
        <div
          role="listbox"
          aria-label="Location suggestions"
          className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-40"
        >
          {isLoading ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-500">Searching locations...</div>
          ) : suggestions.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-500">
              No matching locations found
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {suggestions.map((suggestion, idx) => {
                const mainText =
                  suggestion.placePrediction?.mainText?.text ||
                  suggestion.placePrediction?.text.text ||
                  '';
                const secondaryText = suggestion.placePrediction?.secondaryText?.text || '';
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={suggestion.placePrediction?.placeId ?? idx}>
                    <button
                      type="button"
                      onClick={() => void handleChooseSuggestion(suggestion)}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                        isHighlighted ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <MapPin
                        className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-900 truncate">
                          {mainText}
                        </span>
                        {secondaryText && (
                          <span className="block text-xs text-slate-500 truncate">
                            {secondaryText}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

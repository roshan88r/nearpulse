import { useState } from 'react';
import {
  ArrowLeft,
  Car,
  Clock,
  ExternalLink,
  Footprints,
  Globe,
  MapPin,
  Phone,
  Star,
  X,
} from 'lucide-react';
import {
  CATEGORY_BY_ID,
  type NearbyPlaceItem,
  type PlaceRichDetails,
  type RouteSummary,
  type TravelMode,
} from '../types/places';
import {
  formatDistance,
  formatDurationMillis,
  getAvailabilityDisplay,
} from '../utils/geo';

interface PlaceDetailPanelProps {
  place: NearbyPlaceItem;
  details: PlaceRichDetails | undefined;
  isLoadingDetails: boolean;
  activeRoute: RouteSummary | null;
  routeTravelMode: TravelMode;
  isLoadingRoute: boolean;
  routeError: string | null;
  onBack: () => void;
  onComputeRoute: (place: NearbyPlaceItem, mode: TravelMode) => void;
  onClearRoute: () => void;
}

export function PlaceDetailPanel({
  place,
  details,
  isLoadingDetails,
  activeRoute,
  routeTravelMode,
  isLoadingRoute,
  routeError,
  onBack,
  onComputeRoute,
  onClearRoute,
}: PlaceDetailPanelProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [hoursExpanded, setHoursExpanded] = useState(false);

  const meta = CATEGORY_BY_ID[place.category];
  const availability = getAvailabilityDisplay(place.availability);
  const isRouteForThisPlace = activeRoute?.destinationId === place.id;
  const googleMapsUrl = details?.googleMapsURI || place.googleMapsURI;

  return (
    <div className="flex flex-col h-full min-h-0 bg-white">
      {/* Sub-header back bar */}
      <div className="px-4 md:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to {meta.label.toLowerCase()}</span>
        </button>

        {googleMapsUrl && (
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto nearpulse-scroll">
        {/* Place photo or graceful fallback */}
        <div className="relative h-44 bg-slate-100 border-b border-slate-200 overflow-hidden">
          {details?.photoUrl && !imgFailed ? (
            <>
              <img
                src={details.photoUrl}
                alt={place.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
              {details.photoAttributions.length > 0 && (
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 py-2 text-[11px] text-white/90">
                  Photo by{' '}
                  {details.photoAttributions.map((attr, idx) => (
                    <span key={idx}>
                      {idx > 0 ? ', ' : ''}
                      {attr.uri ? (
                        <a
                          href={attr.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline hover:text-white"
                        >
                          {attr.displayName}
                        </a>
                      ) : (
                        attr.displayName
                      )}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-gradient-to-br from-slate-100 to-slate-200/70">
              <MapPin className="w-7 h-7 text-slate-400 mb-2" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-600">
                {place.primaryTypeDisplayName || meta.singular}
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5">
                {isLoadingDetails ? 'Loading place media...' : 'No storefront photo available'}
              </span>
            </div>
          )}
        </div>

        {/* Core Identity & Metrics */}
        <div className="px-4 md:px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-slate-950 leading-snug">
            {place.name}
          </h2>

          <div className="mt-2 flex items-center flex-wrap gap-x-2 gap-y-1 text-xs">
            <span className={`font-semibold ${availability.colorClass}`}>
              {availability.label}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {formatDistance(place.distanceMeters)} away
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            {place.rating !== null ? (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-900 font-medium">
                <Star
                  className="w-3.5 h-3.5 fill-amber-400 text-amber-500"
                  aria-hidden="true"
                />
                {place.rating.toFixed(1)}
                <span className="font-sans font-normal text-slate-500">
                  ({place.userRatingCount.toLocaleString()} reviews)
                </span>
              </span>
            ) : (
              <span className="text-slate-500">Unrated</span>
            )}
          </div>

          {details?.editorialSummary && (
            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              {details.editorialSummary}
            </p>
          )}

          {/* Directions via Routes API */}
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onComputeRoute(place, 'DRIVING')}
                disabled={isLoadingRoute}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isRouteForThisPlace && routeTravelMode === 'DRIVING'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <Car className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Drive route</span>
              </button>
              <button
                type="button"
                onClick={() => onComputeRoute(place, 'WALKING')}
                disabled={isLoadingRoute}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  isRouteForThisPlace && routeTravelMode === 'WALKING'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Walk route</span>
              </button>
              {isRouteForThisPlace && (
                <button
                  type="button"
                  onClick={onClearRoute}
                  aria-label="Clear route"
                  title="Clear route"
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isLoadingRoute && (
              <p className="mt-2.5 text-xs text-slate-500">Calculating route...</p>
            )}
            {routeError && (
              <p className="mt-2.5 text-xs text-rose-700">{routeError}</p>
            )}
            {isRouteForThisPlace && !isLoadingRoute && activeRoute && (
              <div className="mt-2.5 flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="text-slate-600">
                  {activeRoute.travelMode === 'DRIVING' ? 'Driving estimate' : 'Walking estimate'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-950">
                  {formatDurationMillis(activeRoute.durationMillis)} ·{' '}
                  {formatDistance(activeRoute.distanceMeters)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Contact & Address Information */}
        <div className="px-4 md:px-5 py-4 border-b border-slate-200 space-y-3 text-xs">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-slate-700 leading-relaxed">{place.address}</span>
          </div>

          {details?.phoneNumber && (
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <a
                href={`tel:${details.phoneNumber}`}
                className="font-mono tabular-nums text-slate-900 hover:underline"
              >
                {details.phoneNumber}
              </a>
            </div>
          )}

          {details?.websiteURI && (
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <a
                href={details.websiteURI}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-900 hover:underline truncate"
              >
                {details.websiteURI.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            </div>
          )}

          {/* Opening Hours */}
          {(details?.weekdayDescriptions.length || place.todayHours) && (
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setHoursExpanded((prev) => !prev)}
                  className="text-left text-slate-800 hover:text-slate-950 font-medium cursor-pointer"
                >
                  {place.todayHours || 'View weekly hours'}
                  {details && details.weekdayDescriptions.length > 0 && (
                    <span className="ml-2 text-slate-500 font-normal">
                      {hoursExpanded ? 'Hide schedule' : 'Full week'}
                    </span>
                  )}
                </button>
                {hoursExpanded && details && details.weekdayDescriptions.length > 0 && (
                  <ul className="mt-2 space-y-1 text-slate-600 font-mono text-[11px] tabular-nums">
                    {details.weekdayDescriptions.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Reviews with mandatory author attribution */}
        <div className="px-4 md:px-5 py-4">
          <h3 className="text-xs font-semibold text-slate-900 mb-3">Recent reviews</h3>
          {isLoadingDetails ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-3 bg-slate-200 rounded w-1/3" />
              <div className="h-3 bg-slate-100 rounded w-full" />
              <div className="h-3 bg-slate-100 rounded w-5/6" />
            </div>
          ) : details && details.reviews.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {details.reviews.map((rev, idx) => (
                <li key={idx} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    {rev.authorUri ? (
                      <a
                        href={rev.authorUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-slate-900 hover:underline truncate"
                      >
                        {rev.authorName}
                      </a>
                    ) : (
                      <span className="font-medium text-slate-900 truncate">
                        {rev.authorName}
                      </span>
                    )}
                    <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
                      {rev.rating !== null && (
                        <span className="font-mono tabular-nums text-slate-900 font-medium">
                          {rev.rating.toFixed(1)}★
                        </span>
                      )}
                      {rev.relativePublishTimeDescription && (
                        <span>{rev.relativePublishTimeDescription}</span>
                      )}
                    </div>
                  </div>
                  {rev.text && (
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-4">
                      {rev.text}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">
              No public reviews returned for this location.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

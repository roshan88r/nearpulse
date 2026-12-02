import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  CATEGORY_BY_ID,
  type AvailabilityStatus,
  type LatLngLiteral,
  type NearbyPlaceItem,
  type PlaceCategory,
  type PlacePhotoAttribution,
  type PlaceReviewItem,
  type PlaceRichDetails,
} from '../types/places';
import { computeDistanceMeters, reportQuotaExceededIfApplicable } from '../utils/geo';

const SEARCH_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'businessStatus',
  'regularOpeningHours',
  'utcOffsetMinutes',
  'googleMapsURI',
  'primaryTypeDisplayName',
];

const DETAIL_FIELDS = [
  'editorialSummary',
  'nationalPhoneNumber',
  'websiteURI',
  'regularOpeningHours',
  'photos',
  'reviews',
  'googleMapsURI',
];

function getTodayWeekdayHours(
  weekdayDescriptions?: string[] | null
): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
  // JS getDay(): 0=Sunday..6=Saturday; weekdayDescriptions starts on Monday (index 0)
  const jsDay = new Date().getDay();
  const mondayIndex = jsDay === 0 ? 6 : jsDay - 1;
  return weekdayDescriptions[mondayIndex] ?? weekdayDescriptions[0] ?? null;
}

async function resolveAvailability(place: google.maps.places.Place): Promise<AvailabilityStatus> {
  const biz = place.businessStatus ? String(place.businessStatus) : null;
  if (biz === 'CLOSED_PERMANENTLY') return 'permanently_closed';
  if (biz === 'CLOSED_TEMPORARILY') return 'temporarily_closed';

  if (typeof place.isOpen === 'function' && place.regularOpeningHours) {
    try {
      const openNow = await place.isOpen();
      if (openNow === true) return 'open';
      if (openNow === false) return 'closed';
    } catch {
      // Fall through to businessStatus check
    }
  }

  if (biz === 'OPERATIONAL') return 'operational';
  return 'unknown';
}

export interface UseNearbyPlacesResult {
  places: NearbyPlaceItem[];
  isLoading: boolean;
  error: string | null;
  detailsById: Record<string, PlaceRichDetails>;
  loadingDetailsId: string | null;
  fetchPlaceDetails: (placeId: string) => Promise<void>;
  refetch: () => void;
}

export function useNearbyPlaces(
  center: LatLngLiteral,
  category: PlaceCategory,
  radiusMeters: number
): UseNearbyPlacesResult {
  const placesLib = useMapsLibrary('places');
  const geometryLib = useMapsLibrary('geometry');

  const [places, setPlaces] = useState<NearbyPlaceItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailsById, setDetailsById] = useState<Record<string, PlaceRichDetails>>({});
  const [loadingDetailsId, setLoadingDetailsId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Store Place instances by ID using a plain object dictionary (no Map shadowing)
  const rawPlacesRef = useRef<Record<string, google.maps.places.Place>>({});
  const requestIdRef = useRef(0);

  const refetch = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!placesLib) return;

    const currentRequestId = ++requestIdRef.current;
    let cancelled = false;

    async function runSearch() {
      setIsLoading(true);
      setError(null);

      try {
        const { Place, SearchNearbyRankPreference } = placesLib!;
        const meta = CATEGORY_BY_ID[category];
        const clampedRadius = Math.min(Math.max(radiusMeters, 500), 50000);

        let returnedPlaces: google.maps.places.Place[] = [];

        if (meta.primaryType) {
          const nearbyRequest: google.maps.places.SearchNearbyRequest & {
            internalUsageAttributionIds?: string[];
          } = {
            fields: SEARCH_FIELDS,
            locationRestriction: {
              center,
              radius: clampedRadius,
            },
            includedPrimaryTypes: [meta.primaryType],
            maxResultCount: 20,
            rankPreference: SearchNearbyRankPreference.DISTANCE,
            internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
          };
          const response = await Place.searchNearby(nearbyRequest);
          returnedPlaces = response?.places ?? [];
        } else {
          // Blood banks do not have a dedicated Table A primaryType; use Place.searchByText
          // with circular locationBias and filter by exact distance below.
          const textRequest: google.maps.places.SearchByTextRequest & {
            internalUsageAttributionIds?: string[];
          } = {
            textQuery: meta.textQuery ?? 'blood bank',
            fields: SEARCH_FIELDS,
            locationBias: {
              center,
              radius: clampedRadius,
            },
            maxResultCount: 20,
            internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
          };
          const response = await Place.searchByText(textRequest);
          returnedPlaces = response?.places ?? [];
        }

        if (cancelled || currentRequestId !== requestIdRef.current) return;

        const nextRaw: Record<string, google.maps.places.Place> = {};
        const mapped = await Promise.all(
          returnedPlaces.map(async (place): Promise<NearbyPlaceItem | null> => {
            if (!place.id || !place.location) return null;
            const loc: LatLngLiteral = {
              lat: place.location.lat(),
              lng: place.location.lng(),
            };
            const distanceMeters = computeDistanceMeters(center, loc, geometryLib);
            const availability = await resolveAvailability(place);
            nextRaw[place.id] = place;

            return {
              id: place.id,
              category,
              name: place.displayName || 'Unnamed location',
              address: place.formattedAddress || 'Address unavailable',
              location: loc,
              distanceMeters,
              rating: typeof place.rating === 'number' ? place.rating : null,
              userRatingCount:
                typeof place.userRatingCount === 'number' ? place.userRatingCount : 0,
              availability,
              businessStatus: place.businessStatus ? String(place.businessStatus) : null,
              primaryTypeDisplayName: place.primaryTypeDisplayName || meta.singular,
              todayHours: getTodayWeekdayHours(place.regularOpeningHours?.weekdayDescriptions),
              googleMapsURI: place.googleMapsURI || null,
            };
          })
        );

        if (cancelled || currentRequestId !== requestIdRef.current) return;

        rawPlacesRef.current = nextRaw;
        const validPlaces = mapped
          .filter((item): item is NearbyPlaceItem => item !== null)
          .filter((item) => item.distanceMeters <= clampedRadius * 1.05);

        setPlaces(validPlaces);
      } catch (err) {
        if (cancelled || currentRequestId !== requestIdRef.current) return;
        const quotaHit = reportQuotaExceededIfApplicable(err);
        if (quotaHit) {
          setError('Search temporarily unavailable because the Maps API quota was reached.');
        } else {
          setError('Unable to load nearby places for this area. Please try again.');
        }
        setPlaces([]);
      } finally {
        if (!cancelled && currentRequestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    }

    void runSearch();

    return () => {
      cancelled = true;
    };
  }, [placesLib, geometryLib, center.lat, center.lng, category, radiusMeters, reloadTick]);

  const fetchPlaceDetails = useCallback(
    async (placeId: string) => {
      if (!placesLib || detailsById[placeId]) return;
      setLoadingDetailsId(placeId);

      try {
        let place = rawPlacesRef.current[placeId];
        if (!place) {
          place = new placesLib.Place({ id: placeId });
          rawPlacesRef.current[placeId] = place;
        }

        await place.fetchFields({ fields: DETAIL_FIELDS });

        let photoUrl: string | null = null;
        let photoAttributions: PlacePhotoAttribution[] = [];
        if (place.photos && place.photos.length > 0) {
          const firstPhoto = place.photos[0];
          photoUrl = firstPhoto.getURI({ maxWidth: 640, maxHeight: 360 });
          photoAttributions = (firstPhoto.authorAttributions ?? []).map((attr) => ({
            displayName: attr.displayName || 'Google Maps Contributor',
            uri: attr.uri || null,
          }));
        }

        const reviews: PlaceReviewItem[] = (place.reviews ?? []).slice(0, 3).map((rev) => ({
          rating: typeof rev.rating === 'number' ? rev.rating : null,
          text: rev.text || '',
          relativePublishTimeDescription: rev.relativePublishTimeDescription || null,
          authorName: rev.authorAttribution?.displayName || 'Google User',
          authorUri: rev.authorAttribution?.uri || null,
        }));

        const rich: PlaceRichDetails = {
          id: placeId,
          editorialSummary: place.editorialSummary || null,
          phoneNumber: place.nationalPhoneNumber || null,
          websiteURI: place.websiteURI || null,
          googleMapsURI: place.googleMapsURI || null,
          weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
          photoUrl,
          photoAttributions,
          reviews,
        };

        setDetailsById((prev) => ({ ...prev, [placeId]: rich }));
      } catch (err) {
        reportQuotaExceededIfApplicable(err);
      } finally {
        setLoadingDetailsId((current) => (current === placeId ? null : current));
      }
    },
    [placesLib, detailsById]
  );

  return {
    places,
    isLoading,
    error,
    detailsById,
    loadingDetailsId,
    fetchPlaceDetails,
    refetch,
  };
}

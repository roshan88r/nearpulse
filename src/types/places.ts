export type PlaceCategory = 'hospital' | 'blood_bank' | 'atm' | 'restaurant';

export type AvailabilityStatus =
  | 'open'
  | 'closed'
  | 'operational'
  | 'temporarily_closed'
  | 'permanently_closed'
  | 'unknown';

export type AvailabilityFilter = 'all' | 'open' | 'operational' | 'closed';

export type SortOption = 'distance' | 'rating' | 'reviews';

export type TravelMode = 'DRIVING' | 'WALKING';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface CategoryMeta {
  id: PlaceCategory;
  label: string;
  singular: string;
  markerBg: string;
  markerBorder: string;
  accentText: string;
  primaryType?: string;
  textQuery?: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'hospital',
    label: 'Hospitals',
    singular: 'Hospital',
    markerBg: '#DC2626',
    markerBorder: '#991B1B',
    accentText: 'text-red-700',
    primaryType: 'hospital',
  },
  {
    id: 'blood_bank',
    label: 'Blood Banks',
    singular: 'Blood Bank',
    markerBg: '#BE123C',
    markerBorder: '#881337',
    accentText: 'text-rose-700',
    textQuery: 'blood bank OR blood donation center',
  },
  {
    id: 'atm',
    label: 'ATMs',
    singular: 'ATM',
    markerBg: '#1D4ED8',
    markerBorder: '#1E3A8A',
    accentText: 'text-blue-700',
    primaryType: 'atm',
  },
  {
    id: 'restaurant',
    label: 'Restaurants',
    singular: 'Restaurant',
    markerBg: '#047857',
    markerBorder: '#064E3B',
    accentText: 'text-emerald-700',
    primaryType: 'restaurant',
  },
];

export const CATEGORY_BY_ID: Record<PlaceCategory, CategoryMeta> = {
  hospital: CATEGORIES[0],
  blood_bank: CATEGORIES[1],
  atm: CATEGORIES[2],
  restaurant: CATEGORIES[3],
};

export const DISTANCE_OPTIONS_METERS = [1000, 3000, 5000, 10000, 25000] as const;

export const RATING_OPTIONS = [
  { value: 0, label: 'Any' },
  { value: 3.5, label: '3.5+' },
  { value: 4.0, label: '4.0+' },
  { value: 4.5, label: '4.5+' },
] as const;

export const AVAILABILITY_OPTIONS: { value: AvailabilityFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open now' },
  { value: 'operational', label: 'Operational' },
  { value: 'closed', label: 'Closed' },
];

export interface NearbyPlaceItem {
  id: string;
  category: PlaceCategory;
  name: string;
  address: string;
  location: LatLngLiteral;
  distanceMeters: number;
  rating: number | null;
  userRatingCount: number;
  availability: AvailabilityStatus;
  businessStatus: string | null;
  primaryTypeDisplayName: string | null;
  todayHours: string | null;
  googleMapsURI: string | null;
}

export interface PlacePhotoAttribution {
  displayName: string;
  uri: string | null;
}

export interface PlaceReviewItem {
  rating: number | null;
  text: string;
  relativePublishTimeDescription: string | null;
  authorName: string;
  authorUri: string | null;
}

export interface PlaceRichDetails {
  id: string;
  editorialSummary: string | null;
  phoneNumber: string | null;
  websiteURI: string | null;
  googleMapsURI: string | null;
  weekdayDescriptions: string[];
  photoUrl: string | null;
  photoAttributions: PlacePhotoAttribution[];
  reviews: PlaceReviewItem[];
}

export interface RouteSummary {
  destinationId: string;
  destinationName: string;
  travelMode: TravelMode;
  distanceMeters: number;
  durationMillis: number;
}

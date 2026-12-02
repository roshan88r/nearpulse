import type { AvailabilityStatus, LatLngLiteral } from '../types/places';

const EARTH_RADIUS_METERS = 6371000;

export function haversineDistanceMeters(a: LatLngLiteral, b: LatLngLiteral): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeDistanceMeters(
  a: LatLngLiteral,
  b: LatLngLiteral,
  geometryLib: google.maps.GeometryLibrary | null
): number {
  if (geometryLib?.spherical && typeof google !== 'undefined' && google.maps?.LatLng) {
    try {
      return geometryLib.spherical.computeDistanceBetween(
        new google.maps.LatLng(a.lat, a.lng),
        new google.maps.LatLng(b.lat, b.lng)
      );
    } catch {
      // Fallback to haversine if LatLng construction fails
    }
  }
  return haversineDistanceMeters(a, b);
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  if (meters < 10000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${Math.round(meters / 1000)} km`;
}

export function formatDurationMillis(millis: number): string {
  if (!Number.isFinite(millis) || millis <= 0) return '—';
  const totalMinutes = Math.max(1, Math.round(millis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function getAvailabilityDisplay(status: AvailabilityStatus): {
  label: string;
  shortLabel: string;
  colorClass: string;
} {
  switch (status) {
    case 'open':
      return {
        label: 'Open now',
        shortLabel: 'Open now',
        colorClass: 'text-emerald-700',
      };
    case 'closed':
      return {
        label: 'Closed now',
        shortLabel: 'Closed',
        colorClass: 'text-rose-700',
      };
    case 'operational':
      return {
        label: 'Operational (hours unlisted)',
        shortLabel: 'Operational',
        colorClass: 'text-slate-600',
      };
    case 'temporarily_closed':
      return {
        label: 'Temporarily closed',
        shortLabel: 'Temp. closed',
        colorClass: 'text-amber-700',
      };
    case 'permanently_closed':
      return {
        label: 'Permanently closed',
        shortLabel: 'Closed permanently',
        colorClass: 'text-rose-800',
      };
    default:
      return {
        label: 'Status unavailable',
        shortLabel: 'Unverified',
        colorClass: 'text-slate-500',
      };
  }
}

/**
 * Checks whether an API error represents a Google Maps Platform quota exhaustion
 * (Tier 2 quota defense without false positives for empty searches or network blips).
 */
export function isQuotaError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { status?: string | number; code?: string | number; message?: string };
  if (errObj.status === 429 || errObj.code === 429) return true;
  const combined = `${String(errObj.status ?? '')} ${String(errObj.code ?? '')} ${String(
    errObj.message ?? error
  )}`.toUpperCase();
  return (
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('OVER_QUERY_LIMIT') ||
    combined.includes('QUOTA_EXCEEDED') ||
    combined.includes('OVERQUOTAMAPERROR') ||
    combined.includes('QUOTAEXCEEDEDERROR') ||
    combined.includes('429')
  );
}

export function reportQuotaExceededIfApplicable(error: unknown): boolean {
  if (isQuotaError(error)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

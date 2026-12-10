export const RESOURCE_META = [
  { key: 'Emergency Department', icon: '🚨' },
  { key: 'ICU', icon: '🏥' },
  { key: 'Ambulance Services', icon: '🚑' },
  { key: 'Blood Bank', icon: '🩸' },
  { key: 'Pharmacy', icon: '💊' },
];

export const ACCESSIBILITY_META = [
  { key: 'wheelchair_access', label: 'Wheelchair access' },
  { key: 'ramp', label: 'Ramp entrance' },
  { key: 'accessible_washroom', label: 'Accessible washroom' },
  { key: 'lift', label: 'Lift / Elevator' },
  { key: 'braille_signage', label: 'Braille or tactile signage' },
  { key: 'sign_language', label: 'Sign-language support' },
  { key: 'stretcher_lift_ambulance', label: 'Ambulance with stretcher lift' },
];

export const STATUS_OPTIONS = [
  'Accepting emergencies',
  'Busy',
  'Diverting',
  'Closed',
];

export function formatTimeAgo(isoString) {
  if (!isoString) return 'Unknown';
  const diffMs = Date.now() - Date.parse(isoString);
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `Updated ${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Updated ${days}d ago`;
}

export function buildDirectionsUrl(lat, lng, provider = 'osm') {
  if (provider === 'google') {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  return `https://www.openstreetmap.org/directions?to=${lat}%2C${lng}`;
}

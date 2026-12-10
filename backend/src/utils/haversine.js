const EARTH_RADIUS_KM = 6371;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two coordinates using Haversine formula.
 * @param {number} lat1
 * @param {number} lng1
 * @param {number} lat2
 * @param {number} lng2
 * @returns {number} Distance in km rounded to 2 decimal places
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * Evaluates whether a hospital is currently open in IST (UTC+05:30).
 * Returns null if neither 24x7 nor opening_hours are listed.
 * @param {object} hospital
 * @param {Date} [now]
 * @returns {boolean|null}
 */
export function isHospitalOpenNow(hospital, now = new Date()) {
  if (!hospital || hospital.status === 'Closed') {
    return false;
  }
  if (hospital.open_24x7 === 1 || hospital.open_24x7 === true) {
    return true;
  }
  if (!hospital.opening_hours_json) {
    return null;
  }

  let hours;
  try {
    hours =
      typeof hospital.opening_hours_json === 'string'
        ? JSON.parse(hospital.opening_hours_json)
        : hospital.opening_hours_json;
  } catch {
    return null;
  }

  if (!hours || Object.keys(hours).length === 0) {
    return null;
  }

  const istMillis = now.getTime() + 5.5 * 60 * 60 * 1000;
  const istDate = new Date(istMillis);
  const dayKey = DAY_KEYS[istDate.getUTCDay()];
  const slot = hours[dayKey];
  if (!slot || slot.closed || !slot.open || !slot.close) {
    return false;
  }

  const currentMinutes = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
  const [openH, openM] = slot.open.split(':').map(Number);
  const [closeH, closeM] = slot.close.split(':').map(Number);
  const openMinutes = openH * 60 + openM;
  const closeMinutes = closeH * 60 + closeM;

  if (closeMinutes >= openMinutes) {
    return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
  }
  return currentMinutes >= openMinutes || currentMinutes <= closeMinutes;
}

/**
 * Checks whether a live admin-updated ISO timestamp is older than 6 hours.
 * Returns false if no live admin timestamp exists (scraped records use verified_on).
 * @param {string|null} isoTimestamp
 * @param {number} [hoursThreshold=6]
 * @returns {boolean}
 */
export function isStaleTimestamp(isoTimestamp, hoursThreshold = 6) {
  if (!isoTimestamp) return false;
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return false;
  const ageMs = Date.now() - parsed;
  return ageMs > hoursThreshold * 60 * 60 * 1000;
}

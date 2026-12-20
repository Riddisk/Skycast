/**
 * SkyCast Storage Module
 * Manages LocalStorage persistence for recent searches, unit preference,
 * and last viewed city with safe error handling.
 */

const KEYS = {
  RECENT_SEARCHES: 'skycast_recent_searches',
  UNIT: 'skycast_unit_preference',
  LAST_LOCATION: 'skycast_last_location',
};

const MAX_RECENT_ITEMS = 6;

/**
 * Safely read and parse JSON from LocalStorage.
 * @param {string} key
 * @param {*} fallback
 * @returns {*}
 */
function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Safely serialize and write data to LocalStorage.
 * @param {string} key
 * @param {*} value
 */
function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private mode storage errors
  }
}

/**
 * Retrieve saved recent searches.
 * @returns {Array<object>}
 */
export function getRecentSearches() {
  const list = readStorage(KEYS.RECENT_SEARCHES, []);
  return Array.isArray(list) ? list : [];
}

/**
 * Save a city to recent searches (deduplicated, newest first).
 * @param {object} city
 * @returns {Array<object>}
 */
export function saveRecentSearch(city) {
  if (!city || !city.name || !Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) {
    return getRecentSearches();
  }

  const normalized = {
    name: city.name,
    country: city.country || '',
    admin1: city.admin1 || '',
    latitude: Number(city.latitude),
    longitude: Number(city.longitude),
  };

  const existing = getRecentSearches().filter(
    (item) =>
      !(
        item.name.toLowerCase() === normalized.name.toLowerCase() &&
        (item.country || '').toLowerCase() === normalized.country.toLowerCase()
      )
  );

  const updated = [normalized, ...existing].slice(0, MAX_RECENT_ITEMS);
  writeStorage(KEYS.RECENT_SEARCHES, updated);
  return updated;
}

/**
 * Remove a single city from recent searches by index.
 * @param {number} index
 * @returns {Array<object>}
 */
export function removeRecentSearch(index) {
  const existing = getRecentSearches();
  const updated = existing.filter((_, i) => i !== index);
  writeStorage(KEYS.RECENT_SEARCHES, updated);
  return updated;
}

/**
 * Clear all recent searches.
 * @returns {Array<object>}
 */
export function clearRecentSearches() {
  writeStorage(KEYS.RECENT_SEARCHES, []);
  return [];
}

/**
 * Get saved temperature unit ('C' or 'F').
 * @returns {'C'|'F'}
 */
export function getUnitPreference() {
  const unit = readStorage(KEYS.UNIT, 'C');
  return unit === 'F' ? 'F' : 'C';
}

/**
 * Save temperature unit preference ('C' or 'F').
 * @param {'C'|'F'} unit
 */
export function saveUnitPreference(unit) {
  writeStorage(KEYS.UNIT, unit === 'F' ? 'F' : 'C');
}

/**
 * Get last viewed city object.
 * @returns {object|null}
 */
export function getLastLocation() {
  const loc = readStorage(KEYS.LAST_LOCATION, null);
  if (loc && Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude)) {
    return loc;
  }
  return null;
}

/**
 * Save last viewed city object.
 * @param {object} city
 */
export function saveLastLocation(city) {
  if (city && Number.isFinite(city.latitude) && Number.isFinite(city.longitude)) {
    writeStorage(KEYS.LAST_LOCATION, city);
  }
}

/**
 * SkyCast API Module
 * Handles Open-Meteo Geocoding, Open-Meteo Weather Forecast,
 * and reverse geocoding with response validation and AbortController support.
 */

const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const REVERSE_GEOCODE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

/**
 * Search for cities by name using Open-Meteo Geocoding API.
 * @param {string} query
 * @param {object} [options]
 * @param {number} [options.count=6]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<Array<object>>}
 */
export async function searchCities(query, { count = 6, signal } = {}) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const params = new URLSearchParams({
    name: trimmed,
    count: String(count),
    language: 'en',
    format: 'json',
  });

  const response = await fetch(`${GEOCODING_API_URL}?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`Geocoding service returned status ${response.status}`);
  }

  const data = await response.json();
  if (!data || !Array.isArray(data.results)) {
    return [];
  }

  return data.results
    .filter((item) => typeof item.latitude === 'number' && typeof item.longitude === 'number')
    .map((item) => ({
      id: item.id ?? `${item.latitude}_${item.longitude}`,
      name: item.name || trimmed,
      country: item.country || '',
      admin1: item.admin1 || '',
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone || 'auto',
    }));
}

/**
 * Reverse geocode coordinates into a readable city/country object.
 * Falls back gracefully if the reverse geocoding endpoint is unavailable.
 * @param {number} latitude
 * @param {number} longitude
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<object>}
 */
export async function reverseGeocode(latitude, longitude, { signal } = {}) {
  const fallback = {
    name: 'Current Location',
    country: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
    admin1: '',
    latitude,
    longitude,
  };

  try {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      localityLanguage: 'en',
    });
    const response = await fetch(`${REVERSE_GEOCODE_URL}?${params.toString()}`, { signal });
    if (!response.ok) {
      return fallback;
    }

    const data = await response.json();
    const cityName =
      data.city ||
      data.locality ||
      data.principalSubdivision ||
      fallback.name;
    const countryName = data.countryName || '';
    const admin1 = data.principalSubdivision && data.principalSubdivision !== cityName
      ? data.principalSubdivision
      : '';

    return {
      name: cityName,
      country: countryName || fallback.country,
      admin1,
      latitude,
      longitude,
    };
  } catch {
    return fallback;
  }
}

/**
 * Fetch live weather, 24h+ hourly forecast, and 7-day daily forecast from Open-Meteo.
 * @param {number} latitude
 * @param {number} longitude
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<object>}
 */
export async function fetchWeatherData(latitude, longitude, { signal } = {}) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('Invalid geographic coordinates provided.');
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'surface_pressure',
      'pressure_msl',
      'wind_speed_10m',
      'wind_direction_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'visibility',
      'uv_index',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_probability_max',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
  });

  const response = await fetch(`${WEATHER_API_URL}?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`Weather service returned status ${response.status}`);
  }

  const data = await response.json();
  if (!isValidWeatherResponse(data)) {
    throw new Error('Received incomplete weather data from the server.');
  }

  return data;
}

/**
 * Validate required fields in the Open-Meteo forecast response.
 * @param {unknown} data
 * @returns {boolean}
 */
function isValidWeatherResponse(data) {
  if (!data || typeof data !== 'object') return false;
  const { current, hourly, daily } = data;
  if (!current || typeof current.temperature_2m !== 'number') return false;
  if (!hourly || !Array.isArray(hourly.time) || !Array.isArray(hourly.temperature_2m)) return false;
  if (!daily || !Array.isArray(daily.time) || !Array.isArray(daily.temperature_2m_max)) return false;
  return true;
}

/**
 * Map WMO Weather Interpretation Codes to human-readable labels,
 * local SVG icon paths, and dynamic CSS theme classes.
 * @param {number} code
 * @param {number|boolean} [isDay=1]
 * @returns {{ label: string, icon: string, theme: string }}
 */
export function getWeatherMeta(code, isDay = 1) {
  const day = Boolean(isDay);

  if (code === 0) {
    return {
      label: day ? 'Clear Sky' : 'Clear Night',
      icon: day ? './assets/icons/clear-day.svg' : './assets/icons/clear-night.svg',
      theme: day ? 'theme-clear-day' : 'theme-clear-night',
    };
  }

  if (code === 1 || code === 2) {
    return {
      label: code === 1 ? 'Mainly Clear' : 'Partly Cloudy',
      icon: day ? './assets/icons/partly-cloudy-day.svg' : './assets/icons/partly-cloudy-night.svg',
      theme: day ? 'theme-clear-day' : 'theme-cloudy',
    };
  }

  if (code === 3) {
    return {
      label: 'Overcast',
      icon: './assets/icons/cloudy.svg',
      theme: 'theme-cloudy',
    };
  }

  if (code === 45 || code === 48) {
    return {
      label: code === 48 ? 'Rime Fog' : 'Foggy',
      icon: './assets/icons/fog.svg',
      theme: 'theme-fog',
    };
  }

  if (code >= 51 && code <= 57) {
    return {
      label: code >= 56 ? 'Freezing Drizzle' : 'Drizzle',
      icon: './assets/icons/drizzle.svg',
      theme: 'theme-rain',
    };
  }

  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    const labelMap = {
      61: 'Light Rain',
      63: 'Moderate Rain',
      65: 'Heavy Rain',
      66: 'Freezing Rain',
      67: 'Heavy Freezing Rain',
      80: 'Light Showers',
      81: 'Rain Showers',
      82: 'Violent Showers',
    };
    return {
      label: labelMap[code] || 'Rainy',
      icon: './assets/icons/rain.svg',
      theme: 'theme-rain',
    };
  }

  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      label: code === 77 ? 'Snow Grains' : 'Snowfall',
      icon: './assets/icons/snow.svg',
      theme: 'theme-snow',
    };
  }

  if (code >= 95 && code <= 99) {
    return {
      label: code >= 96 ? 'Thunderstorm & Hail' : 'Thunderstorm',
      icon: './assets/icons/thunderstorm.svg',
      theme: 'theme-storm',
    };
  }

  return {
    label: 'Cloudy',
    icon: './assets/icons/cloudy.svg',
    theme: 'theme-cloudy',
  };
}

/**
 * SkyCast Main Application Controller
 * Coordinates state, user interactions, geolocation, autocomplete, and API calls.
 */

import { searchCities, reverseGeocode, fetchWeatherData } from './api.js';
import {
  getRecentSearches,
  saveRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
  getUnitPreference,
  saveUnitPreference,
  getLastLocation,
  saveLastLocation,
} from './storage.js';
import {
  setViewState,
  showErrorState,
  showStatusBanner,
  updateUnitButtons,
  renderAutocomplete,
  hideAutocomplete,
  renderRecentSearches,
  renderWeatherDashboard,
} from './ui.js';

const DEFAULT_CITY = {
  name: 'London',
  country: 'United Kingdom',
  admin1: 'England',
  latitude: 51.5072,
  longitude: -0.1276,
};

const state = {
  unit: getUnitPreference(),
  currentLocation: null,
  weatherData: null,
  suggestions: [],
  activeSuggestionIndex: -1,
  lastFailedAction: null,
};

let autocompleteTimer = null;
let autocompleteAbort = null;
let weatherAbort = null;

// DOM References
const cityInput = document.getElementById('city-input');
const clearInputBtn = document.getElementById('clear-input-btn');
const searchForm = document.getElementById('search-form');
const locationBtn = document.getElementById('location-btn');
const unitBtnC = document.getElementById('unit-c');
const unitBtnF = document.getElementById('unit-f');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const retryBtn = document.getElementById('retry-btn');
const fallbackCityBtn = document.getElementById('fallback-city-btn');
const hourlyList = document.getElementById('hourly-list');
const hourlyPrevBtn = document.getElementById('hourly-prev-btn');
const hourlyNextBtn = document.getElementById('hourly-next-btn');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mainNav = document.getElementById('main-nav');

/**
 * Initialize application on DOM ready.
 */
function init() {
  document.getElementById('footer-year').textContent = String(new Date().getFullYear());
  updateUnitButtons(state.unit);
  refreshRecentSearchesUI();
  bindEvents();

  const savedLocation = getLastLocation() || DEFAULT_CITY;
  loadWeatherForLocation(savedLocation, { saveHistory: false });
}

/**
 * Bind all UI event listeners.
 */
function bindEvents() {
  // Search form submit
  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.activeSuggestionIndex >= 0 && state.suggestions[state.activeSuggestionIndex]) {
      selectSuggestion(state.suggestions[state.activeSuggestionIndex]);
      return;
    }

    const query = cityInput.value.trim();
    if (!query) {
      showStatusBanner('Please enter a city name to search.', 'warning');
      cityInput.focus();
      return;
    }

    hideAutocomplete();
    await handleCitySearch(query);
  });

  // Autocomplete input with debounce
  cityInput.addEventListener('input', () => {
    const query = cityInput.value.trim();
    clearInputBtn.classList.toggle('hidden', query.length === 0);
    showStatusBanner('');

    clearTimeout(autocompleteTimer);
    if (query.length < 2) {
      state.suggestions = [];
      state.activeSuggestionIndex = -1;
      hideAutocomplete();
      return;
    }

    autocompleteTimer = setTimeout(() => fetchSuggestions(query), 280);
  });

  // Keyboard navigation for autocomplete
  cityInput.addEventListener('keydown', (e) => {
    if (state.suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.activeSuggestionIndex = (state.activeSuggestionIndex + 1) % state.suggestions.length;
      renderAutocomplete(state.suggestions, state.activeSuggestionIndex, selectSuggestion);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.activeSuggestionIndex =
        (state.activeSuggestionIndex - 1 + state.suggestions.length) % state.suggestions.length;
      renderAutocomplete(state.suggestions, state.activeSuggestionIndex, selectSuggestion);
    } else if (e.key === 'Escape') {
      hideAutocomplete();
    }
  });

  // Close autocomplete on outside click
  document.addEventListener('click', (e) => {
    if (!searchForm.contains(e.target)) {
      hideAutocomplete();
    }
  });

  // Clear search input
  clearInputBtn.addEventListener('click', () => {
    cityInput.value = '';
    clearInputBtn.classList.add('hidden');
    state.suggestions = [];
    state.activeSuggestionIndex = -1;
    hideAutocomplete();
    cityInput.focus();
  });

  // Unit toggle
  unitBtnC.addEventListener('click', () => setUnit('C'));
  unitBtnF.addEventListener('click', () => setUnit('F'));

  // Geolocation button
  locationBtn.addEventListener('click', handleGeolocation);

  // Clear all recent searches
  clearHistoryBtn.addEventListener('click', () => {
    clearRecentSearches();
    refreshRecentSearchesUI();
  });

  // Error recovery buttons
  retryBtn.addEventListener('click', () => {
    if (typeof state.lastFailedAction === 'function') {
      state.lastFailedAction();
    } else {
      loadWeatherForLocation(DEFAULT_CITY, { saveHistory: false });
    }
  });

  fallbackCityBtn.addEventListener('click', () => {
    loadWeatherForLocation(DEFAULT_CITY, { saveHistory: true });
  });

  // Hourly horizontal scroll buttons
  hourlyPrevBtn.addEventListener('click', () => {
    hourlyList.scrollBy({ left: -340, behavior: 'smooth' });
  });

  hourlyNextBtn.addEventListener('click', () => {
    hourlyList.scrollBy({ left: 340, behavior: 'smooth' });
  });

  // Mobile navigation toggle
  mobileMenuBtn.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('is-open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  });

  mainNav.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      mainNav.classList.remove('is-open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    });
  });
}

/**
 * Fetch autocomplete suggestions for the search input.
 * @param {string} query
 */
async function fetchSuggestions(query) {
  if (autocompleteAbort) {
    autocompleteAbort.abort();
  }
  autocompleteAbort = new AbortController();

  try {
    const results = await searchCities(query, { count: 6, signal: autocompleteAbort.signal });
    state.suggestions = results;
    state.activeSuggestionIndex = -1;
    renderAutocomplete(results, -1, selectSuggestion);
  } catch (err) {
    if (err.name !== 'AbortError') {
      hideAutocomplete();
    }
  }
}

/**
 * Handle selecting a city from autocomplete suggestions.
 * @param {object} city
 */
function selectSuggestion(city) {
  cityInput.value = city.country ? `${city.name}, ${city.country}` : city.name;
  clearInputBtn.classList.remove('hidden');
  state.suggestions = [];
  state.activeSuggestionIndex = -1;
  hideAutocomplete();
  loadWeatherForLocation(city, { saveHistory: true });
}

/**
 * Search for a city by text query and load its weather.
 * @param {string} query
 */
async function handleCitySearch(query) {
  state.lastFailedAction = () => handleCitySearch(query);
  setViewState('loading');
  showStatusBanner('');

  try {
    const results = await searchCities(query, { count: 1 });
    if (!results || results.length === 0) {
      showErrorState(
        'City Not Found',
        `No matching location was found for "${query}". Try checking the spelling or searching a nearby major city.`
      );
      return;
    }

    const city = results[0];
    await loadWeatherForLocation(city, { saveHistory: true });
  } catch (err) {
    if (err.name === 'AbortError') return;
    showErrorState(
      'Search Failed',
      'Unable to reach the geocoding service. Please check your internet connection and try again.'
    );
  }
}

/**
 * Fetch weather data for a location object and render the dashboard.
 * @param {object} location
 * @param {object} [options]
 * @param {boolean} [options.saveHistory=true]
 */
async function loadWeatherForLocation(location, { saveHistory = true } = {}) {
  if (weatherAbort) {
    weatherAbort.abort();
  }
  weatherAbort = new AbortController();

  state.lastFailedAction = () => loadWeatherForLocation(location, { saveHistory });
  setViewState('loading');
  showStatusBanner('');

  try {
    const data = await fetchWeatherData(location.latitude, location.longitude, {
      signal: weatherAbort.signal,
    });

    state.currentLocation = location;
    state.weatherData = data;

    saveLastLocation(location);
    if (saveHistory) {
      saveRecentSearch(location);
      refreshRecentSearchesUI();
    }

    renderWeatherDashboard(location, data, state.unit);
  } catch (err) {
    if (err.name === 'AbortError') return;
    showErrorState(
      'Weather Unavailable',
      err.message || 'Could not fetch live weather data. Please try again.'
    );
  }
}

/**
 * Detect user's current position using Browser Geolocation API.
 */
function handleGeolocation() {
  if (!('geolocation' in navigator)) {
    showStatusBanner('Geolocation is not supported by your browser.', 'warning');
    return;
  }

  locationBtn.classList.add('is-loading');
  showStatusBanner('Detecting your current location...');

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      try {
        const location = await reverseGeocode(latitude, longitude);
        cityInput.value = location.name !== 'Current Location' ? location.name : '';
        clearInputBtn.classList.toggle('hidden', cityInput.value.length === 0);
        await loadWeatherForLocation(location, { saveHistory: true });
      } finally {
        locationBtn.classList.remove('is-loading');
      }
    },
    (error) => {
      locationBtn.classList.remove('is-loading');
      let message = 'Unable to retrieve your location.';
      if (error.code === error.PERMISSION_DENIED) {
        message = 'Location access was denied. Please enable location permissions or search for a city manually.';
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        message = 'Location information is currently unavailable.';
      } else if (error.code === error.TIMEOUT) {
        message = 'Location request timed out. Please try again.';
      }
      showStatusBanner(message, 'warning');
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
}

/**
 * Switch temperature unit ('C' | 'F') and re-render without refetching.
 * @param {'C'|'F'} newUnit
 */
function setUnit(newUnit) {
  if (state.unit === newUnit) return;
  state.unit = newUnit;
  saveUnitPreference(newUnit);
  updateUnitButtons(newUnit);

  if (state.currentLocation && state.weatherData) {
    renderWeatherDashboard(state.currentLocation, state.weatherData, state.unit);
  }
}

/**
 * Refresh recent search chips from LocalStorage.
 */
function refreshRecentSearchesUI() {
  const searches = getRecentSearches();
  renderRecentSearches(
    searches,
    (city) => {
      cityInput.value = city.country ? `${city.name}, ${city.country}` : city.name;
      clearInputBtn.classList.remove('hidden');
      loadWeatherForLocation(city, { saveHistory: true });
    },
    (index) => {
      removeRecentSearch(index);
      refreshRecentSearchesUI();
    }
  );
}

document.addEventListener('DOMContentLoaded', init);

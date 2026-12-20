/**
 * SkyCast UI Module
 * Responsible for safe DOM rendering, dynamic weather theming,
 * temperature unit formatting, and Chart.js analytics visualizations.
 */

import { getWeatherMeta } from './api.js';

const THEME_CLASSES = [
  'theme-clear-day',
  'theme-clear-night',
  'theme-cloudy',
  'theme-rain',
  'theme-storm',
  'theme-snow',
  'theme-fog',
];

const chartInstances = {
  temp: null,
  rain: null,
  humidity: null,
};

/**
 * Convert Celsius to target unit ('C' or 'F').
 * @param {number} celsius
 * @param {'C'|'F'} unit
 * @returns {number}
 */
export function convertTemp(celsius, unit) {
  if (unit === 'F') {
    return (celsius * 9) / 5 + 32;
  }
  return celsius;
}

/**
 * Format temperature with rounded integer and unit symbol.
 * @param {number} celsius
 * @param {'C'|'F'} unit
 * @returns {string}
 */
export function formatTemp(celsius, unit) {
  return `${Math.round(convertTemp(celsius, unit))}°${unit}`;
}

/**
 * Format wind direction degrees into 8-point compass bearing.
 * @param {number} degrees
 * @returns {string}
 */
function formatWindDirection(degrees) {
  if (!Number.isFinite(degrees)) return '--';
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(((degrees % 360) / 45)) % 8;
  return directions[index];
}

/**
 * Extract 12-hour formatted time from an Open-Meteo local ISO string (YYYY-MM-DDTHH:MM).
 * @param {string} isoString
 * @returns {string}
 */
function formatLocalHour(isoString) {
  if (!isoString || typeof isoString !== 'string' || !isoString.includes('T')) return '--';
  const timePart = isoString.split('T')[1];
  const [hourStr, minStr] = timePart.split(':');
  const hour24 = Number(hourStr);
  const minute = Number(minStr || '0');
  if (!Number.isFinite(hour24)) return '--';

  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

/**
 * Format short hour label (e.g., "3 PM") from ISO string.
 * @param {string} isoString
 * @returns {string}
 */
function formatShortHour(isoString) {
  if (!isoString || !isoString.includes('T')) return '--';
  const hour24 = Number(isoString.split('T')[1].split(':')[0]);
  if (!Number.isFinite(hour24)) return '--';
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12} ${period}`;
}

/**
 * Format live date & time for the selected IANA timezone.
 * @param {string} timezone
 * @returns {string}
 */
function formatLocationDateTime(timezone) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'UTC',
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toLocaleString();
  }
}

/**
 * Format YYYY-MM-DD into { dayName, dateLabel }.
 * @param {string} dateStr
 * @param {number} index
 * @returns {{ dayName: string, dateLabel: string }}
 */
function formatForecastDay(dateStr, index) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayName =
    index === 0
      ? 'Today'
      : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(date);
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);

  return { dayName, dateLabel };
}

/**
 * Switch visible view state ('loading' | 'error' | 'empty' | 'dashboard').
 * @param {'loading'|'error'|'empty'|'dashboard'} state
 */
export function setViewState(state) {
  const loadingEl = document.getElementById('loading-state');
  const errorEl = document.getElementById('error-state');
  const emptyEl = document.getElementById('empty-state');
  const dashboardEl = document.getElementById('weather-dashboard');

  loadingEl.classList.toggle('hidden', state !== 'loading');
  errorEl.classList.toggle('hidden', state !== 'error');
  emptyEl.classList.toggle('hidden', state !== 'empty');
  dashboardEl.classList.toggle('hidden', state !== 'dashboard');
}

/**
 * Display error state with custom title & message.
 * @param {string} title
 * @param {string} message
 */
export function showErrorState(title, message) {
  document.getElementById('error-title').textContent = title;
  document.getElementById('error-message').textContent = message;
  setViewState('error');
}

/**
 * Show or hide a temporary status banner above the dashboard.
 * @param {string} message
 * @param {'info'|'warning'} [type='info']
 */
export function showStatusBanner(message, type = 'info') {
  const banner = document.getElementById('status-banner');
  if (!message) {
    banner.classList.add('hidden');
    banner.textContent = '';
    return;
  }
  banner.textContent = message;
  banner.classList.remove('hidden', 'is-warning');
  if (type === 'warning') {
    banner.classList.add('is-warning');
  }
}

/**
 * Apply dynamic weather & day/night background theme to <body>.
 * @param {string} themeClass
 */
export function applyWeatherTheme(themeClass) {
  document.body.classList.remove(...THEME_CLASSES);
  document.body.classList.add(themeClass || 'theme-clear-night');
}

/**
 * Update unit toggle buttons active state.
 * @param {'C'|'F'} unit
 */
export function updateUnitButtons(unit) {
  const btnC = document.getElementById('unit-c');
  const btnF = document.getElementById('unit-f');
  const isC = unit === 'C';

  btnC.classList.toggle('active', isC);
  btnC.setAttribute('aria-pressed', String(isC));
  btnF.classList.toggle('active', !isC);
  btnF.setAttribute('aria-pressed', String(!isC));
}

/**
 * Render autocomplete suggestions dropdown safely.
 * @param {Array<object>} cities
 * @param {number} activeIndex
 * @param {(city: object) => void} onSelect
 */
export function renderAutocomplete(cities, activeIndex, onSelect) {
  const listEl = document.getElementById('autocomplete-list');
  const inputEl = document.getElementById('city-input');
  listEl.replaceChildren();

  if (!cities || cities.length === 0) {
    listEl.classList.add('hidden');
    inputEl.setAttribute('aria-expanded', 'false');
    return;
  }

  cities.forEach((city, idx) => {
    const li = document.createElement('li');
    li.className = 'autocomplete-item';
    if (idx === activeIndex) {
      li.classList.add('is-active');
    }
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(idx === activeIndex));

    const left = document.createElement('div');
    const nameEl = document.createElement('span');
    nameEl.className = 'autocomplete-city';
    nameEl.textContent = city.name;

    const regionEl = document.createElement('span');
    regionEl.className = 'autocomplete-region';
    const regionParts = [city.admin1, city.country].filter(Boolean);
    regionEl.textContent = regionParts.length ? ` — ${regionParts.join(', ')}` : '';

    left.append(nameEl, regionEl);

    const coordsEl = document.createElement('span');
    coordsEl.className = 'autocomplete-coords';
    coordsEl.textContent = `${city.latitude.toFixed(1)}°, ${city.longitude.toFixed(1)}°`;

    li.append(left, coordsEl);
    li.addEventListener('mousedown', (e) => {
      e.preventDefault();
      onSelect(city);
    });

    listEl.appendChild(li);
  });

  listEl.classList.remove('hidden');
  inputEl.setAttribute('aria-expanded', 'true');
}

/**
 * Hide autocomplete dropdown.
 */
export function hideAutocomplete() {
  const listEl = document.getElementById('autocomplete-list');
  const inputEl = document.getElementById('city-input');
  listEl.classList.add('hidden');
  listEl.replaceChildren();
  inputEl.setAttribute('aria-expanded', 'false');
}

/**
 * Render recent search history chips.
 * @param {Array<object>} searches
 * @param {(city: object) => void} onSelect
 * @param {(index: number) => void} onRemove
 */
export function renderRecentSearches(searches, onSelect, onRemove) {
  const container = document.getElementById('recent-searches-container');
  const chipsEl = document.getElementById('recent-chips');
  chipsEl.replaceChildren();

  if (!searches || searches.length === 0) {
    container.classList.add('hidden');
    return;
  }

  searches.forEach((city, idx) => {
    const chip = document.createElement('div');
    chip.className = 'recent-chip';

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.textContent = city.country ? `${city.name}, ${city.country}` : city.name;
    selectBtn.setAttribute('aria-label', `Load weather for ${city.name}`);
    selectBtn.addEventListener('click', () => onSelect(city));

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'recent-chip-remove';
    removeBtn.textContent = '×';
    removeBtn.setAttribute('aria-label', `Remove ${city.name} from recent searches`);
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRemove(idx);
    });

    chip.append(selectBtn, removeBtn);
    chipsEl.appendChild(chip);
  });

  container.classList.remove('hidden');
}

/**
 * Find the starting index in hourly.time that corresponds to the current local hour.
 * @param {Array<string>} hourlyTimes
 * @param {string} currentTime
 * @returns {number}
 */
function getCurrentHourIndex(hourlyTimes, currentTime) {
  if (!Array.isArray(hourlyTimes) || hourlyTimes.length === 0) return 0;
  if (!currentTime) return 0;
  const currentPrefix = currentTime.slice(0, 13);
  const idx = hourlyTimes.findIndex((t) => t.slice(0, 13) >= currentPrefix);
  return idx >= 0 ? idx : 0;
}

/**
 * Render the complete weather dashboard for a location, API payload, and unit.
 * @param {object} location
 * @param {object} weatherData
 * @param {'C'|'F'} unit
 */
export function renderWeatherDashboard(location, weatherData, unit) {
  const { current, hourly, daily, timezone } = weatherData;
  const meta = getWeatherMeta(current.weather_code, current.is_day);

  applyWeatherTheme(meta.theme);

  // C. Current Weather Card
  document.getElementById('current-day-night-badge').textContent = current.is_day ? 'Daytime' : 'Nighttime';
  document.getElementById('current-city-name').textContent = location.name;

  const countryParts = [location.admin1, location.country].filter(Boolean);
  document.getElementById('current-country').textContent = countryParts.join(', ') || 'Global';
  document.getElementById('current-datetime').textContent = formatLocationDateTime(timezone);

  const iconEl = document.getElementById('current-weather-icon');
  iconEl.src = meta.icon;
  iconEl.alt = meta.label;

  document.getElementById('current-temp').textContent = String(Math.round(convertTemp(current.temperature_2m, unit)));
  document.getElementById('current-temp-unit').textContent = `°${unit}`;
  document.getElementById('current-condition').textContent = meta.label;
  document.getElementById('feels-like-temp').textContent = formatTemp(current.apparent_temperature, unit);

  document.getElementById('sunrise-time').textContent = formatLocalHour(daily.sunrise?.[0]);
  document.getElementById('sunset-time').textContent = formatLocalHour(daily.sunset?.[0]);

  // Determine current hour index for hourly-only metrics (UV index, visibility, rain probability)
  const startHourIdx = getCurrentHourIndex(hourly.time, current.time);

  // D. Today's Highlights
  renderHighlights(current, hourly, daily, startHourIdx);

  // E. Next 24 Hours Forecast
  const next24Hours = extractNext24Hours(hourly, startHourIdx);
  renderHourlyForecast(next24Hours, unit);

  // F. 7-Day Forecast
  renderWeeklyForecast(daily, unit);

  // G. Interactive Charts
  renderAnalyticsCharts(next24Hours, unit);

  setViewState('dashboard');
}

/**
 * Render Today's 6 Highlight Cards.
 */
function renderHighlights(current, hourly, daily, hourIdx) {
  const humidity = Math.round(current.relative_humidity_2m ?? 0);
  document.getElementById('highlight-humidity').textContent = `${humidity}%`;
  document.getElementById('highlight-humidity-status').textContent =
    humidity < 30 ? 'Dry air' : humidity <= 60 ? 'Comfortable' : 'Humid';

  const windSpeed = Math.round(current.wind_speed_10m ?? 0);
  const windDir = formatWindDirection(current.wind_direction_10m);
  document.getElementById('highlight-wind').textContent = `${windSpeed} km/h`;
  document.getElementById('highlight-wind-dir').textContent = `Direction: ${windDir} (${Math.round(current.wind_direction_10m ?? 0)}°)`;

  const pressure = Math.round(current.pressure_msl ?? current.surface_pressure ?? 0);
  document.getElementById('highlight-pressure').textContent = `${pressure} hPa`;
  document.getElementById('highlight-pressure-status').textContent =
    pressure >= 1020 ? 'High pressure' : pressure <= 1005 ? 'Low pressure' : 'Normal pressure';

  const uvVal = hourly.uv_index?.[hourIdx] ?? daily.uv_index_max?.[0] ?? 0;
  const uvRounded = Number(uvVal).toFixed(1);
  document.getElementById('highlight-uv').textContent = uvRounded;
  document.getElementById('highlight-uv-status').textContent = getUvCategory(uvVal);

  const visibilityMeters = hourly.visibility?.[hourIdx] ?? 10000;
  const visibilityKm = (visibilityMeters / 1000).toFixed(1);
  document.getElementById('highlight-visibility').textContent = `${visibilityKm} km`;
  document.getElementById('highlight-visibility-status').textContent =
    visibilityMeters >= 10000 ? 'Clear visibility' : visibilityMeters >= 4000 ? 'Moderate' : 'Reduced visibility';

  const precip = Number(current.precipitation ?? 0).toFixed(1);
  const rainChance = Math.round(hourly.precipitation_probability?.[hourIdx] ?? daily.precipitation_probability_max?.[0] ?? 0);
  document.getElementById('highlight-precipitation').textContent = `${precip} mm`;
  document.getElementById('highlight-rain-chance').textContent = `Rain chance: ${rainChance}%`;
}

function getUvCategory(uv) {
  if (uv < 3) return 'Low risk';
  if (uv < 6) return 'Moderate risk';
  if (uv < 8) return 'High risk';
  if (uv < 11) return 'Very high risk';
  return 'Extreme risk';
}

/**
 * Extract 24-hour slice from hourly arrays starting at startIdx.
 */
function extractNext24Hours(hourly, startIdx) {
  const sliceEnd = Math.min(startIdx + 24, hourly.time.length);
  const items = [];

  for (let i = startIdx; i < sliceEnd; i++) {
    items.push({
      time: hourly.time[i],
      tempC: hourly.temperature_2m[i],
      humidity: hourly.relative_humidity_2m?.[i] ?? 0,
      rainProb: hourly.precipitation_probability?.[i] ?? 0,
      weatherCode: hourly.weather_code?.[i] ?? 0,
      isDay: hourly.is_day?.[i] ?? 1,
      isNow: i === startIdx,
    });
  }
  return items;
}

/**
 * Render 24-hour horizontally scrollable cards.
 */
function renderHourlyForecast(hours, unit) {
  const container = document.getElementById('hourly-list');
  container.replaceChildren();

  hours.forEach((item) => {
    const meta = getWeatherMeta(item.weatherCode, item.isDay);
    const card = document.createElement('article');
    card.className = item.isNow ? 'hourly-card is-now' : 'hourly-card';

    const timeEl = document.createElement('span');
    timeEl.className = 'hourly-time';
    timeEl.textContent = item.isNow ? 'Now' : formatShortHour(item.time);

    const iconEl = document.createElement('img');
    iconEl.className = 'hourly-icon';
    iconEl.src = meta.icon;
    iconEl.alt = meta.label;
    iconEl.width = 44;
    iconEl.height = 44;
    iconEl.loading = 'lazy';

    const tempEl = document.createElement('strong');
    tempEl.className = 'hourly-temp';
    tempEl.textContent = formatTemp(item.tempC, unit);

    const rainEl = document.createElement('span');
    rainEl.className = 'hourly-rain';
    rainEl.setAttribute('aria-label', `Rain probability ${Math.round(item.rainProb)} percent`);
    rainEl.textContent = `💧 ${Math.round(item.rainProb)}%`;

    card.append(timeEl, iconEl, tempEl, rainEl);
    container.appendChild(card);
  });
}

/**
 * Render 7-Day Forecast list with relative temperature range bars.
 */
function renderWeeklyForecast(daily, unit) {
  const container = document.getElementById('weekly-list');
  container.replaceChildren();

  const mins = daily.temperature_2m_min;
  const maxs = daily.temperature_2m_max;
  const globalMin = Math.min(...mins);
  const globalMax = Math.max(...maxs);
  const span = Math.max(globalMax - globalMin, 1);

  daily.time.forEach((dateStr, idx) => {
    const { dayName, dateLabel } = formatForecastDay(dateStr, idx);
    const meta = getWeatherMeta(daily.weather_code?.[idx] ?? 0, 1);
    const minC = mins[idx];
    const maxC = maxs[idx];

    const row = document.createElement('div');
    row.className = 'weekly-row';

    // Day & Date
    const dayGroup = document.createElement('div');
    dayGroup.className = 'weekly-day-group';
    const dayEl = document.createElement('span');
    dayEl.className = 'weekly-day';
    dayEl.textContent = dayName;
    const dateEl = document.createElement('span');
    dateEl.className = 'weekly-date';
    dateEl.textContent = dateLabel;
    dayGroup.append(dayEl, dateEl);

    // Icon & Condition
    const condGroup = document.createElement('div');
    condGroup.className = 'weekly-condition-group';
    const iconEl = document.createElement('img');
    iconEl.className = 'weekly-icon';
    iconEl.src = meta.icon;
    iconEl.alt = meta.label;
    iconEl.width = 38;
    iconEl.height = 38;
    iconEl.loading = 'lazy';
    const condEl = document.createElement('span');
    condEl.className = 'weekly-condition';
    condEl.textContent = meta.label;
    condGroup.append(iconEl, condEl);

    // Temps & Range Bar
    const tempGroup = document.createElement('div');
    tempGroup.className = 'weekly-temp-group';
    const minEl = document.createElement('span');
    minEl.className = 'weekly-min';
    minEl.textContent = formatTemp(minC, unit);

    const track = document.createElement('div');
    track.className = 'temp-bar-track';
    const fill = document.createElement('div');
    fill.className = 'temp-bar-fill';
    const leftPct = ((minC - globalMin) / span) * 100;
    const widthPct = Math.max(((maxC - minC) / span) * 100, 8);
    fill.style.left = `${leftPct.toFixed(1)}%`;
    fill.style.width = `${Math.min(widthPct, 100 - leftPct).toFixed(1)}%`;
    track.appendChild(fill);

    const maxEl = document.createElement('strong');
    maxEl.className = 'weekly-max';
    maxEl.textContent = formatTemp(maxC, unit);

    tempGroup.append(minEl, track, maxEl);
    row.append(dayGroup, condGroup, tempGroup);
    container.appendChild(row);
  });
}

/**
 * Render Temperature, Rain Probability, and Humidity Chart.js charts.
 */
function renderAnalyticsCharts(hours, unit) {
  if (typeof window.Chart === 'undefined') {
    return;
  }

  document.getElementById('temp-chart-unit').textContent = `°${unit}`;

  const labels = hours.map((h, i) => (i === 0 ? 'Now' : formatShortHour(h.time)));
  const temps = hours.map((h) => Math.round(convertTemp(h.tempC, unit) * 10) / 10);
  const rainProbs = hours.map((h) => Math.round(h.rainProb));
  const humidities = hours.map((h) => Math.round(h.humidity));

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(7, 21, 46, 0.92)',
        borderColor: 'rgba(85, 200, 255, 0.35)',
        borderWidth: 1,
        titleColor: '#ffffff',
        bodyColor: '#cfe5ff',
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        ticks: { color: '#7693b8', maxTicksLimit: 6, font: { size: 11 } },
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
      },
      y: {
        ticks: { color: '#7693b8', font: { size: 11 } },
        grid: { color: 'rgba(255, 255, 255, 0.06)' },
      },
    },
  };

  destroyCharts();

  const tempCtx = document.getElementById('temperature-chart').getContext('2d');
  const tempGrad = tempCtx.createLinearGradient(0, 0, 0, 220);
  tempGrad.addColorStop(0, 'rgba(85, 200, 255, 0.36)');
  tempGrad.addColorStop(1, 'rgba(22, 139, 250, 0.02)');

  chartInstances.temp = new window.Chart(tempCtx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: `Temperature (°${unit})`,
          data: temps,
          borderColor: '#55C8FF',
          backgroundColor: tempGrad,
          borderWidth: 2.5,
          fill: true,
          tension: 0.38,
          pointRadius: 2,
          pointHoverRadius: 5,
        },
      ],
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: {
          ...commonOptions.scales.y,
          ticks: {
            ...commonOptions.scales.y.ticks,
            callback: (val) => `${val}°`,
          },
        },
      },
    },
  });

  const rainCtx = document.getElementById('rain-chart').getContext('2d');
  chartInstances.rain = new window.Chart(rainCtx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Rain Probability (%)',
          data: rainProbs,
          backgroundColor: 'rgba(22, 139, 250, 0.65)',
          hoverBackgroundColor: '#55C8FF',
          borderRadius: 6,
          barPercentage: 0.65,
        },
      ],
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: {
          ...commonOptions.scales.y,
          min: 0,
          max: 100,
          ticks: {
            ...commonOptions.scales.y.ticks,
            callback: (val) => `${val}%`,
          },
        },
      },
    },
  });

  const humCtx = document.getElementById('humidity-chart').getContext('2d');
  const humGrad = humCtx.createLinearGradient(0, 0, 0, 220);
  humGrad.addColorStop(0, 'rgba(52, 211, 153, 0.3)');
  humGrad.addColorStop(1, 'rgba(52, 211, 153, 0.02)');

  chartInstances.humidity = new window.Chart(humCtx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Humidity (%)',
          data: humidities,
          borderColor: '#34D399',
          backgroundColor: humGrad,
          borderWidth: 2.5,
          fill: true,
          tension: 0.38,
          pointRadius: 2,
          pointHoverRadius: 5,
        },
      ],
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: {
          ...commonOptions.scales.y,
          min: 0,
          max: 100,
          ticks: {
            ...commonOptions.scales.y.ticks,
            callback: (val) => `${val}%`,
          },
        },
      },
    },
  });
}

function destroyCharts() {
  Object.keys(chartInstances).forEach((key) => {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      chartInstances[key] = null;
    }
  });
}

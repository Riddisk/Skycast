# SkyCast — Smart Weather Forecast Web Application

SkyCast is a modern, responsive, glassmorphic weather forecasting dashboard built with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+)**. Powered by the **Open-Meteo Weather & Geocoding APIs**, it delivers live atmospheric conditions, 24-hour forecasts, 7-day outlooks, and interactive Chart.js analytics for any city worldwide—with zero API keys or backend required.

---

## Live Demo

Once deployed via GitHub Pages, your live site will be available at:

```text
https://<your-github-username>.github.io/<your-repo-name>/
```

---

## Screenshots

> Add screenshots of your live deployment inside `assets/images/` and link them below:
> - **Desktop Dashboard:** `assets/images/screenshot-desktop.png`
> - **Mobile Responsive View:** `assets/images/screenshot-mobile.png`

---

## Features

- **Global City Search & Autocomplete:** Real-time city suggestions powered by the Open-Meteo Geocoding API with keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) and request cancellation (`AbortController`).
- **Browser Geolocation:** One-click **My Location** button using the Browser Geolocation API and client-side reverse geocoding.
- **Current Weather Dashboard:** City & country, live local date/time in the city's timezone, current temperature, feels-like temperature, condition label, dynamic SVG weather icon, and sunrise/sunset times.
- **Today's Highlights:** Live Humidity, Wind Speed & Compass Direction, Atmospheric Pressure, UV Index with risk level, Visibility, and Precipitation & rain probability.
- **24-Hour Forecast:** Horizontally scrollable hourly forecast cards with smooth scroll controls.
- **7-Day Forecast:** Daily weather conditions with min/max temperatures and visual temperature range bars.
- **Interactive Weather Analytics:** Three responsive **Chart.js** visualizations for 24-hour Temperature Trend, Rain Probability, and Humidity Trend.
- **Celsius / Fahrenheit Toggle:** Instant unit conversion across all metrics, forecasts, and charts, persisted in `localStorage`.
- **Recent Search History:** Automatically saves recent cities in `localStorage` with quick-load chips and individual/bulk removal.
- **Dynamic Weather Themes:** Background gradients and ambient lighting adapt to weather conditions and day/night cycles.
- **Resilient Error & Loading States:** Skeleton shimmer loaders, invalid city handling, network error recovery, and accessible ARIA attributes.

---

## Technologies Used

- **HTML5** (Semantic markup & accessibility)
- **CSS3** (Custom properties, CSS Grid, Flexbox, Glassmorphism, responsive media queries)
- **Vanilla JavaScript (ES6+ Modules)** (`async/await`, `Fetch API`, `AbortController`, `Intl.DateTimeFormat`)
- **Chart.js v4** (Interactive weather analytics charts)
- **Open-Meteo Weather API & Geocoding API**
- **Browser Geolocation API & LocalStorage**

---

## Folder Structure

```text
skycast/
│
├── index.html
├── README.md
├── .gitignore
│
├── css/
│   └── style.css
│
├── js/
│   ├── script.js
│   ├── api.js
│   ├── ui.js
│   └── storage.js
│
└── assets/
    ├── images/
    │   └── skycast-bg.svg
    └── icons/
        ├── logo.svg
        ├── clear-day.svg
        ├── clear-night.svg
        ├── partly-cloudy-day.svg
        ├── partly-cloudy-night.svg
        ├── cloudy.svg
        ├── fog.svg
        ├── drizzle.svg
        ├── rain.svg
        ├── snow.svg
        └── thunderstorm.svg
```

---

## API Information

SkyCast uses free, open, no-key-required APIs over HTTPS:

- **Open-Meteo Geocoding API:** `https://geocoding-api.open-meteo.com/v1/search`
- **Open-Meteo Weather Forecast API:** `https://api.open-meteo.com/v1/forecast`
- **BigDataCloud Reverse Geocoding (Client):** `https://api.bigdatacloud.net/data/reverse-geocode-client`

---

## Installation & Running Locally

Because SkyCast uses ES6 JavaScript modules (`<script type="module">`), serve the root folder with any static HTTP server:

### Option 1: Python
```bash
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

### Option 2: Node.js (`npx serve`)
```bash
npx serve .
```

### Option 3: VS Code Live Server
Open the project folder in VS Code, right-click `index.html`, and select **Open with Live Server**.

---

## GitHub Pages Deployment

1. Push the repository to GitHub (ensuring `index.html` is in the root directory).
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select the `main` branch and `/ (root)` folder, then click **Save**.
5. Wait 1–2 minutes for GitHub Pages to build and publish your site.

---

## Developer Information

- **Project:** SkyCast — Smart Weather Forecast Web Application
- **License:** MIT
- **Attribution:** Weather data by [Open-Meteo](https://open-meteo.com/)

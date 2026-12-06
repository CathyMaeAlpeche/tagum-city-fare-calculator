# Tagum City Fare Calculator

A mobile-first, Progressive Web App (PWA) for calculating fair **Motorcycle (Habal-Habal)** and **Tricycle** transportation fares across **Tagum City, Davao del Norte, Philippines** using **Leaflet**, **OpenStreetMap**, **Nominatim**, **OSRM** road routing, fuel consumption estimates, and manually managed gasoline prices—with **zero paid API keys, credit cards, or billing accounts required**.

---

## Key Features

- **Transportation Types**: Motorcycle (₱20–₱25 adjustable minimum fare) and Tricycle (₱20 adjustable minimum fare).
- **118+ Recognizable Tagum City Locations**: All 23 barangays, schools (including TCNHS, UM Tagum, St. Mary's College), hospitals (DRMC, Tagum Doctors, Regan, Tagum Global), government offices (Davnor Capitol, New Tagum City Hall), malls, markets, terminals, churches, and landmarks—plus user-submitted OpenStreetMap Nominatim search for any custom place in Tagum City.
- **Free & Open-Source Road Routing**: Uses **Leaflet + OpenStreetMap** tiles (`© OpenStreetMap contributors`) and **OSRM** driving routes with alternative route comparison (e.g., **Davnor → TCNHS** routes ~5.4 km by road rather than straight-line distance).
- **Responsible Geocoding**: Location searches via **Nominatim** run strictly on user submission (Enter or Search button—no keystroke autocomplete) and are queued at `≤ 1 request/second` with response caching.
- **GPS & Map Pin Selection**: Detect current GPS location with reverse geocoding or click directly on the map to pin pickup and destination points.
- **Transparent Fare & Fuel Breakdown**: Displays Estimated Minimum Fare, Suggested Fair Fare, Maximum Reasonable Fare, road distance (km), travel duration (mins), estimated fuel expense (L & ₱), driver net earnings, and a step-by-step formula breakdown.
- **Gasoline Price & Tariff Management**: Update fuel prices (with clear manual update timestamp) and adjust vehicle rates anytime, persisted in `localStorage`.
- **Installable Android & iOS PWA**: Standalone display mode, service worker offline caching for app shell & saved rates, custom PNG/maskable icons, and an in-app Install prompt.

---

## Project Folder Structure

```text
tagum-city-fare-calculator/
├── api/
│   └── health.js                       # Vercel serverless health endpoint
├── public/
│   ├── apple-touch-icon.png            # 180x180 iOS Safari touch icon
│   ├── favicon.ico                     # Browser favicon
│   ├── icon.svg                        # Vector app emblem
│   ├── icon-maskable.svg               # Vector maskable source
│   ├── pwa-192x192.png                 # 192x192 Android home screen icon
│   ├── pwa-512x512.png                 # 512x512 Android splash/store icon
│   └── pwa-maskable-512x512.png        # 512x512 maskable icon (safe-zone padded)
├── src/
│   ├── components/
│   │   ├── FareResultsPanel.tsx        # Fare range, fuel cost, driver earnings & breakdown
│   │   ├── FuelAndRatesSection.tsx     # Gasoline price & vehicle tariff manager
│   │   ├── LocationAutocompleteInput.tsx # Local Tagum filter + user-submitted Nominatim search
│   │   ├── OfflineIndicator.tsx        # Connectivity status notice
│   │   ├── PWAInstallButton.tsx        # In-app Android/iOS install prompt & guide
│   │   ├── TagumDirectorySection.tsx   # Filterable 118-place Tagum City directory
│   │   └── TagumMapView.tsx            # Interactive Leaflet + OpenStreetMap + OSRM routes
│   ├── data/
│   │   └── tagumLocations.ts           # 118 Tagum City landmarks & 23 barangays
│   ├── hooks/
│   │   ├── useOnlineStatus.ts          # Online/offline network state hook
│   │   └── usePWAInstall.ts            # beforeinstallprompt & standalone detection hook
│   ├── services/
│   │   ├── nominatimService.ts         # Queued 1 req/s Nominatim search & reverse geocoding
│   │   └── osrmService.ts              # OSRM driving route & alternative path fetcher
│   ├── types/
│   │   └── location.ts                 # Shared place & route TypeScript interfaces
│   ├── utils/
│   │   └── fareCalculator.ts           # Fare, fuel & localStorage calculation engine
│   ├── App.tsx                         # Main responsive application layout
│   ├── index.css                       # Tailwind CSS v4 & typography setup
│   ├── main.tsx                        # Entry point & PWA service worker registration
│   └── vite-env.d.ts                   # Vite & PWA type declarations
├── .env.example                        # Optional environment variable template
├── index.html                          # HTML shell with PWA & mobile meta tags
├── metadata.json                       # App metadata
├── package.json                        # Scripts & dependencies
├── tsconfig.json                       # TypeScript configuration
├── vercel.json                         # Vercel Vite build, headers & SPA rewrites
└── vite.config.ts                      # Vite + Tailwind + VitePWA configuration
```

---

## 1. Local Installation Instructions

1. **Install Node.js** (v20 LTS or newer recommended).
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Run the development server** (no API keys required):
   ```bash
   npm run dev
   ```
4. **Verify production build locally**:
   ```bash
   npm run lint
   npm run build
   npm run preview
   ```

---

## 2. GitHub Upload Instructions

1. Initialize a Git repository (if not already initialized) and check `.gitignore` excludes `.env*`, `node_modules/`, and `dist/`:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Tagum City Fare Calculator PWA"
   ```
2. Create a new repository on [GitHub](https://github.com/new) (e.g., `tagum-city-fare-calculator`).
3. Link your local repository and push to `main`:
   ```bash
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/tagum-city-fare-calculator.git
   git push -u origin main
   ```

---

## 3. Vercel Deployment (Zero Paid API Keys Required)

1. Log in to [Vercel](https://vercel.com) and click **Add New → Project**.
2. Import your `tagum-city-fare-calculator` GitHub repository.
3. Verify the build settings (auto-detected from `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Click **Deploy** immediately—no credit card, billing account, or paid API keys are needed. Every future `git push` to `main` automatically triggers a new Vercel deployment.

---

## 4. Android PWA Installation Instructions

1. Open your deployed Vercel URL (`https://your-project.vercel.app`) in **Google Chrome** on an Android smartphone.
2. Either tap the **Install App** button inside the calculator header bar, or tap Chrome's **three-dot menu (⋮) → Install app / Add to Home screen**.
3. Confirm **Install**. The app icon will appear on your Android home screen and launch full-screen in standalone mode.

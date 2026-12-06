# Tagum City Fare Calculator

A mobile-first, Progressive Web App (PWA) for calculating fair **Motorcycle (Habal-Habal)** and **Tricycle** transportation fares across **Tagum City, Davao del Norte, Philippines** using real Google Maps road routes, fuel consumption estimates, and manually managed gasoline prices.

---

## Key Features

- **Transportation Types**: Motorcycle (₱20–₱25 adjustable minimum fare) and Tricycle (₱20 adjustable minimum fare).
- **118+ Recognizable Tagum City Locations**: All 23 barangays, schools (including TCNHS, UM Tagum, St. Mary's College), hospitals (DRMC, Tagum Doctors, Regan, Tagum Global), government offices (Davnor Capitol, New Tagum City Hall), malls, markets, terminals, churches, and landmarks—plus open Google Maps search for any custom place in Tagum City.
- **Accurate Road Routing**: Uses Google Maps Routes API (`Route.computeRoutes`) with alternative route support and interactive polylines (e.g., **Davnor → TCNHS** routes ~6.2 km by road rather than straight-line distance).
- **GPS & Map Pin Selection**: Detect current GPS location with reverse geocoding or click directly on the map to pin pickup and destination points.
- **Transparent Fare & Fuel Breakdown**: Displays Estimated Minimum Fare, Suggested Fair Fare, Maximum Reasonable Fare, road distance (km), travel duration (mins), estimated fuel expense (L & ₱), driver net earnings, and a step-by-step formula breakdown.
- **Gasoline Price & Tariff Management**: Update fuel prices (with clear manual update timestamp) and adjust vehicle rates anytime, persisted in `localStorage`.
- **Installable Android & iOS PWA**: Standalone display mode, service worker offline caching for app shell & saved rates, custom PNG/maskable icons, and an in-app Install prompt.

---

## Project Folder Structure

```text
tagum-city-fare-calculator/
├── api/
│   └── health.js                     # Vercel serverless health endpoint
├── public/
│   ├── apple-touch-icon.png          # 180x180 iOS Safari touch icon
│   ├── favicon.ico                   # Browser favicon
│   ├── icon.svg                      # Vector app emblem
│   ├── icon-maskable.svg             # Vector maskable source
│   ├── pwa-192x192.png               # 192x192 Android home screen icon
│   ├── pwa-512x512.png               # 512x512 Android splash/store icon
│   └── pwa-maskable-512x512.png      # 512x512 maskable icon (safe-zone padded)
├── src/
│   ├── components/
│   │   ├── FareResultsPanel.tsx      # Fare range, fuel cost, driver earnings & breakdown
│   │   ├── FuelAndRatesSection.tsx   # Gasoline price & vehicle tariff manager
│   │   ├── LocationAutocompleteInput.tsx # Searchable Tagum + Google Places autocomplete
│   │   ├── OfflineIndicator.tsx      # Connectivity status notice
│   │   ├── PWAInstallButton.tsx      # In-app Android/iOS install prompt & guide
│   │   ├── TagumDirectorySection.tsx # Filterable 118+ Tagum City directory
│   │   └── TagumMapView.tsx          # Interactive Google Map, pins & alternative routes
│   ├── data/
│   │   └── tagumLocations.ts         # 118 Tagum City landmarks & 23 barangays
│   ├── hooks/
│   │   ├── useAutocompleteSuggestions.ts # Session-token Places API (New) hook
│   │   ├── useOnlineStatus.ts        # Online/offline network state hook
│   │   └── usePWAInstall.ts          # beforeinstallprompt & standalone detection hook
│   ├── types/
│   │   └── location.ts               # Shared place & route TypeScript interfaces
│   ├── utils/
│   │   ├── fareCalculator.ts         # Fare, fuel & localStorage calculation engine
│   │   └── mapsQuota.ts              # Google Maps quota detection helper
│   ├── App.tsx                       # Main responsive application layout
│   ├── index.css                     # Tailwind CSS v4 & typography setup
│   ├── main.tsx                      # Entry point & PWA service worker registration
│   └── vite-env.d.ts                 # Vite, Google Maps & PWA type declarations
├── .env.example                      # Environment variable template
├── index.html                        # HTML shell with PWA & mobile meta tags
├── metadata.json                     # App metadata & permissions
├── package.json                      # Scripts & dependencies
├── tsconfig.json                     # TypeScript configuration
├── vercel.json                       # Vercel Vite build, headers & SPA rewrites
└── vite.config.ts                    # Vite + Tailwind + VitePWA configuration
```

---

## 1. Local Installation Instructions

1. **Install Node.js** (v20 LTS or newer recommended).
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Configure environment variables**:
   Create a `.env.local` file in the project root (never commit `.env.local` to GitHub):
   ```env
   VITE_GOOGLE_MAPS_API_KEY="YOUR_RESTRICTED_GOOGLE_MAPS_API_KEY"
   ```
4. **Enable required Google Cloud APIs** on your project:
   - Maps JavaScript API
   - Places API (New)
   - Routes API
   - Geocoding API
5. **Run the development server**:
   ```bash
   npm run dev
   ```
6. **Verify production build locally**:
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

## 3. Vercel Deployment & Environment Variables

1. Log in to [Vercel](https://vercel.com) and click **Add New → Project**.
2. Import your `tagum-city-fare-calculator` GitHub repository.
3. Verify the build settings (auto-detected from `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. **Configure Environment Variables in Vercel** before clicking Deploy:
   - Go to **Environment Variables** and add:
     - **Name**: `VITE_GOOGLE_MAPS_API_KEY`
     - **Value**: Your Google Maps Platform API key
     - **Environments**: Production, Preview, Development
5. **Restrict your Google Maps API key** in Google Cloud Console:
   - Set **Application restrictions** to **Websites (HTTP referrers)** and add your Vercel domain (`https://your-project.vercel.app/*`).
   - Set **API restrictions** to only **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**.
6. Click **Deploy**. Every future `git push` to your `main` branch on GitHub will automatically trigger a new Vercel production deployment.

---

## 4. Android PWA Installation Instructions

1. Open your deployed Vercel URL (`https://your-project.vercel.app`) in **Google Chrome** on an Android smartphone.
2. Either tap the **Install App** button inside the calculator header bar, or tap Chrome's **three-dot menu (⋮) → Install app / Add to Home screen**.
3. Confirm **Install**. The app icon will appear on your Android home screen and launch full-screen in standalone mode.

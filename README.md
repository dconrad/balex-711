# Balex’s 7-Eleven Conquest

A Christmas cycling challenge for the Portland metro area. Tap an orange pin or pick **Random destination**, check the location, then use **Bike route** to open Google Maps. A saved visit turns the pin green. Use **Fit all** to include the suburbs and nearby southwest Washington. The leaderboard searches by address or city, and each heading toggles sort order. Open a store and expand a dated visit to edit or delete it.

## Photos and Slurpee Finder

In **Log visit** or **Edit**, select flavors, or type a new one and tap **Add flavor**. Custom names from saved visits appear as choices on later visits. **Take photo** requests the phone camera when supported. **Add photos** lets you select multiple pictures. Tap a thumbnail to enlarge it. Use the × on a thumbnail in the editor to remove it, then save the visit. The original in the phone library stays unchanged.

**Slurpees** shows the highest number of flavors recorded in one visit and the most recent sighting of each flavor at each store. Search by name and tap a store to open its visit history. **Seen once** means one recorded visit. **One store** includes repeat sightings at the same location. These are past observations, not live inventory.

The six new badges are recalculated from saved visits, including edits and deletions. Paparazzi requires photos at 10 stores. Slurpee Sommelier and The Omniscient One require 10 and 25 distinct flavors. Rare Specimen requires a flavor unique to one store. Taste the Rainbow requires six flavors in one visit. Bargain Evidence requires a photo and at least $5 saved on the same visit.

## Run and test

Use Node.js 24 and pnpm 11.25.0. With a standard Node installation, run `npm install --global pnpm@11.25.0` if needed.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL Vite prints. For a production preview with the service worker, stop the dev server and run

```sh
pnpm test
pnpm build
pnpm preview
```

With the preview on http://localhost:4173/, run the browser smoke test in a second terminal with `pnpm exec playwright install chromium` and `node scripts/browser.mjs`. If Microsoft Edge is installed, `EDGE=1 node scripts/browser.mjs` uses it instead on macOS/Linux. The test uses an isolated profile and synthetic visits.

## Deploy to GitHub Pages

1. Push the project to a GitHub repository with a main branch. Keep backups, photos and personal files out of the repository.
2. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**.
3. Run **Actions → Publish Conquest → Run workflow** on main. Future pushes to main deploy automatically. The workflow tests, builds and uploads only dist.
4. Open the HTTPS deployment URL shown in Actions, typically `https://OWNER.github.io/REPOSITORY/`. Relative assets and service worker scope support repository paths. Close all open copies and reopen to activate an installed update.

## Install on a phone

Open the deployed HTTPS URL while online. On iPhone, use Safari’s Share menu, choose **Add to Home Screen**, enable **Open as Web App** if offered and tap **Add**. On Android, open Chrome’s menu and choose **Install app** or **Add to Home screen**. Launch the new icon online once before riding. Use the installed app consistently because installed and browser storage can be separate.

The production service worker caches the interface and GeoJSON. Offline, use the leaderboard to find stores and log visits. Map tiles and external routing require connectivity. The app never requests GPS access, sends visits to a server, or includes analytics, ads or photo uploads. The map provider receives tile requests for the displayed area. Opening directions shares the destination with Google Maps.

## Backup and restore

In **Settings**, choose **Export JSON** and save the downloaded file privately in Files or Downloads. Back up before moving devices, changing URLs or clearing site data. To restore, use **Import JSON**, select the file and confirm replacement of all visits, photos, flavors, purchases and weights. Version 2 JSON backups include compressed photos and may be large. Original version 1 backups still work, but restoring one replaces newer photos and flavor records. Imports do not merge. Invalid records and unknown store IDs are rejected. Backups contain personal dates and store IDs in plain text.

The app stores visits and JPEG images in IndexedDB on the current origin. The first launch migrates existing `balex-v1` localStorage records and removes the old copy after the database write succeeds. New images are re-encoded locally at up to 1440 pixels on the longest edge to remove original metadata, including GPS tags. Storage limits vary by device. Back up regularly because clearing browser storage or device storage pressure can erase the database. Sites sharing a GitHub Pages origin also share browser storage, so use a dedicated origin if hosting untrusted projects. The async Repository interface in src/data.ts, implemented in src/storage.ts, separates persistence from scoring and validation. A future authenticated Supabase adapter can implement load and save with per-user access controls.

Scores equal 20 times the weighted mean of the seven 1–5 ratings. Store scores average unrounded visit scores. Weight changes apply retroactively. Savings use integer cents and subtract paid price from original price, including negative differences. Completion counts distinct visited stores.

## Store data

The bundled public/stores.geojson contains 78 locations from the [BBBike Portland OpenStreetMap extract](https://download.bbbike.org/osm/bbbike/Portland/) dated 2026-12-12. Public Overpass endpoints failed during initial setup, so the snapshot was extracted from OSM nodes and way centers and processed through the same deduplication script. Three locations lack street addresses and display coordinates. All are unverified. Check that a destination is open and the cycling route is appropriate before leaving.

To refresh directly from Overpass, run `pnpm stores` or set `OVERPASS_URL` to another interpreter endpoint. Alternatively run **Actions → Download Overpass data** and review its artifact before copying stores.geojson into public. A saved Overpass JSON response can be processed with `node scripts/stores.mjs response.json`. The query selects objects named 7-Eleven between 45.35 and 45.65 north and 122.90 and 122.38 west. The importer merges points within 45 meters or with matching numbered addresses and cities, keeping duplicate IDs as aliases. Review changes before deployment and preserve old IDs as aliases when objects move or are remapped. Removed IDs can leave prior visits inaccessible from the store list. Run `pnpm test` after refreshing.

Store database © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Leaflet uses OpenStreetMap standard tiles with visible attribution. The service worker does not prefetch map tiles.

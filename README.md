# Crime Atlas

Interactive Next.js dashboard for official-source city crime data, currently covering multiple European, U.S., Japanese, and Brazilian cities.

Live at https://www.crime-atlas.com (GitHub Pages).

## Run locally

```bash
npm install
npm run dev
```

The app reads from the committed SQLite database at `prisma/crime-atlas.db`.

## Static build

The site is a fully static export, with no server at runtime.

```bash
npm run build   # writes out/
```

1. `prebuild` runs `npm run data:export`, which reads `prisma/crime-atlas.db` through Prisma and writes JSON to `public/data/` (gitignored): `locations.json`, plus `meta.json`, `chart.json` and `compare.json` per location.
2. `next build` (`output: "export"`) pre-renders the overview, every location page and the compare page, plus one Open Graph image per location under `og/city/<slug>.png`.
3. In the browser, location pages fetch `chart.json` and the compare page fetches `compare.json` for the selected locations. Filtering and comparison are computed on the client.

`.github/workflows/pages.yml` builds and deploys to GitHub Pages on every push to `main`. It never downloads upstream data. `public/CNAME` holds the custom domain. To build for a subpath instead of the domain root, set `NEXT_PUBLIC_BASE_PATH` (for example `/crime-atlas`).

## Refresh the data

```bash
npm run data:prepare   # fetches the official sources and reseeds prisma/crime-atlas.db (needs sqlite3)
git add prisma/crime-atlas.db
git commit -m "Refresh crime data"
git push               # the Pages workflow rebuilds and deploys
```

## Stack

- Next.js App Router, static export
- Prisma + SQLite for persisted normalized crime data, read at build time
- Recharts for the interactive charts
- Tailwind CSS v4 with custom dashboard styling

## Data notes

- Each city uses official primary sources and keeps that source list visible inside the dashboard.
- Some source categories are nested subtypes of broader categories, so stacked totals are best interpreted comparatively rather than as deduplicated incident totals.

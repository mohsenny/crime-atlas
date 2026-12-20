import fs from "node:fs";
import path from "node:path";

import type {
  FilterMetadata,
  LocationChartSource,
  LocationOverview,
} from "@/lib/dashboard-data";

// Build-time reads of the JSON written by scripts/export-static-data.ts.
const DATA_DIR = path.join(process.cwd(), "public", "data");

function readJson<T>(relativePath: string): T | null {
  const filePath = path.join(DATA_DIR, relativePath);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

export function getLocationSummaries(): LocationOverview[] {
  const summaries = readJson<LocationOverview[]>("locations.json");
  if (!summaries) {
    throw new Error("public/data is missing. Run `npm run data:export` first.");
  }
  return summaries;
}

function isKnownSlug(slug: string) {
  return getLocationSummaries().some((location) => location.slug === slug);
}

export function getFilterMetadata(slug: string) {
  return isKnownSlug(slug) ? readJson<FilterMetadata>(`locations/${slug}/meta.json`) : null;
}

export function getChartSource(slug: string) {
  return isKnownSlug(slug) ? readJson<LocationChartSource>(`locations/${slug}/chart.json`) : null;
}

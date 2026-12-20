import { withBasePath } from "@/lib/base-path";
import type { LocationChartSource, LocationComparisonSource } from "@/lib/dashboard-data";

const cache = new Map<string, Promise<unknown>>();

function fetchJson<T>(path: string): Promise<T> {
  let pending = cache.get(path) as Promise<T> | undefined;

  if (!pending) {
    pending = fetch(withBasePath(path)).then(async (response) => {
      if (!response.ok) {
        throw new Error("Chart data request failed.");
      }
      return (await response.json()) as T;
    });
    pending.catch(() => cache.delete(path));
    cache.set(path, pending);
  }

  return pending;
}

export function loadChartSource(slug: string) {
  return fetchJson<LocationChartSource>(`/data/locations/${slug}/chart.json`);
}

export function loadComparisonSource(slug: string) {
  return fetchJson<LocationComparisonSource>(`/data/locations/${slug}/compare.json`);
}

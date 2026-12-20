"use client";

import { useSearchParams } from "next/navigation";

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import type { FilterMetadata, LocationOverview } from "@/lib/dashboard-data";
import { buildOverviewHref, getScopeLabel } from "@/lib/location-scope";
import { resolveLocationViewState } from "@/lib/view-state";

type LocationPageClientProps = {
  meta: FilterMetadata;
  locations: LocationOverview[];
};

export function LocationPageClient({ meta, locations }: LocationPageClientProps) {
  const searchParams = useSearchParams();
  const viewState = resolveLocationViewState(meta, {
    districts: searchParams.get("districts") ?? undefined,
    categories: searchParams.get("categories") ?? undefined,
    metric: searchParams.get("metric") ?? undefined,
  });

  return (
    <DashboardClient
      backHref={buildOverviewHref("city")}
      backLabel={`All ${getScopeLabel("city", { plural: true, capitalized: true })}`}
      initialCategorySlugs={viewState.categorySlugs}
      initialDistrictSlugs={viewState.districtSlugs}
      initialMetric={viewState.metric}
      locations={locations.filter((location) => location.scope === meta.scope)}
      meta={meta}
    />
  );
}

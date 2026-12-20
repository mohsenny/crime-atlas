"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ComparisonPageClient } from "@/components/comparison/comparison-page-client";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { loadComparisonSource } from "@/lib/client-data";
import { buildComparisonData, type ComparisonData, type LocationOverview } from "@/lib/dashboard-data";
import { buildOverviewHref, isLocationScope } from "@/lib/location-scope";
import { formatCrimeSelection, resolveCompareViewState, splitParam } from "@/lib/view-state";

type ComparePageLoaderProps = {
  locations: LocationOverview[];
};

export function ComparePageLoader({ locations }: ComparePageLoaderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawLocations = searchParams.get("locations") ?? undefined;
  const cities = searchParams.get("cities") ?? undefined;
  const category = searchParams.get("category") ?? undefined;
  const metric = searchParams.get("metric") ?? undefined;
  const rawScope = searchParams.get("scope");
  const requestedScope = isLocationScope(rawScope) ? rawScope : undefined;
  const selectionKey = splitParam(rawLocations ?? cities).join(",");
  const [loaded, setLoaded] = useState<{ key: string; data: ComparisonData } | null>(null);

  useEffect(() => {
    const selected = selectionKey ? selectionKey.split(",") : [];
    const redirectToOverview = () => router.replace(buildOverviewHref(requestedScope ?? "city"));

    if (selected.length < 2 || selected.length > 3) {
      redirectToOverview();
      return;
    }

    const overviews = selected
      .map((slug) => locations.find((location) => location.slug === slug))
      .filter((location): location is LocationOverview => Boolean(location));
    let cancelled = false;

    Promise.all(overviews.map((overview) => loadComparisonSource(overview.slug)))
      .then((sources) => buildComparisonData(overviews.map((overview, index) => ({ overview, source: sources[index] }))))
      .catch(() => null)
      .then((data) => {
        if (cancelled) {
          return;
        }
        if (!data) {
          redirectToOverview();
          return;
        }
        setLoaded({ key: selectionKey, data });
      });

    return () => {
      cancelled = true;
    };
  }, [locations, requestedScope, router, selectionKey]);

  const data = loaded?.data ?? null;
  const viewState = useMemo(
    () => (data ? resolveCompareViewState(data, { locations: rawLocations, cities, category, metric }) : null),
    [category, cities, data, metric, rawLocations],
  );

  useEffect(() => {
    if (!data || !viewState) {
      return;
    }
    const selectedCategory = data.categories.find((item) => item.value === viewState.categorySlug);
    const crimeLabel = selectedCategory ? formatCrimeSelection([selectedCategory.shortLabel ?? selectedCategory.label]) : "Crime";
    document.title = `${data.locations.map((location) => location.label).join(" vs ")}: ${crimeLabel}`;
  }, [data, viewState]);

  if (!data || !viewState) {
    return <DashboardSkeleton />;
  }

  const initialMetric = data.supportsRate ? (metric === "count" ? "count" : "rate") : "count";

  return (
    <ComparisonPageClient
      data={data}
      initialCategorySlug={viewState.categorySlug}
      initialMetric={initialMetric}
      locations={locations.filter((location) => location.scope === data.scope)}
    />
  );
}

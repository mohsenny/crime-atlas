import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { LocationPageClient } from "@/components/dashboard/location-page-client";
import { getFilterMetadata, getLocationSummaries } from "@/lib/static-data";
import { absoluteUrl } from "@/lib/site-url";
import { buildLocationSearchParams, formatAreaCount, formatCrimeSelection, resolveLocationViewState } from "@/lib/view-state";

type LocationPageProps = {
  params: Promise<{
    locationSlug: string;
  }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return getLocationSummaries().map((location) => ({ locationSlug: location.slug }));
}

export async function generateMetadata({ params }: LocationPageProps): Promise<Metadata> {
  const { locationSlug } = await params;
  const meta = getFilterMetadata(locationSlug);

  if (!meta) {
    return {};
  }

  const viewState = resolveLocationViewState(meta, {});
  const selectedCategoryLabels = meta.categories
    .filter((category) => viewState.categorySlugs.includes(category.value))
    .map((category) => category.shortLabel ?? category.label);
  const areaSummary = formatAreaCount(viewState.districtSlugs.length, meta.areaLabelSingular.toLowerCase(), meta.areaLabelPlural.toLowerCase());
  const crimeSummary =
    viewState.categorySlugs.length === meta.categories.length
      ? "All crimes"
      : formatCrimeSelection(selectedCategoryLabels);
  const title = `${meta.label}: ${crimeSummary} across ${areaSummary}`;
  const description = `${crimeSummary} across ${areaSummary}. ${viewState.metric === "rate" ? "Rate per 100k" : "Case counts"}.`;
  const canonicalPath = `/${meta.slug}/?${buildLocationSearchParams({
    meta,
    districtSlugs: viewState.districtSlugs,
    categorySlugs: viewState.categorySlugs,
    metric: viewState.metric,
  }).toString()}`;
  const imageUrl = absoluteUrl(`/og/city/${meta.slug}.png`);
  const imageAlt = `${meta.label} crime chart preview`;

  return {
    title,
    description,
    alternates: {
      canonical: absoluteUrl(canonicalPath),
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: absoluteUrl(canonicalPath),
      siteName: "Crime Atlas",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        {
          url: imageUrl,
          alt: imageAlt,
        },
      ],
    },
  };
}

export default async function LocationPage({ params }: LocationPageProps) {
  const { locationSlug } = await params;
  const meta = getFilterMetadata(locationSlug);

  if (!meta) {
    notFound();
  }

  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <LocationPageClient locations={getLocationSummaries()} meta={meta} />
    </Suspense>
  );
}

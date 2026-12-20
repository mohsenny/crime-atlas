import type { Metadata } from "next";
import { Suspense } from "react";

import { ComparePageLoader } from "@/components/comparison/compare-page-loader";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { getLocationSummaries } from "@/lib/static-data";

export const metadata: Metadata = {
  title: "Compare locations",
  description: "Compare officially published police-recorded crime data across cities and countries.",
};

export default function ComparePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ComparePageLoader locations={getLocationSummaries()} />
    </Suspense>
  );
}

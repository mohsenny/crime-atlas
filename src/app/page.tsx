import { OverviewPageClient } from "@/components/overview/overview-page-client";
import { DEFAULT_LOCATION_SCOPE } from "@/lib/location-scope";
import { getLocationSummaries } from "@/lib/static-data";

export default function HomePage() {
  return <OverviewPageClient initialScope={DEFAULT_LOCATION_SCOPE} locations={getLocationSummaries()} />;
}

import {
  CANONICAL_COMPARISON_CATEGORIES,
  isComparableMappingConfidence,
  type ComparisonMappingConfidence,
} from "@/lib/comparison-taxonomy";
import { getScopeLabel, type LocationScope } from "@/lib/location-scope";

export type Metric = "count" | "rate";

export type FilterOption = {
  label: string;
  value: string;
  shortLabel?: string;
  color?: string;
  isDefault?: boolean;
};

export type SourceItem = {
  label: string;
  url?: string;
};

export type ChartRow = {
  year: string;
  [key: string]: number | string;
};

export type ChartSummary = {
  latestYear: number;
  latestTotal: number;
  startYear: number;
  startTotal: number;
  percentChange: number;
  strongestDistrict: {
    label: string;
    value: number;
  };
};

export type ChartResponse = {
  metric: Metric;
  note: string;
  chartRows: ChartRow[];
  years: number[];
  districts: FilterOption[];
  categories: FilterOption[];
  summary: ChartSummary;
};

export type ComparisonCategory = FilterOption & {
  sharedAcrossAll: true;
  confidence: Exclude<ComparisonMappingConfidence, "partial">;
};

export type ComparisonSeriesRecord = {
  year: number;
  locationSlug: string;
  count: number;
  ratePer100k: number | null;
};

export type ComparisonLocation = {
  slug: string;
  label: string;
  scope: LocationScope;
  country: string;
  years: number[];
  areaLabelSingular: string;
  areaLabelPlural: string;
  districtCount: number;
  supportsRate: boolean;
  sources: SourceItem[];
};

export type ComparisonData = {
  scope: LocationScope;
  locations: ComparisonLocation[];
  categories: ComparisonCategory[];
  defaultCategorySlug: string | null;
  years: number[];
  supportsRate: boolean;
  note: string;
  seriesByCategory: Record<string, ComparisonSeriesRecord[]>;
  methodologyByCategory: Record<
    string,
    {
      confidence: Exclude<ComparisonMappingConfidence, "partial">;
      locations: Array<{
        locationSlug: string;
        locationLabel: string;
        sourceLabels: string[];
      }>;
    }
  >;
};

export type LocationOverview = {
  slug: string;
  label: string;
  scope: LocationScope;
  country: string;
  chartTitle: string;
  note: string;
  years: number[];
  areaLabelSingular: string;
  areaLabelPlural: string;
  districtCount: number;
  categoryCount: number;
  sources: SourceItem[];
  supportsRate: boolean;
};

export type FilterMetadata = LocationOverview & {
  districts: FilterOption[];
  categories: FilterOption[];
  defaultDistrictSlugs: string[];
  defaultCategorySlugs: string[];
  latestYear: number | null;
};
export type ResolvedComparisonMapping = {
  canonicalKey: string;
  sourceCategoryValues: string[];
  confidence: ComparisonMappingConfidence;
};

// Per-location chart values, generated at build time from the SQLite database.
// counts[d][c * years.length + y] is the record value for district d, category c, year y,
// or null when the source has no record. rates holds ratePer100k (0 when the record has no rate),
// and is null for locations without any rate data.
export type LocationChartSource = {
  years: number[];
  districts: string[];
  categories: string[];
  counts: Array<Array<number | null>>;
  rates: Array<Array<number | null>> | null;
};

// Per-location inputs for comparisons. categoryYearCounts[category][y] sums counts across all
// districts for years[y] of the location.
export type LocationComparisonSource = {
  slug: string;
  categories: Array<{ value: string; label: string }>;
  cityPopulationByYear: Record<string, number>;
  comparisonMappings: ResolvedComparisonMapping[];
  categoryYearCounts: Record<string, number[]>;
};

export function buildSeriesKey(districtSlug: string, categorySlug: string) {
  return `${districtSlug}__${categorySlug}`;
}

export function buildChartData(
  meta: FilterMetadata,
  source: LocationChartSource,
  input: { districtSlugs?: string[]; categorySlugs?: string[]; metric?: Metric },
): ChartResponse {
  const supportsRate = meta.supportsRate;
  const metric = input.metric === "rate" && supportsRate ? "rate" : "count";
  const validDistrictSlugs = input.districtSlugs?.filter((slug) => meta.districts.some((item) => item.value === slug)) ?? [];
  const validCategorySlugs =
    input.categorySlugs?.filter((slug) => meta.categories.some((item) => item.value === slug)) ?? [];
  const districtSlugs = validDistrictSlugs.length ? validDistrictSlugs : meta.defaultDistrictSlugs;
  const categorySlugs = validCategorySlugs.length ? validCategorySlugs : meta.categories.map((category) => category.value);
  const selectedDistricts = meta.districts.filter((district) => districtSlugs.includes(district.value));
  const values = metric === "rate" && source.rates ? source.rates : source.counts;
  const yearCount = source.years.length;

  const rowByYear = new Map<number, ChartRow>();
  const districtTotals = new Map<string, number>();
  const yearTotals = new Map<number, number>();
  const latestYear = meta.years.at(-1) ?? new Date().getFullYear();

  for (const year of meta.years) {
    rowByYear.set(year, { year: String(year) });
    yearTotals.set(year, 0);
  }

  for (let yearIndex = 0; yearIndex < yearCount; yearIndex += 1) {
    const year = source.years[yearIndex];
    const row = rowByYear.get(year);

    if (!row) {
      continue;
    }

    source.districts.forEach((districtSlug, districtIndex) => {
      if (!districtSlugs.includes(districtSlug)) {
        return;
      }

      const districtValues = values[districtIndex];

      source.categories.forEach((categorySlug, categoryIndex) => {
        if (!categorySlugs.includes(categorySlug)) {
          return;
        }

        const value = districtValues[categoryIndex * yearCount + yearIndex];

        if (value === null || value === undefined) {
          return;
        }

        row[buildSeriesKey(districtSlug, categorySlug)] = value;
        yearTotals.set(year, (yearTotals.get(year) ?? 0) + value);

        if (year === latestYear) {
          districtTotals.set(districtSlug, (districtTotals.get(districtSlug) ?? 0) + value);
        }
      });
    });
  }

  const startYear = meta.years.at(0) ?? latestYear;
  const latestTotal = yearTotals.get(latestYear) ?? 0;
  const startTotal = yearTotals.get(startYear) ?? 0;
  const strongestDistrict =
    selectedDistricts
      .map((district) => ({
        label: district.label,
        value: districtTotals.get(district.value) ?? 0,
      }))
      .sort((left, right) => right.value - left.value)[0] ?? { label: "N/A", value: 0 };

  return {
    metric,
    note: meta.note,
    chartRows: meta.years.map((year) => rowByYear.get(year) ?? { year: String(year) }),
    years: meta.years,
    districts: selectedDistricts,
    categories: meta.categories,
    summary: {
      latestYear,
      latestTotal,
      startYear,
      startTotal,
      percentChange: startTotal === 0 ? 0 : ((latestTotal - startTotal) / startTotal) * 100,
      strongestDistrict,
    },
  };
}

export function buildComparisonData(
  inputs: Array<{ overview: LocationOverview; source: LocationComparisonSource }>,
): ComparisonData | null {
  const seen = new Set<string>();
  const locations = inputs.filter(({ overview }) => {
    if (seen.has(overview.slug)) {
      return false;
    }
    seen.add(overview.slug);
    return true;
  });

  if (locations.length < 2 || locations.length > 3) {
    return null;
  }

  const scope = locations[0]?.overview.scope;
  if (!scope || locations.some(({ overview }) => overview.scope !== scope)) {
    return null;
  }

  const resolvedMappingsByLocation = new Map<string, Map<string, ResolvedComparisonMapping>>();

  for (const { overview, source } of locations) {
    resolvedMappingsByLocation.set(
      overview.slug,
      new Map(source.comparisonMappings.map((mapping) => [mapping.canonicalKey, mapping])),
    );
  }

  const sharedCategories = CANONICAL_COMPARISON_CATEGORIES
    .map<ComparisonCategory | null>((canonicalCategory) => {
      const mappings = locations.map(
        ({ overview }) => resolvedMappingsByLocation.get(overview.slug)?.get(canonicalCategory.key) ?? null,
      );

      if (mappings.some((mapping) => !mapping || !isComparableMappingConfidence(mapping.confidence))) {
        return null;
      }

      const confidence = mappings.every((mapping) => mapping?.confidence === "high") ? "high" : "medium";

      return {
        label: canonicalCategory.label,
        value: canonicalCategory.key,
        shortLabel: canonicalCategory.shortLabel,
        color: canonicalCategory.color,
        isDefault: canonicalCategory.isDefault,
        sharedAcrossAll: true as const,
        confidence,
      };
    })
    .filter((category): category is ComparisonCategory => category !== null)
    .sort((left, right) => {
      const leftOrder = CANONICAL_COMPARISON_CATEGORIES.find((item) => item.key === left.value)?.sortOrder ?? 999;
      const rightOrder = CANONICAL_COMPARISON_CATEGORIES.find((item) => item.key === right.value)?.sortOrder ?? 999;
      return leftOrder - rightOrder;
    });

  const hasPopulation = (source: LocationComparisonSource) => Object.keys(source.cityPopulationByYear ?? {}).length > 0;
  const supportsRate = locations.every(({ source }) => hasPopulation(source));
  const years = [...new Set(locations.flatMap(({ overview }) => overview.years))].sort((leftYear, rightYear) => leftYear - rightYear);
  const seriesByCategory: Record<string, ComparisonSeriesRecord[]> = {};
  const methodologyByCategory: ComparisonData["methodologyByCategory"] = {};

  for (const category of sharedCategories) {
    const records: ComparisonSeriesRecord[] = [];
    const methodologyLocations: ComparisonData["methodologyByCategory"][string]["locations"] = [];

    for (const { overview, source } of locations) {
      const mapping = resolvedMappingsByLocation.get(overview.slug)?.get(category.value);
      if (!mapping) {
        continue;
      }

      overview.years.forEach((year, yearIndex) => {
        const count = mapping.sourceCategoryValues.reduce(
          (sum, categorySlug) => sum + (source.categoryYearCounts[categorySlug]?.[yearIndex] ?? 0),
          0,
        );
        const population = source.cityPopulationByYear?.[String(year)] ?? null;
        records.push({
          year,
          locationSlug: overview.slug,
          count,
          ratePer100k: supportsRate && population ? (count / population) * 100_000 : null,
        });
      });

      methodologyLocations.push({
        locationSlug: overview.slug,
        locationLabel: overview.label,
        sourceLabels: mapping.sourceCategoryValues
          .map((categoryValue) => source.categories.find((item) => item.value === categoryValue)?.label ?? null)
          .filter((label): label is string => Boolean(label)),
      });
    }

    seriesByCategory[category.value] = records.sort((leftRecord, rightRecord) =>
      leftRecord.year === rightRecord.year
        ? leftRecord.locationSlug.localeCompare(rightRecord.locationSlug)
        : leftRecord.year - rightRecord.year,
    );
    methodologyByCategory[category.value] = {
      confidence: category.confidence,
      locations: methodologyLocations,
    };
  }

  const defaultCategorySlug =
    sharedCategories.find((category) => category.isDefault)?.value ?? sharedCategories[0]?.value ?? null;

  return {
    scope,
    locations: locations.map(({ overview, source }) => ({
      slug: overview.slug,
      label: overview.label,
      scope: overview.scope,
      country: overview.country,
      years: overview.years,
      areaLabelSingular: overview.areaLabelSingular,
      areaLabelPlural: overview.areaLabelPlural,
      districtCount: overview.districtCount,
      supportsRate: hasPopulation(source),
      sources: overview.sources,
    })),
    categories: sharedCategories,
    defaultCategorySlug,
    years,
    supportsRate,
    note:
      `Only canonical categories with exact or close official equivalents across all selected ${getScopeLabel(scope, { plural: true })} are included. Rate per 100k is enabled when every selected location has a verified official yearly population series for comparison.`,
    seriesByCategory,
    methodologyByCategory,
  };
}

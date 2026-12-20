// Reads the committed SQLite database and writes the JSON the static site needs into public/data/.
import fs from "node:fs/promises";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

import type {
  FilterMetadata,
  LocationChartSource,
  LocationComparisonSource,
  LocationOverview,
} from "../src/lib/dashboard-data";
import { getLocationScope } from "../src/lib/location-config";
import { getDefaultLocationCategorySlugs } from "../src/lib/location-category-selection";

const OUT_DIR = path.join(process.cwd(), "public", "data");
const prisma = new PrismaClient({ log: ["error"] });

function toConfidence(value: string) {
  return value === "high" || value === "medium" || value === "partial" ? value : "partial";
}

async function loadLocation(slug: string) {
  return prisma.location.findUniqueOrThrow({
    where: { slug },
    include: {
      sources: { orderBy: { sortOrder: "asc" } },
      districts: { orderBy: { sortOrder: "asc" } },
      categories: { orderBy: { sortOrder: "asc" } },
      populations: true,
      records: { orderBy: [{ year: "asc" }, { id: "asc" }] },
      comparisonMappings: {
        include: {
          canonicalCategory: true,
          sourceCategories: { orderBy: { sortOrder: "asc" }, include: { category: true } },
        },
      },
    },
  });
}

type LoadedLocation = Awaited<ReturnType<typeof loadLocation>>;

function buildOverview(location: LoadedLocation, years: number[]): LocationOverview {
  return {
    slug: location.slug,
    label: location.label,
    scope: getLocationScope(location.slug),
    country: location.country,
    chartTitle: `${location.label} Crime`,
    note: location.note,
    years,
    areaLabelSingular: location.areaLabelSingular,
    areaLabelPlural: location.areaLabelPlural,
    districtCount: location.districts.length,
    categoryCount: location.categories.length,
    sources: location.sources.map((source) => ({ label: source.label, url: source.url ?? undefined })),
    supportsRate: location.records.some((record) => record.ratePer100k !== null),
  };
}

function buildMeta(location: LoadedLocation, overview: LocationOverview): FilterMetadata {
  const categories = location.categories.map((category) => ({
    label: category.label,
    value: category.slug,
    shortLabel: category.shortLabel ?? undefined,
    color: category.color ?? undefined,
    isDefault: category.isDefault,
  }));
  const districts = location.districts.map((district) => ({ label: district.label, value: district.slug }));
  const districtSlugById = new Map(location.districts.map((district) => [district.id, district.slug]));
  const categorySlugById = new Map(location.categories.map((category) => [category.id, category.slug]));
  const latestYear = overview.years.at(-1);
  const defaultCategorySlugs = getDefaultLocationCategorySlugs(categories);

  let defaultDistrictSlugs = districts.slice(0, 2).map((item) => item.value);
  if (latestYear) {
    const districtTotals = new Map<string, number>();
    for (const record of location.records) {
      const categorySlug = categorySlugById.get(record.categoryId)!;
      if (record.year !== latestYear || !defaultCategorySlugs.includes(categorySlug)) {
        continue;
      }
      const districtSlug = districtSlugById.get(record.districtId)!;
      districtTotals.set(districtSlug, (districtTotals.get(districtSlug) ?? 0) + record.count);
    }
    const topDistricts = [...districtTotals.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 2)
      .map(([districtSlug]) => districtSlug);
    if (topDistricts.length > 0) {
      defaultDistrictSlugs = topDistricts;
    }
  }

  return {
    ...overview,
    districts,
    categories,
    defaultDistrictSlugs,
    defaultCategorySlugs,
    latestYear: latestYear ?? null,
  };
}

function buildChartSource(location: LoadedLocation, years: number[]): LocationChartSource {
  const yearIndex = new Map(years.map((year, index) => [year, index]));
  const districtIndex = new Map(location.districts.map((district, index) => [district.id, index]));
  const categoryIndex = new Map(location.categories.map((category, index) => [category.id, index]));
  const width = location.categories.length * years.length;
  const supportsRate = location.records.some((record) => record.ratePer100k !== null);
  const counts = location.districts.map(() => new Array<number | null>(width).fill(null));
  const rates = supportsRate ? location.districts.map(() => new Array<number | null>(width).fill(null)) : null;

  for (const record of location.records) {
    const d = districtIndex.get(record.districtId)!;
    const offset = categoryIndex.get(record.categoryId)! * years.length + yearIndex.get(record.year)!;
    counts[d][offset] = record.count;
    if (rates) {
      rates[d][offset] = record.ratePer100k ?? 0;
    }
  }

  return {
    years,
    districts: location.districts.map((district) => district.slug),
    categories: location.categories.map((category) => category.slug),
    counts,
    rates,
  };
}

function buildComparisonSource(location: LoadedLocation, years: number[]): LocationComparisonSource {
  const yearIndex = new Map(years.map((year, index) => [year, index]));
  const categoryYearCounts: Record<string, number[]> = {};
  const categorySlugById = new Map(location.categories.map((category) => [category.id, category.slug]));

  for (const category of location.categories) {
    categoryYearCounts[category.slug] = years.map(() => 0);
  }
  for (const record of location.records) {
    categoryYearCounts[categorySlugById.get(record.categoryId)!][yearIndex.get(record.year)!] += record.count;
  }

  return {
    slug: location.slug,
    categories: location.categories.map((category) => ({ value: category.slug, label: category.label })),
    cityPopulationByYear: Object.fromEntries(
      location.populations.map((population) => [String(population.year), population.population]),
    ),
    comparisonMappings: location.comparisonMappings.map((mapping) => ({
      canonicalKey: mapping.canonicalCategory.key,
      sourceCategoryValues: mapping.sourceCategories.map((sourceCategory) => sourceCategory.category.slug),
      confidence: toConfidence(mapping.confidence),
    })),
    categoryYearCounts,
  };
}

async function writeJson(relativePath: string, value: unknown) {
  const filePath = path.join(OUT_DIR, relativePath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const body = JSON.stringify(value);
  await fs.writeFile(filePath, body);
  return body.length;
}

async function main() {
  await fs.rm(OUT_DIR, { recursive: true, force: true });
  const slugs = (await prisma.location.findMany({ orderBy: { label: "asc" }, select: { slug: true } })).map(
    (location) => location.slug,
  );
  const overviews: LocationOverview[] = [];
  let largest = { file: "", bytes: 0 };
  let total = 0;

  for (const slug of slugs) {
    const location = await loadLocation(slug);
    const years = [...new Set(location.records.map((record) => record.year))].sort((left, right) => left - right);
    const overview = buildOverview(location, years);
    overviews.push(overview);

    for (const [file, value] of [
      [`locations/${slug}/meta.json`, buildMeta(location, overview)],
      [`locations/${slug}/chart.json`, buildChartSource(location, years)],
      [`locations/${slug}/compare.json`, buildComparisonSource(location, years)],
    ] as const) {
      const bytes = await writeJson(file, value);
      total += bytes;
      if (bytes > largest.bytes) {
        largest = { file, bytes };
      }
    }
  }

  total += await writeJson("locations.json", overviews);
  console.log(
    `Exported ${slugs.length} locations to public/data (${(total / 1024).toFixed(0)} KB total, largest ${largest.file} at ${(largest.bytes / 1024).toFixed(0)} KB).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

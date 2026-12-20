import { BASE_PATH } from "@/lib/base-path";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.crime-atlas.com";

// Absolute URL for a path inside the site, including the base path when the build has one.
export function absoluteUrl(path: string) {
  return new URL(`${BASE_PATH}${path}`, SITE_URL).toString();
}

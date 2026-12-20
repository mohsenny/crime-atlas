// Empty when the site is served from the domain root. Set NEXT_PUBLIC_BASE_PATH (for example "/crime-atlas")
// to build for a subpath; next.config.ts uses the same value.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBasePath(path: string) {
  return `${BASE_PATH}${path}`;
}

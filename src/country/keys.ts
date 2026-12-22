// Disk-cache keys for Storefront reads. Pure (unit-tested): the scope (config.ts cacheScope) keeps each store's
// cached answers apart, so a UAE product page can never be served from a Saudi cache entry or the reverse.
export const queryCacheKey = (scope: string, q: string, vars: Record<string, unknown> | undefined, lang: string) =>
  `${scope}${q}|${JSON.stringify(vars ?? {})}|${lang}`;
export const productCacheKey = (scope: string, handle: string, lang: string) => `${scope}product|${handle}|${lang}`;

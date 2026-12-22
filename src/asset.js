/** Resolves a path from content.js. The single-file preview build fills __ASSETS with inlined copies. */
export const asset = (p) => globalThis.__ASSETS?.[p] ?? (/^https?:/.test(p) ? p : import.meta.env.BASE_URL + p)
export const isPreview = () => Boolean(globalThis.__ASSETS)

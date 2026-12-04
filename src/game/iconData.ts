// Vector art for the two tools. Plain SVG strings so the same drawing feeds
// the dock buttons (<img>), the custom cursor and the thrown seed (CSS bg).
const INK = '#1f2b44'

export const FEATHER_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><g transform='rotate(-38 32 32)' fill='none' stroke='${INK}' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'><path d='M32 4C45 15 46 35 35 52h-6C18 35 19 15 32 4z' fill='#fbf8f2'/><path d='M32 10v52'/><path d='M32 20l8-5M32 29l9-5M32 38l8-4M32 20l-8-5M32 29l-9-5M32 38l-8-4'/></g></svg>`

export const SEED_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><g transform='rotate(28 32 32)' stroke-linecap='round' fill='none'><path d='M32 5c14 12 15 39 0 54C17 44 18 17 32 5z' fill='#2c2f3a' stroke='${INK}' stroke-width='2.6' stroke-linejoin='round'/><path d='M32 12c5 12 5 30 0 41' stroke='#ece6d8' stroke-width='3'/><path d='M26 18c-2 11-1 23 3 31M38 18c2 11 1 23-3 31' stroke='#ece6d8' stroke-width='2.2'/></g></svg>`

export const toDataUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
export const FEATHER_DATAURI = toDataUri(FEATHER_SVG)
export const SEED_DATAURI = toDataUri(SEED_SVG)

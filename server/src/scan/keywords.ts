// Same matching rules as the frontend filter (../../../src/lib/opportunities.ts).
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Returns the keywords present in the text as whole words, ignoring case and accents. */
export function findKeywords(text: string, keywords: string[]) {
  const haystack = normalize(text)
  return keywords.filter((keyword) => {
    const escaped = normalize(keyword).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(haystack)
  })
}

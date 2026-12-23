import type { Category, Opportunity } from '../schemas/sly.schema.ts'

export type SortKey = 'score' | 'date'

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Whole-word match, so "Java" does not hit "JavaScript" and "IA" does not hit "social". */
function hasKeyword(text: string, keyword: string) {
  const escaped = normalize(keyword).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(text)
}

export function matchesKeywords(o: Opportunity, category: Category) {
  // Same rule as the backend: excluded keywords only count in the title.
  const title = normalize(o.title)
  const text = normalize([o.title, o.organization, o.location, ...o.details, ...o.reasons].join('\n'))
  return (
    !category.excludeKeywords.some((k) => hasKeyword(title, k)) &&
    (category.includeKeywords.length === 0 || category.includeKeywords.some((k) => hasKeyword(text, k)))
  )
}

export function matchesQuery(o: Opportunity, query: string) {
  const text = normalize([o.title, o.organization, o.location, ...o.details, ...o.reasons, ...o.warnings].join('\n'))
  return normalize(query).split(/\s+/).every((word) => text.includes(word))
}

export const compareBy: Record<SortKey, (a: Opportunity, b: Opportunity) => number> = {
  score: (a, b) => b.score - a.score,
  date: (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
}

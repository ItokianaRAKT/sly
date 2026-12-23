import type { SortKey } from '../lib/opportunities.ts'
import { useSly } from '../store/sly.store.ts'

export function FeedToolbar() {
  const query = useSly((s) => s.query)
  const sort = useSly((s) => s.sort)
  const setQuery = useSly((s) => s.setQuery)
  const setSort = useSly((s) => s.setSort)

  return (
    <div role="search" className="flex w-full gap-2 sm:w-auto">
      <input
        type="search"
        className="field py-1.5 sm:w-44"
        placeholder="Rechercher…"
        aria-label="Rechercher dans les opportunités"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <select
        className="field w-auto py-1.5"
        aria-label="Trier par"
        value={sort}
        onChange={(e) => setSort(e.target.value as SortKey)}
      >
        <option value="score">Pertinence</option>
        <option value="date">Date</option>
      </select>
    </div>
  )
}

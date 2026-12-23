import { compareBy, matchesQuery } from '../lib/opportunities.ts'
import { useNow } from '../lib/time.ts'
import type { Opportunity } from '../schemas/sly.schema.ts'
import { useSly } from '../store/sly.store.ts'
import { OpportunityCard } from './OpportunityCard.tsx'

type Props = {
  /** Offers of the active tab that pass its keywords. */
  opportunities: Opportunity[]
  hiddenCount: number
}

export function OpportunityFeed({ opportunities, hiddenCount }: Props) {
  const query = useSly((s) => s.query)
  const sort = useSly((s) => s.sort)
  const now = useNow()
  const shown = opportunities.filter((o) => matchesQuery(o, query)).sort(compareBy[sort])

  return (
    <section aria-labelledby="feed-title" className="min-w-0">
      <h2 id="feed-title" className="sr-only">
        Opportunités
      </h2>
      <ul className="space-y-3.5">
        {shown.map((o) => (
          <li key={o.id}>
            <OpportunityCard opportunity={o} now={now} />
          </li>
        ))}
      </ul>
      {shown.length === 0 && (
        <p className="card text-muted p-8 text-center text-sm">
          {opportunities.length > 0
            ? 'Aucune opportunité ne correspond à votre recherche.'
            : hiddenCount > 0
              ? 'Vos mots-clés masquent toutes les opportunités de cette vue.'
              : 'Aucune opportunité pour l’instant. Ajoutez des sources, puis actualisez.'}
        </p>
      )}
      {hiddenCount > 0 && (
        <p className="text-muted mt-3 text-sm">
          {hiddenCount > 1 ? `${hiddenCount} offres masquées` : '1 offre masquée'} par vos mots-clés.
        </p>
      )}
    </section>
  )
}

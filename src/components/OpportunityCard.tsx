import { formatRelative } from '../lib/time.ts'
import type { Opportunity } from '../schemas/sly.schema.ts'
import { useSly } from '../store/sly.store.ts'

export function OpportunityCard({ opportunity: o, now }: { opportunity: Opportunity; now: number }) {
  const setIgnored = useSly((s) => s.setIgnored)
  const toggleId = `toggle-${o.id}`

  function toggleIgnored() {
    void setIgnored(o.id, !o.ignored)
    // The clicked button is replaced by its counterpart: keep keyboard focus on it.
    requestAnimationFrame(() => document.getElementById(toggleId)?.focus())
  }

  if (o.ignored) {
    return (
      <div className="card flex items-center gap-3 px-3.5 py-2 text-sm">
        <p className="text-muted min-w-0 flex-1 truncate">Offre ignorée : {o.title}</p>
        <button
          type="button"
          id={toggleId}
          className="btn-secondary py-1.5"
          aria-label={`Annuler, rétablir ${o.title}`}
          onClick={toggleIgnored}
        >
          Annuler
        </button>
      </div>
    )
  }

  return (
    <article className="card p-3.5">
      <div className="flex items-start justify-between gap-4">
        <h3 className="min-w-0 font-semibold break-words">{o.title}</h3>
        <span className="bg-cobalt shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold text-white">
          {o.score}% Match
        </span>
      </div>
      <p className="text-muted text-sm">
        {o.organization} • {o.location}
      </p>
      <p className="text-muted mt-1 text-xs">
        {[`Publié ${formatRelative(o.publishedAt, now)}`, ...o.details].join(' • ')}
      </p>
      <div className="mt-2.5 grid gap-2.5 text-xs leading-relaxed sm:grid-flow-col sm:auto-cols-fr">
        <Points title="Pourquoi ça match :" items={o.reasons} className="bg-match" />
        <Points title="Points de vigilance :" items={o.warnings} className="bg-warn text-warn-ink" />
      </div>
      <div className="mt-3 flex justify-end gap-2.5">
        <button
          type="button"
          id={toggleId}
          className="btn-secondary px-3 py-1.5 text-xs"
          aria-label={`Ignorer ${o.title}`}
          onClick={toggleIgnored}
        >
          Ignorer
        </button>
        <a
          className="btn-primary px-3 py-1.5 text-xs"
          href={o.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ouvrir l'offre ${o.title} (nouvel onglet)`}
        >
          Ouvrir l'offre
        </a>
      </div>
    </article>
  )
}

function Points({ title, items, className }: { title: string; items: string[]; className: string }) {
  if (items.length === 0) return null
  return (
    <div className={`rounded-lg p-2 ${className}`}>
      <h4 className="font-semibold">{title}</h4>
      <ul>
        {items.map((item) => (
          <li key={item} className="before:content-['•_']">
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

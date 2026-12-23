import { useId, useState, type SubmitEvent } from 'react'
import { SafeUrlSchema, type Category } from '../schemas/sly.schema.ts'
import { useSly } from '../store/sly.store.ts'
import { TrashIcon } from './Icons.tsx'
import { KeywordEditor } from './KeywordEditor.tsx'

const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

export function SourcesPanel() {
  const categories = useSly((s) => s.categories)
  const activeId = useSly((s) => s.activeCategoryId)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const category = categories.find((c) => c.id === (activeId ?? pickedId)) ?? categories[0]

  return (
    <aside aria-labelledby="panel-title" className="card p-4 max-lg:order-last">
      <h2 id="panel-title" className="border-line border-b pb-4 text-lg font-semibold">
        Sources & Critères
      </h2>
      {!category && <p className="text-muted pt-4 text-sm">Créez une catégorie pour suivre des sources.</p>}
      {category && !activeId && (
        <label className="mt-4 block text-sm font-semibold">
          Catégorie à modifier
          <select
            className="field mt-2 font-normal"
            value={category.id}
            onChange={(e) => setPickedId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {/* Keyed so drafts and errors never leak from one category to another. */}
      {category && <CategoryCriteria key={category.id} category={category} />}
    </aside>
  )
}

function CategoryCriteria({ category }: { category: Category }) {
  const updateCategory = useSly((s) => s.updateCategory)
  const { id, sources, includeKeywords, excludeKeywords } = category

  return (
    <div className="divide-line divide-y *:py-4 *:last:pb-0">
      <section>
        <h3 className="mb-2 text-sm font-semibold">Flux & Sources</h3>
        <SourceForm category={category} />
        <ul className="divide-line mt-2 divide-y">
          {sources.map(({ url }) => (
            <li key={url} className="flex items-center gap-2 py-1 pl-1.5 text-sm">
              <span className="min-w-0 flex-1 truncate" title={url}>
                {displayUrl(url)}
              </span>
              <button
                type="button"
                className="text-muted hover:text-ink rounded-md p-1.5"
                aria-label={`Supprimer la source ${displayUrl(url)}`}
                onClick={() => updateCategory(id, { sources: sources.filter((s) => s.url !== url) })}
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
        {sources.length === 0 && <p className="text-muted text-sm">Aucune source pour l’instant.</p>}
      </section>
      <KeywordEditor
        title="Mots-clés inclus"
        tone="include"
        keywords={includeKeywords}
        otherKeywords={excludeKeywords}
        onChange={(keywords) => updateCategory(id, { includeKeywords: keywords })}
      />
      <KeywordEditor
        title="Mots-clés exclus"
        tone="exclude"
        keywords={excludeKeywords}
        otherKeywords={includeKeywords}
        onChange={(keywords) => updateCategory(id, { excludeKeywords: keywords })}
      />
    </div>
  )
}

function SourceForm({ category }: { category: Category }) {
  const updateCategory = useSly((s) => s.updateCategory)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const errorId = useId()

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = SafeUrlSchema.safeParse(value)
    if (!result.success) return setError(result.error.issues[0]?.message)
    if (category.sources.some((s) => s.url === result.data)) return setError('Cette source est déjà suivie.')
    void updateCategory(category.id, { sources: [...category.sources, { url: result.data }] })
    setValue('')
    setError(undefined)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-2">
        <input
          className="field"
          type="url"
          placeholder="https://…"
          aria-label="URL de la source"
          aria-invalid={!!error}
          aria-describedby={error && errorId}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(undefined)
          }}
        />
        <button className="btn-primary">Ajouter</button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-warn-ink mt-1.5 text-sm">
          {error}
        </p>
      )}
    </form>
  )
}

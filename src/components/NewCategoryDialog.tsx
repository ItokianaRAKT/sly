import { useState, type RefObject, type SubmitEvent } from 'react'
import { NewCategorySchema } from '../schemas/sly.schema.ts'
import { useSly } from '../store/sly.store.ts'

export function NewCategoryDialog({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  const categories = useSly((s) => s.categories)
  const addCategory = useSly((s) => s.addCategory)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = NewCategorySchema.safeParse({ name })
    if (!result.success) return setError(result.error.issues[0]?.message)
    if (categories.some((c) => c.name.toLowerCase() === result.data.name.toLowerCase()))
      return setError('Cette catégorie existe déjà.')
    setSaving(true)
    const saved = await addCategory(result.data.name)
    setSaving(false)
    if (saved) ref.current?.close()
    else setError('La catégorie n’a pas pu être créée. Réessayez.')
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="new-category-title"
      className="card text-ink backdrop:bg-ink/40 m-auto w-full max-w-sm p-5"
      onClose={() => {
        setName('')
        setError(undefined)
      }}
    >
      <form onSubmit={submit} noValidate>
        <h2 id="new-category-title" className="text-lg font-semibold">
          Nouvelle catégorie
        </h2>
        <label className="mt-4 block text-sm font-semibold">
          Nom
          <input
            className="field mt-2 font-normal"
            placeholder="Ex. : Concours, Alternances…"
            aria-invalid={!!error}
            aria-describedby={error && 'new-category-error'}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(undefined)
            }}
          />
        </label>
        {error && (
          <p id="new-category-error" role="alert" className="text-warn-ink mt-1.5 text-sm">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => ref.current?.close()}>
            Annuler
          </button>
          <button className="btn-primary" disabled={saving}>
            Créer
          </button>
        </div>
      </form>
    </dialog>
  )
}

import { useId, useState, type SubmitEvent } from 'react'
import { KeywordSchema } from '../schemas/sly.schema.ts'
import { CloseIcon, PlusIcon } from './Icons.tsx'

type Props = {
  title: string
  tone: 'include' | 'exclude'
  keywords: string[]
  otherKeywords: string[]
  onChange: (keywords: string[]) => void
}

const tones = {
  include: 'border-line bg-canvas text-ink',
  exclude: 'border-warn-line bg-warn text-warn-ink',
}

export function KeywordEditor({ title, tone, keywords, otherKeywords, onChange }: Props) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const errorId = useId()

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = KeywordSchema.safeParse(value)
    if (!result.success) return setError(result.error.issues[0]?.message)
    const isSame = (k: string) => k.toLowerCase() === result.data.toLowerCase()
    if (keywords.some(isSame)) return setError('Ce mot-clé est déjà dans la liste.')
    if (otherKeywords.some(isSame)) return setError('Ce mot-clé est déjà dans l’autre liste.')
    onChange([...keywords, result.data])
    setValue('')
    setError(undefined)
  }

  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="flex flex-wrap gap-2">
        {keywords.map((keyword) => (
          <li
            key={keyword}
            className={`flex max-w-full items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5 text-xs font-medium ${tones[tone]}`}
          >
            <span className="truncate">{keyword}</span>
            <button
              type="button"
              className="rounded-full p-1 hover:bg-black/10"
              aria-label={`Retirer ${keyword}`}
              onClick={() => onChange(keywords.filter((k) => k !== keyword))}
            >
              <CloseIcon />
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={submit}
        noValidate
        className="border-line focus-within:border-cobalt mt-2 flex w-44 items-center rounded-full border border-dashed pr-1 pl-2.5"
      >
        <input
          className="min-w-0 flex-1 bg-transparent py-1 text-xs placeholder:text-muted"
          placeholder="Ajouter un mot-clé"
          aria-label={`Ajouter aux ${title.toLowerCase()}`}
          aria-invalid={!!error}
          aria-describedby={error && errorId}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(undefined)
          }}
        />
        <button className="text-muted hover:text-ink rounded-full p-0.5" aria-label="Valider le mot-clé">
          <PlusIcon />
        </button>
      </form>
      {error && (
        <p id={errorId} role="alert" className="text-warn-ink mt-1.5 text-sm">
          {error}
        </p>
      )}
    </section>
  )
}

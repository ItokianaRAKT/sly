import { useRef } from 'react'
import { useSly } from '../store/sly.store.ts'
import { PlusIcon } from './Icons.tsx'
import { NewCategoryDialog } from './NewCategoryDialog.tsx'

export function CategoryTabs({ total }: { total: number }) {
  const categories = useSly((s) => s.categories)
  const activeId = useSly((s) => s.activeCategoryId)
  const selectCategory = useSly((s) => s.selectCategory)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const tabs = [{ id: null, name: `Toutes (${total})` }, ...categories]

  return (
    <>
      <nav aria-label="Catégories" className="flex min-w-0 flex-wrap gap-1">
        {tabs.map(({ id, name }) => (
          <button
            key={id ?? 'all'}
            type="button"
            aria-current={id === activeId || undefined}
            className="text-muted hover:text-ink aria-current:bg-navy max-w-60 truncate rounded-full px-3 py-1.5 text-sm font-medium transition-colors aria-current:text-white"
            onClick={() => selectCategory(id)}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          className="text-muted hover:text-ink flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
          onClick={() => dialogRef.current?.showModal()}
        >
          <PlusIcon />
          Nouvelle catégorie
        </button>
      </nav>
      <NewCategoryDialog ref={dialogRef} />
    </>
  )
}

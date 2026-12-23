import { useEffect } from 'react'
import { CategoryTabs } from './components/CategoryTabs.tsx'
import { SourcesPanel } from './components/SourcesPanel.tsx'
import { useSly } from './store/sly.store.ts'

export function App() {
  const load = useSly((s) => s.load)
  const total = useSly((s) => s.opportunities.length)

  useEffect(() => {
    void load()
  }, [load])

  return (
    <main className="mx-auto max-w-[1240px] px-4 py-6">
      <div className="border-line border-b pb-2">
        <CategoryTabs total={total} />
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[366px_1fr]">
        <SourcesPanel />
      </div>
    </main>
  )
}

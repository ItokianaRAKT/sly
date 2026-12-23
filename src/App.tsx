import { useEffect } from 'react'
import { subscribeToOpportunities } from './api/index.ts'
import { CategoryTabs } from './components/CategoryTabs.tsx'
import { FeedToolbar } from './components/FeedToolbar.tsx'
import { Header } from './components/Header.tsx'
import { CloseIcon } from './components/Icons.tsx'
import { OpportunityFeed } from './components/OpportunityFeed.tsx'
import { SourcesPanel } from './components/SourcesPanel.tsx'
import { matchesKeywords } from './lib/opportunities.ts'
import { useSly } from './store/sly.store.ts'

export function App() {
  const load = useSly((s) => s.load)
  const receiveOpportunity = useSly((s) => s.receiveOpportunity)
  const status = useSly((s) => s.status)

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => subscribeToOpportunities(receiveOpportunity), [receiveOpportunity])

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[1240px] px-4 py-6">
        <NoticeBar />
        {status === 'loading' && <p className="text-muted text-sm">Chargement…</p>}
        {status === 'error' && (
          <button type="button" className="btn-primary" onClick={load}>
            Réessayer
          </button>
        )}
        {status === 'ready' && <Dashboard />}
      </main>
    </>
  )
}

function Dashboard() {
  const { categories, opportunities, justIgnored, activeCategoryId } = useSly()

  const current = opportunities.filter((o) => !o.ignored || justIgnored.includes(o.id))
  const matching = current.filter((o) => {
    const category = categories.find((c) => c.id === o.categoryId)
    return !category || matchesKeywords(o, category)
  })
  const inView = (o: { categoryId: string }) => !activeCategoryId || o.categoryId === activeCategoryId
  const visible = matching.filter(inView)

  return (
    <>
      <div className="border-line flex flex-wrap items-center justify-between gap-3 border-b pb-2">
        <CategoryTabs total={matching.filter((o) => !o.ignored).length} />
        <FeedToolbar />
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[366px_minmax(0,1fr)]">
        <SourcesPanel />
        <OpportunityFeed opportunities={visible} hiddenCount={current.filter(inView).length - visible.length} />
      </div>
    </>
  )
}

function NoticeBar() {
  const notice = useSly((s) => s.notice)
  const dismissNotice = useSly((s) => s.dismissNotice)

  return (
    <div role="status">
      {notice && (
        <div
          className={`mb-4 flex items-center gap-3 rounded-lg border px-3.5 py-2 text-sm font-medium ${
            notice.kind === 'error' ? 'border-warn-line bg-warn text-warn-ink' : 'border-cyan bg-match text-ink'
          }`}
        >
          <p className="min-w-0 flex-1">{notice.text}</p>
          <button type="button" className="rounded-md p-1.5 hover:bg-black/10" aria-label="Fermer" onClick={dismissNotice}>
            <CloseIcon />
          </button>
        </div>
      )}
    </div>
  )
}

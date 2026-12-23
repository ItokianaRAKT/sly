import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api/index.ts'
import { ApiError } from '../api/client.ts'
import type { SortKey } from '../lib/opportunities.ts'
import type { Category, CategoryPatch, Opportunity, ScanStatus } from '../schemas/sly.schema.ts'

const UiPreferencesSchema = z.object({
  activeCategoryId: z.string().nullable(),
  sort: z.enum(['score', 'date']),
})

type Notice = { kind: 'info' | 'error'; text: string }

type SlyState = z.infer<typeof UiPreferencesSchema> & {
  status: 'loading' | 'ready' | 'error'
  notice: Notice | null
  categories: Category[]
  opportunities: Opportunity[]
  /** Ignored since the page was opened: still shown as a one-line row with an undo. */
  justIgnored: string[]
  scan: ScanStatus | null
  scanning: boolean
  query: string
  load: () => Promise<void>
  selectCategory: (id: string | null) => void
  addCategory: (name: string) => Promise<boolean>
  updateCategory: (id: string, patch: CategoryPatch) => Promise<void>
  setIgnored: (id: string, ignored: boolean) => Promise<void>
  runScan: () => Promise<void>
  receiveOpportunity: (opportunity: Opportunity) => void
  setQuery: (query: string) => void
  setSort: (sort: SortKey) => void
  dismissNotice: () => void
}

const errorNotice = (error: unknown): Notice => {
  if (!(error instanceof ApiError)) console.error(error)
  return { kind: 'error', text: error instanceof ApiError ? error.message : 'Une erreur est survenue.' }
}

/** Puts new offers first and replaces the ones already known. */
const mergeOpportunities = (known: Opportunity[], incoming: Opportunity[]) => [
  ...incoming,
  ...known.filter((k) => !incoming.some((o) => o.id === k.id)),
]

export const useSly = create<SlyState>()(
  persist(
    (set, get) => ({
      status: 'loading',
      notice: null,
      categories: [],
      opportunities: [],
      justIgnored: [],
      scan: null,
      scanning: false,
      query: '',
      activeCategoryId: null,
      sort: 'score',

      load: async () => {
        if (get().status === 'error') set({ status: 'loading', notice: null })
        try {
          const [categories, opportunities, scan] = await Promise.all([
            api.listCategories(),
            api.listOpportunities(),
            api.getScanStatus(),
          ])
          set((s) => ({
            status: 'ready',
            categories,
            opportunities,
            scan,
            activeCategoryId: categories.some((c) => c.id === s.activeCategoryId) ? s.activeCategoryId : null,
          }))
        } catch (error) {
          set((s) => ({ status: s.status === 'ready' ? 'ready' : 'error', notice: errorNotice(error) }))
        }
      },

      selectCategory: (activeCategoryId) => set({ activeCategoryId }),

      addCategory: async (name) => {
        try {
          const category = await api.createCategory({ name })
          set((s) => ({ categories: [...s.categories, category], activeCategoryId: category.id }))
          return true
        } catch (error) {
          set({ notice: errorNotice(error) })
          return false
        }
      },

      // Optimistic, so quick successive edits build on each other; a failure restores the server state.
      updateCategory: async (id, patch) => {
        set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))
        try {
          await api.updateCategory(id, patch)
        } catch (error) {
          await get().load()
          set({ notice: errorNotice(error) })
        }
      },

      setIgnored: async (id, ignored) => {
        set((s) => ({
          opportunities: s.opportunities.map((o) => (o.id === id ? { ...o, ignored } : o)),
          justIgnored: ignored ? [...s.justIgnored, id] : s.justIgnored.filter((i) => i !== id),
        }))
        try {
          await api.updateOpportunity(id, { ignored })
        } catch (error) {
          await get().load()
          set({ notice: errorNotice(error) })
        }
      },

      runScan: async () => {
        if (get().scanning) return
        set({ scanning: true, notice: null })
        try {
          const { newOpportunities: found, ...scan } = await api.runScan()
          const first = found[0]
          const category = get().categories.find((c) => c.id === first?.categoryId)?.name
          set((s) => ({
            scan,
            opportunities: mergeOpportunities(s.opportunities, found),
            notice: {
              kind: 'info',
              text: !first
                ? 'Scan terminé : aucune nouvelle opportunité.'
                : found.length > 1
                  ? `Scan terminé : ${found.length} nouvelles opportunités.`
                  : `Nouvelle opportunité${category ? ` dans « ${category} »` : ''} : ${first.title}`,
            },
          }))
        } catch (error) {
          set({ notice: errorNotice(error) })
        } finally {
          set({ scanning: false })
        }
      },

      receiveOpportunity: (opportunity) =>
        set((s) => ({ opportunities: mergeOpportunities(s.opportunities, [opportunity]) })),

      setQuery: (query) => set({ query }),
      setSort: (sort) => set({ sort }),
      dismissNotice: () => set({ notice: null }),
    }),
    {
      // UI preferences only: never store tokens, keys or server data here.
      name: 'sly-ui',
      partialize: ({ activeCategoryId, sort }) => ({ activeCategoryId, sort }),
      merge: (saved, initial) => ({ ...initial, ...UiPreferencesSchema.safeParse(saved).data }),
    },
  ),
)

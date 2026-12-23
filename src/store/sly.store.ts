import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../api/index.ts'
import { ApiError } from '../api/client.ts'
import type { Category, CategoryPatch, Opportunity } from '../schemas/sly.schema.ts'

const UiPreferencesSchema = z.object({
  activeCategoryId: z.string().nullable(),
})

type Notice = { kind: 'info' | 'error'; text: string }

type SlyState = z.infer<typeof UiPreferencesSchema> & {
  status: 'loading' | 'ready' | 'error'
  notice: Notice | null
  categories: Category[]
  opportunities: Opportunity[]
  load: () => Promise<void>
  selectCategory: (id: string | null) => void
  addCategory: (name: string) => Promise<boolean>
  updateCategory: (id: string, patch: CategoryPatch) => Promise<void>
  dismissNotice: () => void
}

const errorNotice = (error: unknown): Notice => {
  if (!(error instanceof ApiError)) console.error(error)
  return { kind: 'error', text: error instanceof ApiError ? error.message : 'Une erreur est survenue.' }
}

export const useSly = create<SlyState>()(
  persist(
    (set, get) => ({
      status: 'loading',
      notice: null,
      categories: [],
      opportunities: [],
      activeCategoryId: null,

      load: async () => {
        if (get().status === 'error') set({ status: 'loading', notice: null })
        try {
          const [categories, opportunities] = await Promise.all([api.listCategories(), api.listOpportunities()])
          set((s) => ({
            status: 'ready',
            categories,
            opportunities,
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

      dismissNotice: () => set({ notice: null }),
    }),
    {
      // UI preferences only: never store tokens, keys or server data here.
      name: 'sly-ui',
      partialize: ({ activeCategoryId }) => ({ activeCategoryId }),
      merge: (saved, initial) => ({ ...initial, ...UiPreferencesSchema.safeParse(saved).data }),
    },
  ),
)

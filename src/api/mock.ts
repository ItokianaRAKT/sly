import { z } from 'zod'
import { persist } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'
import { seedCategories, seedOpportunities } from '../data/seed.ts'
import {
  CategorySchema,
  OpportunitySchema,
  type Category,
  type CategoryPatch,
  type NewCategory,
} from '../schemas/sly.schema.ts'
import { ApiError, type Transport } from './client.ts'

const DemoSchema = z.object({
  categories: z.array(CategorySchema),
  opportunities: z.array(OpportunitySchema),
})

// In-browser stand-in for the backend database; corrupted storage falls back to the seed.
const db = createStore<z.infer<typeof DemoSchema>>()(
  persist(
    () => ({ categories: seedCategories, opportunities: seedOpportunities() }),
    {
      name: 'sly-demo',
      merge: (saved, seed) => DemoSchema.safeParse(saved).data ?? seed,
    },
  ),
)

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Same contract as the HTTP transport, documented in README.md. */
export const mockTransport: Transport = async (method, path, body) => {
  await delay(200)
  const { categories, opportunities } = db.getState()
  const [resource, id] = path.split('/').slice(1).map(decodeURIComponent)

  switch (`${method} /${resource}${id ? '/:id' : ''}`) {
    case 'GET /categories':
      return categories
    case 'POST /categories': {
      const category: Category = {
        id: crypto.randomUUID(),
        name: (body as NewCategory).name,
        sources: [],
        includeKeywords: [],
        excludeKeywords: [],
      }
      db.setState({ categories: [...categories, category] })
      return category
    }
    case 'PATCH /categories/:id': {
      const category = categories.find((c) => c.id === id)
      if (!category) break
      const updated = { ...category, ...(body as CategoryPatch) }
      db.setState({ categories: categories.map((c) => (c.id === id ? updated : c)) })
      return updated
    }
    case 'GET /opportunities':
      return opportunities
  }
  throw new ApiError('Ressource introuvable.')
}

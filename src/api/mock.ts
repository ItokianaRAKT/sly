import { z } from 'zod'
import { persist } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'
import { demoFinds, seedCategories, seedOpportunities } from '../data/seed.ts'
import {
  CategorySchema,
  OpportunitySchema,
  type Category,
  type CategoryPatch,
  type NewCategory,
  type OpportunityPatch,
  type ScanResult,
  type ScanStatus,
} from '../schemas/sly.schema.ts'
import { ApiError, type Transport } from './client.ts'

const DemoSchema = z.object({
  categories: z.array(CategorySchema),
  opportunities: z.array(OpportunitySchema),
  manualScanAt: z.iso.datetime().nullable(),
})

type Demo = z.infer<typeof DemoSchema>

// In-browser stand-in for the backend database; corrupted storage falls back to the seed.
const db = createStore<Demo>()(
  persist(
    (): Demo => ({ categories: seedCategories, opportunities: seedOpportunities(), manualScanAt: null }),
    {
      name: 'sly-demo',
      merge: (saved, seed) => DemoSchema.safeParse(saved).data ?? seed,
    },
  ),
)

/** The daily scan is assumed to have run at 08:00 local time. */
function scanStatus(): ScanStatus {
  const daily = new Date()
  daily.setHours(8, 0, 0, 0)
  if (daily.getTime() > Date.now()) daily.setDate(daily.getDate() - 1)
  const last = daily.toISOString()
  daily.setDate(daily.getDate() + 1)
  const manual = db.getState().manualScanAt
  return { lastScanAt: manual && manual > last ? manual : last, nextScanAt: daily.toISOString() }
}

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
    case 'PATCH /opportunities/:id': {
      const opportunity = opportunities.find((o) => o.id === id)
      if (!opportunity) break
      const updated = { ...opportunity, ...(body as OpportunityPatch) }
      db.setState({ opportunities: opportunities.map((o) => (o.id === id ? updated : o)) })
      return updated
    }
    case 'GET /scans/:id':
      return scanStatus()
    case 'POST /scans': {
      await delay(1200)
      const { opportunities: known } = db.getState()
      const found = demoFinds().filter((o) => !known.some((k) => k.id === o.id)).slice(0, 1)
      db.setState({ opportunities: [...found, ...known], manualScanAt: new Date().toISOString() })
      return { ...scanStatus(), newOpportunities: found } satisfies ScanResult
    }
  }
  throw new ApiError('Ressource introuvable.')
}

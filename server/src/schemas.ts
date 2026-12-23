// API contract: keep in sync with ../../src/schemas/sly.schema.ts (contract.test.ts checks it).
import { z } from 'zod'

export const SafeUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .transform((value, ctx) => {
    const url = URL.canParse(value) ? new URL(value) : null
    if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) {
      ctx.addIssue({ code: 'custom', message: 'URL http(s) sans identifiants attendue.' })
      return z.NEVER
    }
    return url.href
  })

const KeywordsSchema = z.array(z.string().trim().min(1).max(40)).max(50)

export const NewCategorySchema = z.object({ name: z.string().trim().min(1).max(40) })

export const CategoryPatchSchema = z
  .object({
    sources: z.array(z.object({ url: SafeUrlSchema })).max(30),
    includeKeywords: KeywordsSchema,
    excludeKeywords: KeywordsSchema,
  })
  .partial()

export const OpportunityPatchSchema = z.object({ ignored: z.boolean() })

export type CategoryPatch = z.infer<typeof CategoryPatchSchema>
export type Category = Required<CategoryPatch> & { id: string; name: string }

export type Opportunity = {
  id: string
  categoryId: string
  title: string
  organization: string
  location: string
  publishedAt: string
  details: string[]
  score: number
  reasons: string[]
  warnings: string[]
  url: string
  ignored: boolean
}

import { z } from 'zod'

/** Accepts absolute http(s) URLs only and returns the normalized href, safe to use as a link. */
export const SafeUrlSchema = z
  .string()
  .trim()
  .min(1, 'Saisissez une URL.')
  .max(2048, 'URL trop longue.')
  .transform((value, ctx) => {
    const url = URL.canParse(value) ? new URL(value) : null
    if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
      ctx.addIssue({ code: 'custom', message: 'URL invalide : elle doit commencer par https:// ou http://.' })
      return z.NEVER
    }
    if (url.username || url.password) {
      ctx.addIssue({ code: 'custom', message: "L'URL ne doit pas contenir d'identifiants." })
      return z.NEVER
    }
    return url.href
  })

export const KeywordSchema = z
  .string()
  .trim()
  .min(1, 'Saisissez un mot-clé.')
  .max(40, '40 caractères maximum.')

const IdSchema = z.string().min(1).max(100)

export const SourceSchema = z.object({ url: SafeUrlSchema })

export const NewCategorySchema = z.object({
  name: z.string().trim().min(1, 'Donnez un nom à la catégorie.').max(40, '40 caractères maximum.'),
})

export const CategorySchema = NewCategorySchema.extend({
  id: IdSchema,
  sources: z.array(SourceSchema),
  includeKeywords: z.array(KeywordSchema),
  excludeKeywords: z.array(KeywordSchema),
})

export const CategoryPatchSchema = CategorySchema.pick({
  sources: true,
  includeKeywords: true,
  excludeKeywords: true,
}).partial()

export const OpportunitySchema = z.object({
  id: IdSchema,
  categoryId: IdSchema,
  title: z.string().min(1),
  organization: z.string().min(1),
  location: z.string().min(1),
  publishedAt: z.iso.datetime({ offset: true }),
  details: z.array(z.string()),
  score: z.number().int().min(0).max(100),
  reasons: z.array(z.string()),
  warnings: z.array(z.string()),
  url: SafeUrlSchema,
  ignored: z.boolean(),
})

export const OpportunityPatchSchema = OpportunitySchema.pick({ ignored: true })

export const ScanStatusSchema = z.object({
  lastScanAt: z.iso.datetime({ offset: true }),
  nextScanAt: z.iso.datetime({ offset: true }),
})

export const ScanResultSchema = ScanStatusSchema.extend({
  newOpportunities: z.array(OpportunitySchema),
})

export type Category = z.infer<typeof CategorySchema>
export type CategoryPatch = z.infer<typeof CategoryPatchSchema>
export type NewCategory = z.infer<typeof NewCategorySchema>
export type Opportunity = z.infer<typeof OpportunitySchema>
export type OpportunityPatch = z.infer<typeof OpportunityPatchSchema>
export type ScanStatus = z.infer<typeof ScanStatusSchema>
export type ScanResult = z.infer<typeof ScanResultSchema>

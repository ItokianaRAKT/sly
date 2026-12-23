import { z } from 'zod'
import {
  CategoryPatchSchema,
  CategorySchema,
  NewCategorySchema,
  OpportunityPatchSchema,
  OpportunitySchema,
  ScanResultSchema,
  ScanStatusSchema,
  type CategoryPatch,
  type NewCategory,
  type OpportunityPatch,
} from '../schemas/sly.schema.ts'

export class ApiError extends Error {
  override name = 'ApiError'
}

/** Sends one request and returns the raw, still untrusted, payload. */
export type Transport = (method: string, path: string, body?: unknown) => Promise<unknown>

export function createApi(send: Transport) {
  async function request<T>(schema: z.ZodType<T>, method: string, path: string, body?: unknown) {
    const result = schema.safeParse(await send(method, path, body))
    if (!result.success) {
      console.error(`Invalid response for ${method} ${path}`, z.prettifyError(result.error))
      throw new ApiError('Réponse inattendue du serveur.')
    }
    return result.data
  }

  return {
    listCategories: () => request(z.array(CategorySchema), 'GET', '/categories'),
    createCategory: (input: NewCategory) =>
      request(CategorySchema, 'POST', '/categories', NewCategorySchema.parse(input)),
    updateCategory: (id: string, patch: CategoryPatch) =>
      request(CategorySchema, 'PATCH', `/categories/${encodeURIComponent(id)}`, CategoryPatchSchema.parse(patch)),
    listOpportunities: () => request(z.array(OpportunitySchema), 'GET', '/opportunities'),
    updateOpportunity: (id: string, patch: OpportunityPatch) =>
      request(
        OpportunitySchema,
        'PATCH',
        `/opportunities/${encodeURIComponent(id)}`,
        OpportunityPatchSchema.parse(patch),
      ),
    getScanStatus: () => request(ScanStatusSchema, 'GET', '/scans/latest'),
    runScan: () => request(ScanResultSchema, 'POST', '/scans'),
  }
}

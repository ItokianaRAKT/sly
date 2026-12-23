import { z } from 'zod'
import { OpportunitySchema, type Opportunity } from '../schemas/sly.schema.ts'
import { ApiError, type Transport } from './client.ts'

const httpMessages: Record<number, string> = {
  401: 'Accès refusé par le serveur.',
  403: 'Accès refusé par le serveur.',
  404: 'Ressource introuvable.',
  429: 'Trop de requêtes. Réessayez dans un instant.',
}

export const httpTransport =
  (baseUrl: string): Transport =>
  async (method, path, body, timeoutMs = 10_000) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(baseUrl + path, {
        method,
        headers: { Accept: 'application/json', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      if (!response.ok)
        throw new ApiError(httpMessages[response.status] ?? `Le serveur a répondu avec une erreur (${response.status}).`)
      return await response.json()
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (controller.signal.aborted) throw new ApiError('Le serveur met trop de temps à répondre.')
      if (error instanceof SyntaxError) throw new ApiError('Réponse inattendue du serveur.')
      throw new ApiError('Serveur injoignable. Vérifiez votre connexion.')
    } finally {
      clearTimeout(timer)
    }
  }

const EventSchema = z
  .string()
  .transform((text, ctx) => {
    try {
      return JSON.parse(text) as unknown
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Invalid JSON' })
      return z.NEVER
    }
  })
  .pipe(OpportunitySchema)

/** Listens for `opportunity` events; the browser reconnects by itself. Returns the unsubscribe function. */
export function openEventStream(baseUrl: string, onOpportunity: (opportunity: Opportunity) => void) {
  const stream = new EventSource(`${baseUrl}/events`)
  stream.addEventListener('opportunity', (event) => {
    const result = EventSchema.safeParse(event.data)
    if (result.success) onOpportunity(result.data)
    else console.error('Invalid opportunity event', z.prettifyError(result.error))
  })
  return () => stream.close()
}

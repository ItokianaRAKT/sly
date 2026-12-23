import { EventEmitter } from 'node:events'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { csrf } from 'hono/csrf'
import { HTTPException } from 'hono/http-exception'
import { secureHeaders } from 'hono/secure-headers'
import { streamSSE } from 'hono/streaming'
import type { z } from 'zod'
import type { Db } from './db.ts'
import type { Scanner } from './scan/scan.ts'
import { dailySlots } from './scan/schedule.ts'
import { CategoryPatchSchema, NewCategorySchema, OpportunityPatchSchema, type Opportunity } from './schemas.ts'
import { rateLimit } from './security/rate-limit.ts'
import { assertPublicUrl, UrlGuardError } from './security/url-guard.ts'

const WEB_ORIGIN = 'http://localhost:5173'

async function readBody<T>(c: Context, schema: z.ZodType<T>) {
  const result = schema.safeParse(await c.req.json().catch(() => undefined))
  if (!result.success) throw new HTTPException(400, { message: result.error.issues[0]?.message ?? 'Requête invalide.' })
  return result.data
}

const notFound = () => new HTTPException(404, { message: 'Ressource introuvable.' })

/** Carries each new offer from the scanner to the open event streams. */
export type Events = EventEmitter<{ opportunity: [Opportunity] }>

type Deps = { db: Db; scanner: Scanner; events: Events; checkUrl?: typeof assertPublicUrl }

export function createApp({ db, scanner, events, checkUrl = assertPublicUrl }: Deps) {
  const app = new Hono()

  // The API is read from another origin (the frontend): CORS decides who may, not this header.
  app.use(secureHeaders({ crossOriginResourcePolicy: 'cross-origin' }))
  app.use(cors({ origin: WEB_ORIGIN, allowMethods: ['GET', 'POST', 'PATCH', 'DELETE'], allowHeaders: ['Content-Type'] }))
  // CORS alone lets any website send a body-less POST, such as starting a scan.
  app.use(csrf({ origin: WEB_ORIGIN }))
  app.use(bodyLimit({ maxSize: 100 * 1024 }))

  app.onError((error, c) => {
    if (error instanceof UrlGuardError) return c.json({ error: error.message }, 422)
    if (error instanceof HTTPException) return c.json({ error: error.message || 'Requête refusée.' }, error.status)
    console.error(error)
    return c.json({ error: 'Erreur interne.' }, 500)
  })
  app.notFound((c) => c.json({ error: 'Ressource introuvable.' }, 404))

  app.get('/categories', (c) => c.json(db.listCategories()))

  app.post('/categories', async (c) => {
    const { name } = await readBody(c, NewCategorySchema)
    if (db.listCategories().some((other) => other.name.toLowerCase() === name.toLowerCase()))
      throw new HTTPException(409, { message: 'Cette catégorie existe déjà.' })
    return c.json(db.createCategory(name), 201)
  })

  app.patch('/categories/:id', async (c) => {
    const id = c.req.param('id')
    const patch = await readBody(c, CategoryPatchSchema)
    const known = db.getCategory(id)?.sources.map((s) => s.url)
    if (!known) throw notFound()
    // Known sources are not resolved again, so one dead host never blocks the other edits.
    const added = patch.sources?.filter((s) => !known.includes(s.url)) ?? []
    await Promise.all(added.map((s) => checkUrl(s.url)))
    const updated = db.updateCategory(id, patch)
    if (!updated) throw notFound()
    return c.json(updated)
  })

  app.delete('/categories/:id', (c) => {
    if (!db.deleteCategory(c.req.param('id'))) throw notFound()
    return c.body(null, 204)
  })

  app.get('/opportunities', (c) => c.json(db.listOpportunities()))

  app.patch('/opportunities/:id', async (c) => {
    const { ignored } = await readBody(c, OpportunityPatchSchema)
    const updated = db.setIgnored(c.req.param('id'), ignored)
    if (!updated) throw notFound()
    return c.json(updated)
  })

  // The schedule scans at startup, so a last scan is always known by the time requests come in.
  const scanStatus = () => ({
    lastScanAt: db.lastScanAt() ?? new Date().toISOString(),
    nextScanAt: dailySlots(new Date()).next.toISOString(),
  })

  app.get('/scans/latest', (c) => c.json(scanStatus()))

  app.post('/scans', rateLimit(5, 10 * 60_000), async (c) => {
    const newOpportunities = await scanner.run()
    return c.json({ ...scanStatus(), newOpportunities })
  })

  app.get('/events', (c) =>
    streamSSE(c, async (stream) => {
      const send = (o: Opportunity) => void stream.writeSSE({ event: 'opportunity', data: JSON.stringify(o) })
      events.on('opportunity', send)
      stream.onAbort(() => void events.off('opportunity', send))
      while (!stream.aborted) {
        await stream.write(': ping\n\n')
        await stream.sleep(25_000)
      }
    }),
  )

  return app
}

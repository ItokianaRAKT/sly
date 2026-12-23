import type { MiddlewareHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'

/** Shared by all callers: the API serves one local user. */
export function rateLimit(max: number, windowMs: number): MiddlewareHandler {
  let hits: number[] = []
  return async (c, next) => {
    const now = Date.now()
    hits = hits.filter((t) => t > now - windowMs)
    if (hits.length >= max) {
      c.header('Retry-After', String(Math.ceil((hits[0]! + windowMs - now) / 1000)))
      throw new HTTPException(429, { message: 'Trop de scans. Réessayez dans quelques minutes.' })
    }
    hits.push(now)
    await next()
  }
}

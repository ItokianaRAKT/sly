import { createHash } from 'node:crypto'
import type { Db } from '../db.ts'
import type { Category, Opportunity } from '../schemas.ts'
import { fetchPage } from '../security/url-guard.ts'
import { parsePage, type Offer } from './parse.ts'
import { heuristicScore, passesKeywords, providersFromEnv, scoreOffers } from './score.ts'

const CONCURRENT_SOURCES = 6
/** The rest is not lost: it is picked up by the next scan. */
const MAX_NEW_PER_CATEGORY = 20
/** The frontend gives up on a scan after 60 s. */
const SCORING_DEADLINE_MS = 45_000

type Options = {
  db: Db
  onOpportunity?: (opportunity: Opportunity) => void
  collect?: (url: string) => Promise<Offer[]>
}

export function createScanner({ db, onOpportunity, collect = async (url) => parsePage(await fetchPage(url)) }: Options) {
  const providers = providersFromEnv(process.env)
  let running: Promise<Opportunity[]> | null = null

  async function scan() {
    const scanId = db.startScan()
    const signal = AbortSignal.timeout(SCORING_DEADLINE_MS)
    const errors: string[] = []
    const found: Opportunity[] = []
    try {
      const categories = db.listCategories()
      const jobs = categories.flatMap((category) => category.sources.map(({ url }) => ({ category, url })))
      const offers = new Map<Category, Offer[]>(categories.map((c) => [c, []]))

      await forEachLimit(jobs, CONCURRENT_SOURCES, async ({ category, url }) => {
        try {
          const collected = await collect(url)
          offers.get(category)!.push(...collected)
          console.log(`Scan: ${collected.length} links from ${url}`)
        } catch (error) {
          errors.push(`${url} : ${error instanceof Error ? error.message : String(error)}`)
        }
      })

      await Promise.all(
        [...offers].map(async ([category, collected]) => {
          const selected = selectNew(db, category, collected)
          const scores = await scoreOffers(selected.map((s) => s.offer), category, { providers, signal })
          const added = db.addOpportunities(
            category.id,
            selected.map(({ hash, offer }, i) => ({
              ...offer,
              ...scores[i]!,
              hash,
              publishedAt: offer.publishedAt ?? new Date().toISOString(),
            })),
          )
          found.push(...added)
          added.forEach((o) => onOpportunity?.(o))
        }),
      )
      return found
    } finally {
      errors.forEach((e) => console.warn(`Scan: ${e}`))
      db.finishScan(scanId, found.length, errors)
    }
  }

  return {
    /** Starts a scan, or joins the one already running. */
    run: () => (running ??= scan().finally(() => (running = null))),
  }
}

export type Scanner = ReturnType<typeof createScanner>

function selectNew(db: Db, category: Category, offers: Offer[]) {
  const byHash = new Map<string, Offer>()
  for (const offer of offers) {
    const hash = offerHash(category.id, offer.url)
    if (!byHash.has(hash) && passesKeywords(offer, category) && !db.hasOpportunity(hash)) byHash.set(hash, offer)
  }
  return [...byHash]
    .map(([hash, offer]) => ({ hash, offer }))
    .sort((a, b) => heuristicScore(b.offer, category).score - heuristicScore(a.offer, category).score)
    .slice(0, MAX_NEW_PER_CATEGORY)
}

/** Same offer, same hash: the fragment and tracking parameters do not count. */
export function offerHash(categoryId: string, offerUrl: string) {
  const url = new URL(offerUrl)
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key)) url.searchParams.delete(key)
  return createHash('sha256').update(`${categoryId}\n${url.href}`).digest('hex')
}

async function forEachLimit<T>(items: T[], limit: number, run: (item: T) => Promise<void>) {
  const queue = items.values()
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (const item of queue) await run(item)
    }),
  )
}

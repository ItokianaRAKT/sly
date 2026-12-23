import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { load } from 'cheerio'
import { XMLParser } from 'fast-xml-parser'
import { SafeUrlSchema } from '../schemas.ts'
import type { Page } from '../security/url-guard.ts'

const MAX_OFFERS = 100
const MAX_CONTEXT = 1500
const PARSE_TIMEOUT_MS = 5_000

export type Offer = {
  title: string
  url: string
  description: string
  organization: string
  location: string
  /** Null when the source gives no usable date. */
  publishedAt: string | null
  details: string[]
}

type Json = Record<string, unknown>

/**
 * Parses a remote page in a worker with bounded time and memory: cheerio's dependencies
 * have known slowdowns on hostile documents, which must not freeze the API.
 */
export function parsePage(page: Page): Promise<Offer[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), {
      workerData: { slyPage: page },
      resourceLimits: { maxOldGenerationSizeMb: 256 },
    })
    const timer = setTimeout(() => {
      reject(new Error('Document trop long à analyser.'))
      void worker.terminate()
    }, PARSE_TIMEOUT_MS)
    // Node also sends its own messages here, for instance under --watch.
    worker.on('message', (message) => Array.isArray(message) && resolve(message))
    worker.once('error', () => reject(new Error('Document illisible.')))
    worker.once('exit', () => {
      clearTimeout(timer)
      reject(new Error('Document illisible.')) // No effect once a message was received.
    })
  })
}

export function extractOffers({ url, body }: Page): Offer[] {
  const isFeed = /<(rss|feed|rdf:RDF)[\s>]/i.test(body.slice(0, 2000))
  const candidates = /^\s*[[{]/.test(body) ? fromJson(body) : isFeed ? fromFeed(body) : fromHtml(body)
  const host = new URL(url).hostname.replace(/^www\./, '')
  const offers = new Map<string, Offer>()

  for (const raw of candidates) {
    const title = clean(raw.title, 200)
    const link = raw.url && URL.canParse(raw.url, url) ? SafeUrlSchema.safeParse(new URL(raw.url, url).href) : null
    if (!title || !link?.success || offers.has(link.data)) continue
    const date = Date.parse(raw.publishedAt ?? '')
    offers.set(link.data, {
      title,
      url: link.data,
      description: clean(raw.description, 4000),
      organization: clean(raw.organization, 100) || host,
      location: clean(raw.location, 100) || 'Lieu non précisé',
      publishedAt: Number.isNaN(date) ? null : new Date(Math.min(date, Date.now())).toISOString(),
      details: (raw.details ?? []).map((d) => clean(d, 40)).filter(Boolean).slice(0, 3),
    })
    if (offers.size === MAX_OFFERS) break
  }
  return [...offers.values()]
}

type Candidate = {
  title: string
  url: string
  description?: string
  organization?: string
  location?: string
  publishedAt?: string
  details?: string[]
}

/** Drops markup and collapses spaces; feeds often hold escaped HTML. */
function clean(value: string | undefined, max: number) {
  if (!value) return ''
  const text = /[<&]/.test(value) ? load(value.replace(/</g, ' <')).text() : value
  return text.replace(/\s+/g, ' ').trim().slice(0, max)
}

const list = (value: unknown): unknown[] => (value === undefined || value === null ? [] : [value].flat())
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null

/** Text of an XML node or JSON value, whatever shape it was parsed to. */
function text(value: unknown): string {
  const first = list(value)[0]
  if (isObject(first)) return text(first['#text'] ?? first.name)
  return first === undefined ? '' : String(first)
}

function fromFeed(body: string): Candidate[] {
  // Feeds never need custom entities, and those are the root of XML expansion attacks.
  if (/<!ENTITY/i.test(body)) throw new Error('Flux XML refusé.')
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false })
  const doc = parser.parse(body) as Record<string, any>
  const rdf = doc['rdf:RDF']
  const entries = list(doc.rss?.channel?.item ?? rdf?.item ?? doc.feed?.entry).filter(isObject)

  return entries.map((entry) => {
    const links = list(entry.link)
    const atomLink = links.filter(isObject).find((l) => !l['@rel'] || l['@rel'] === 'alternate')
    return {
      title: text(entry.title),
      url: atomLink ? String(atomLink['@href'] ?? '') : text(entry.link) || text(entry.guid),
      description: text(entry['content:encoded'] ?? entry.description ?? entry.content ?? entry.summary),
      organization: text(entry.company),
      location: text(entry.region ?? entry.location),
      publishedAt: text(entry.pubDate ?? entry.published ?? entry.updated ?? entry['dc:date']),
      details: list(entry.category).map((c) => (isObject(c) ? String(c['@term'] ?? text(c)) : String(c))),
    }
  })
}

/** Job APIs shaped like Remotive's: a list of jobs, bare or under `jobs` or `data`. */
function fromJson(body: string): Candidate[] {
  const doc: unknown = JSON.parse(body)
  const jobs = isObject(doc) && !Array.isArray(doc) ? (doc.jobs ?? doc.data) : doc
  return list(jobs)
    .filter(isObject)
    .map((job) => ({
      title: text(job.title),
      url: text(job.url),
      description: text(job.description),
      organization: text(job.company_name),
      location: text(job.candidate_required_location ?? job.location),
      publishedAt: text(job.publication_date),
      details: [text(job.job_type).replaceAll('_', ' '), text(job.salary)],
    }))
}

function fromHtml(body: string): Candidate[] {
  const $ = load(body)
  const postings = $('script[type="application/ld+json"]')
    .get()
    .flatMap((script) => {
      try {
        return findPostings(JSON.parse($(script).text()))
      } catch {
        return []
      }
    })
  if (postings.length > 0) return postings

  // shortcut: any titled link counts as an offer and keywords sort them out; add per-site parsers if results are noisy.
  $('script, style, noscript, nav, header, footer').remove()
  return $('a[href]')
    .get()
    .flatMap((element) => {
      const link = $(element)
      const heading = link.find('h1, h2, h3, h4').first()
      const title = clean((heading.length ? heading : link).text(), 200)
      if (title.length < 12 || !title.includes(' ')) return []
      const context = clean(link.closest('article, li, tr').text(), MAX_CONTEXT + 1)
      // A longer block wraps the whole page, not one offer: its text would match keywords for every link.
      return { title, url: link.attr('href') ?? '', description: context.length > MAX_CONTEXT ? '' : context }
    })
}

/** Collects schema.org JobPosting objects wherever they are nested. */
function findPostings(node: unknown): Candidate[] {
  if (Array.isArray(node)) return node.flatMap(findPostings)
  if (!isObject(node)) return []
  if (!list(node['@type']).includes('JobPosting')) return Object.values(node).flatMap(findPostings)
  const place = list(node.jobLocation)[0]
  const address = isObject(place) && isObject(place.address) ? place.address : {}
  return [
    {
      title: text(node.title),
      url: text(node.url),
      description: text(node.description),
      organization: text(node.hiringOrganization),
      location: node.jobLocationType === 'TELECOMMUTE' ? 'Télétravail' : text(address.addressLocality),
      publishedAt: text(node.datePosted),
      details: list(node.employmentType).map(String),
    },
  ]
}

// Last in the file: everything above must be initialized first.
if (!isMainThread && workerData?.slyPage) parentPort!.postMessage(extractOffers(workerData.slyPage as Page))

import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { openDb } from '../db.ts'
import type { Offer } from './parse.ts'
import { createScanner, offerHash } from './scan.ts'

delete process.env.GEMINI_API_KEY
delete process.env.GROQ_API_KEY
mock.method(console, 'log', () => {})
mock.method(console, 'warn', () => {})

const offer = (title: string, url: string): Offer => ({
  title, url, description: '', organization: 'Zephyr', location: 'Lyon', publishedAt: null, details: [],
})

function setup(collect: (url: string) => Promise<Offer[]>) {
  const db = openDb(':memory:')
  db.listCategories().forEach((c) => db.deleteCategory(c.id))
  const { id } = db.createCategory('Test')
  db.updateCategory(id, {
    sources: [{ url: 'https://ok.example/' }, { url: 'https://down.example/' }],
    includeKeywords: ['Go'],
    excludeKeywords: ['Senior'],
  })
  const live: string[] = []
  return { db, id, live, scanner: createScanner({ db, collect, onOpportunity: (o) => live.push(o.title) }) }
}

test('a scan keeps matching offers once, even when a source fails', async () => {
  const { live, scanner } = setup(async (url) => {
    if (url.includes('down')) throw new Error('down')
    return [
      offer('Dev Go', 'https://ok.example/1?utm_source=rss'),
      offer('Dev Go (copie)', 'https://ok.example/1#top'),
      offer('Dev Go Senior', 'https://ok.example/2'),
      offer('Dev PHP', 'https://ok.example/3'),
    ]
  })
  const found = await scanner.run()
  assert.deepEqual(found.map((o) => o.title), ['Dev Go'])
  assert.deepEqual(live, ['Dev Go'])
  assert.deepEqual(await scanner.run(), [])
})

test('simultaneous scans share one run', async () => {
  let collected = 0
  const { scanner } = setup(async () => {
    collected++
    return []
  })
  await Promise.all([scanner.run(), scanner.run()])
  assert.equal(collected, 2)
})

test('a category deleted during the scan is ignored', async () => {
  const { db, id, scanner } = setup(async () => {
    db.deleteCategory(id)
    return [offer('Dev Go', 'https://ok.example/1')]
  })
  assert.deepEqual(await scanner.run(), [])
})

test('the same URL counts separately in each category', () => {
  assert.notEqual(offerHash('a', 'https://ok.example/1'), offerHash('b', 'https://ok.example/1'))
})

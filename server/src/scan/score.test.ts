import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import type { Category } from '../schemas.ts'
import type { Offer } from './parse.ts'
import { heuristicScore, passesKeywords, providersFromEnv, scoreOffers } from './score.ts'

const category: Category = {
  id: 'c', name: 'Missions', sources: [], includeKeywords: ['TypeScript', 'Node.js'], excludeKeywords: ['Présentiel'],
}
const offer: Offer = {
  title: 'Dev TypeScript', url: 'https://jobs.example/1', description: 'API Node.js', organization: 'Zephyr',
  location: 'Lyon', publishedAt: new Date().toISOString(), details: [],
}
const signal = new AbortController().signal
const providers = providersFromEnv({ GEMINI_API_KEY: 'g-key', GROQ_API_KEY: 'q-key' })
const answer = (results: unknown) => JSON.stringify({ results })
const gemini = (text: string) => Response.json({ candidates: [{ content: { parts: [{ text }] } }] })
const groq = (content: string) => Response.json({ choices: [{ message: { content } }] })

function mockFetch(reply: (url: string) => Response) {
  const calls: string[] = []
  mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(new URL(url).hostname)
    return reply(url)
  })
  mock.method(console, 'warn', () => {})
  return calls
}
afterEach(() => mock.restoreAll())

test('included keywords match anywhere, excluded ones only in the title', () => {
  assert.equal(passesKeywords({ ...offer, title: 'Dev' }, category), true)
  assert.equal(passesKeywords({ ...offer, title: 'Dev', description: 'PHP' }, category), false)
  assert.equal(passesKeywords({ ...offer, title: 'Dev TypeScript en PRESENTIEL' }, category), false)
  assert.equal(passesKeywords({ ...offer, description: 'Présentiel ponctuel', location: 'Présentiel' }, category), true)
})

test('without a key, scores are deterministic and favour the title', async () => {
  const calls = mockFetch(() => new Response())
  const [score] = await scoreOffers([offer], category, { providers: providersFromEnv({}), signal })
  assert.equal(score!.score, 69)
  assert.equal(score!.reasons[0], 'Mots-clés trouvés : TypeScript, Node.js')
  assert.equal(calls.length, 0)
  assert.ok(heuristicScore({ ...offer, publishedAt: '2020-01-01T00:00:00Z' }, category).score < 69)
})

test('Gemini answers are clamped', async () => {
  const calls = mockFetch(() =>
    gemini(answer([{ index: 0, score: 140, reasons: ['Bonne stack'], warnings: ['Astreintes'] }])),
  )
  const [score] = await scoreOffers([offer], category, { providers, signal })
  assert.deepEqual(score, {
    score: 100,
    reasons: ['Mots-clés trouvés : TypeScript, Node.js', 'Bonne stack'],
    warnings: ['Astreintes'],
  })
  assert.deepEqual(calls, ['generativelanguage.googleapis.com'])
})

test('falls back to Groq, then to the heuristic', async () => {
  const results = [{ index: 0, score: 77, reasons: ['ok'], warnings: [] }]
  const calls = mockFetch((url) => (url.includes('groq') ? groq(answer(results)) : gemini('not json')))
  assert.equal((await scoreOffers([offer], category, { providers, signal }))[0]!.score, 77)
  assert.deepEqual(calls, ['generativelanguage.googleapis.com', 'api.groq.com'])

  mock.restoreAll()
  mockFetch(() => new Response('', { status: 429 }))
  assert.equal((await scoreOffers([offer], category, { providers, signal }))[0]!.score, 69)
})

test('an offer the model skipped still gets a score', async () => {
  mockFetch(() => gemini(answer([{ index: 1, score: 80, reasons: [], warnings: [] }])))
  const scores = await scoreOffers([offer, offer], category, { providers, signal })
  assert.deepEqual(scores.map((s) => s.score), [69, 80])
})

import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mock, test } from 'node:test'
import { createApp, type Events } from './app.ts'
import { openDb } from './db.ts'
import type { Offer } from './scan/parse.ts'
import { createScanner } from './scan/scan.ts'
import { UrlGuardError } from './security/url-guard.ts'

mock.method(console, 'log', () => {})

const origin = 'http://localhost:5173'
const checkUrl = async (url: string) => {
  if (url.includes('private')) throw new UrlGuardError('refusée')
  return url
}

const offer: Offer = {
  title: 'Dev TypeScript',
  url: 'https://jobs.example/1',
  description: '',
  organization: 'Zephyr',
  location: 'Lyon',
  publishedAt: null,
  details: [],
}

function setup() {
  const db = openDb(':memory:')
  const events: Events = new EventEmitter()
  const collect = async (url: string) => (url.includes('weworkremotely') ? [offer] : [])
  const scanner = createScanner({ db, collect, onOpportunity: (o) => events.emit('opportunity', o) })
  const app = createApp({ db, scanner, events, checkUrl })
  return (method: string, path: string, body?: unknown, headers: Record<string, string> = { origin }) =>
    app.request(path, {
      method,
      headers: { ...headers, ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: JSON.stringify(body),
    })
}

test('categories can be created, edited and deleted', async () => {
  const call = setup()
  const created = await call('POST', '/categories', { name: ' Concours ' })
  assert.equal(created.status, 201)
  const { id, name } = (await created.json()) as { id: string; name: string }
  assert.equal(name, 'Concours')
  assert.equal((await call('POST', '/categories', { name: 'concours' })).status, 409)
  assert.equal((await call('POST', '/categories', { name: '' })).status, 400)

  const patch = { sources: [{ url: 'https://example.com/feed' }], includeKeywords: ["'; DROP TABLE sources;--"] }
  const updated = await (await call('PATCH', `/categories/${id}`, patch)).json()
  assert.deepEqual(updated, { id, name, ...patch, excludeKeywords: [] })

  assert.equal((await call('PATCH', '/categories/nope', {})).status, 404)
  assert.equal((await call('DELETE', `/categories/${id}`)).status, 204)
  assert.equal((await call('DELETE', `/categories/${id}`)).status, 404)
})

test('a refused source leaves the category untouched', async () => {
  const call = setup()
  const before = await (await call('GET', '/categories')).json()
  const sources = [{ url: 'https://example.com/' }, { url: 'http://private/' }]
  assert.equal((await call('PATCH', '/categories/bourses', { sources, includeKeywords: [] })).status, 422)
  assert.equal((await call('PATCH', '/categories/bourses', { sources: [{ url: 'file:///etc/passwd' }] })).status, 400)
  assert.deepEqual(await (await call('GET', '/categories')).json(), before)
})

test('a scan returns, streams and stores new offers, which can be ignored and restored', async () => {
  const call = setup()
  const reader = (await call('GET', '/events')).body!.pipeThrough(new TextDecoderStream()).getReader()
  await reader.read() // First ping: the stream is listening.

  const scan = await call('POST', '/scans')
  assert.equal(scan.status, 200)
  const { newOpportunities } = (await scan.json()) as { newOpportunities: { id: string }[] }
  assert.equal(newOpportunities.length, 1)
  assert.match((await reader.read()).value!, /^event: opportunity\ndata: {.*Dev TypeScript/)
  await reader.cancel()

  const path = `/opportunities/${newOpportunities[0]!.id}`
  for (const ignored of [true, false]) {
    assert.equal((await call('PATCH', path, { ignored })).status, 200)
    const [stored] = (await (await call('GET', '/opportunities')).json()) as { ignored: boolean }[]
    assert.equal(stored!.ignored, ignored)
  }
  assert.equal((await call('PATCH', path, { ignored: 'yes' })).status, 400)
  assert.equal((await call('PATCH', '/opportunities/nope', { ignored: true })).status, 404)
})

test('manual scans are rate limited', async () => {
  const call = setup()
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/scans')).status, 200)
  const refused = await call('POST', '/scans')
  assert.equal(refused.status, 429)
  assert.ok(Number(refused.headers.get('retry-after')) > 0)
  assert.equal(refused.headers.get('access-control-allow-origin'), origin)
})

test('only the frontend origin may read or write', async () => {
  const call = setup()
  const own = await call('GET', '/categories')
  assert.equal(own.headers.get('access-control-allow-origin'), origin)
  assert.equal(own.headers.get('x-content-type-options'), 'nosniff')
  const evil = { origin: 'https://evil.example' }
  assert.notEqual((await call('GET', '/categories', undefined, evil)).headers.get('access-control-allow-origin'), evil.origin)
  assert.equal((await call('DELETE', '/categories/bourses', undefined, evil)).status, 403)
  assert.equal((await call('POST', '/scans', undefined, evil)).status, 403)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from './app.ts'
import { openDb } from './db.ts'
import { UrlGuardError } from './security/url-guard.ts'

const origin = 'http://localhost:5173'
const checkUrl = async (url: string) => {
  if (url.includes('private')) throw new UrlGuardError('refusée')
  return url
}

function setup() {
  const app = createApp({ db: openDb(':memory:'), checkUrl })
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

test('only the frontend origin may read or write', async () => {
  const call = setup()
  const own = await call('GET', '/categories')
  assert.equal(own.headers.get('access-control-allow-origin'), origin)
  assert.equal(own.headers.get('x-content-type-options'), 'nosniff')
  const evil = { origin: 'https://evil.example' }
  assert.notEqual((await call('GET', '/categories', undefined, evil)).headers.get('access-control-allow-origin'), evil.origin)
  assert.equal((await call('DELETE', '/categories/bourses', undefined, evil)).status, 403)
})

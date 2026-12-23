// Runs the real frontend client against the API, so any drift between both sides fails here.
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { AddressInfo } from 'node:net'
import { mock, test } from 'node:test'
import { serve } from '@hono/node-server'
import { createApi } from '../../src/api/client.ts'
import { httpTransport } from '../../src/api/http.ts'
import { matchesKeywords } from '../../src/lib/opportunities.ts'
import { createApp } from './app.ts'
import { openDb } from './db.ts'
import { createScanner } from './scan/scan.ts'

mock.method(console, 'log', () => {})

test('the frontend client accepts every response', async () => {
  const db = openDb(':memory:')
  const collect = async () => [
    {
      title: 'Développeur backend',
      url: 'https://jobs.example/1',
      description: 'Stack TypeScript',
      organization: 'Zephyr',
      location: 'Lyon',
      publishedAt: null,
      details: [],
    },
  ]
  const app = createApp({ db, scanner: createScanner({ db, collect }), events: new EventEmitter(), checkUrl: async (u) => u })
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 })
  await new Promise((resolve) => server.once('listening', resolve))
  const send = httpTransport(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)
  // The client sends no Origin outside a browser.
  const realFetch = globalThis.fetch
  globalThis.fetch = (url, init) =>
    realFetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), Origin: 'http://localhost:5173' } })
  const api = createApi(send)

  try {
    const { newOpportunities } = await api.runScan()
    const categories = await api.listCategories()
    const found = newOpportunities[0]!
    // The keyword is only in the description: the frontend must still show the offer.
    assert.equal(matchesKeywords(found, categories.find((c) => c.id === found.categoryId)!), true)
    assert.deepEqual(await api.listOpportunities(), newOpportunities)
    assert.equal((await api.updateOpportunity(found.id, { ignored: true })).ignored, true)
    await api.getScanStatus()
    const { id } = await api.createCategory({ name: 'Concours' })
    const sources = [{ url: 'https://example.com/feed' }]
    assert.deepEqual((await api.updateCategory(id, { sources })).sources, sources)
  } finally {
    globalThis.fetch = realFetch
    server.close()
  }
})

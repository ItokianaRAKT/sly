import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { seedCategories } from '../data/seed.ts'
import { createApi } from './client.ts'
import { httpTransport } from './http.ts'

let received: { method?: string; url?: string; body: string }
let reply: { status: number; body: string } | null

const server = createServer(async (req, res) => {
  let body = ''
  for await (const chunk of req) body += chunk
  received = { method: req.method, url: req.url, body }
  if (reply) res.writeHead(reply.status).end(reply.body)
})
let baseUrl: string

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => {
  server.closeAllConnections()
  server.close()
})

const api = () => createApi(httpTransport(baseUrl))

test('sends validated JSON and returns the parsed response', async () => {
  reply = { status: 200, body: JSON.stringify(seedCategories[0]) }
  const updated = await api().updateCategory('a/b', { includeKeywords: [' Go '] })
  assert.deepEqual(received, { method: 'PATCH', url: '/categories/a%2Fb', body: '{"includeKeywords":["Go"]}' })
  assert.equal(updated.id, 'missions-remote')
})

test('never sends an unsafe source URL', async () => {
  received = { body: 'untouched' }
  await assert.rejects(async () => api().updateCategory('a', { sources: [{ url: 'javascript:alert(1)' }] }))
  assert.equal(received.body, 'untouched')
})

test('rejects responses that break the contract', async () => {
  const unsafe = { ...seedCategories[0], sources: [{ url: 'javascript:alert(1)' }] }
  for (const body of [JSON.stringify([unsafe]), '{}', '<html>']) {
    reply = { status: 200, body }
    await assert.rejects(api().listCategories(), { name: 'ApiError', message: 'Réponse inattendue du serveur.' })
  }
})

test('reports HTTP errors, timeouts and unreachable servers', async () => {
  reply = { status: 500, body: '' }
  await assert.rejects(api().listCategories(), { name: 'ApiError', message: /\(500\)/ })
  reply = null
  await assert.rejects(httpTransport(baseUrl)('GET', '/categories', undefined, 50), { message: /trop de temps/ })
  await assert.rejects(httpTransport('http://127.0.0.1:1')('GET', '/'), { message: /injoignable/ })
})

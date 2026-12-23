import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractOffers, parsePage } from './parse.ts'

const url = 'https://www.jobs.example/list'

test('reads RSS items, decodes markup and drops unsafe links', async () => {
  const body = `<?xml version="1.0"?><rss><channel>
    <item><title>Dev &amp; Ops</title><link>https://jobs.example/1</link><region>Europe</region>
      <description><![CDATA[<p>Stack</p><p>Node.js</p>]]></description><category>Backend</category>
      <pubDate>Mon, 21 Dec 2026 08:00:00 GMT</pubDate></item>
    <item><title>Piège</title><link>javascript:alert(1)</link></item>
    <item><title>Sans date</title><link>/2</link></item>
  </channel></rss>`
  const offers = await parsePage({ url, body })
  assert.deepEqual(offers[0], {
    title: 'Dev & Ops',
    url: 'https://jobs.example/1',
    description: 'Stack Node.js',
    organization: 'jobs.example',
    location: 'Europe',
    publishedAt: offers[0]!.publishedAt,
    details: ['Backend'],
  })
  assert.deepEqual(offers.map((o) => o.url), ['https://jobs.example/1', 'https://www.jobs.example/2'])
  assert.equal(offers[1]!.publishedAt, null)
})

test('reads Atom entries', () => {
  const body = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">Stage Go</title>
    <link rel="self" href="https://jobs.example/self"/><link href="https://jobs.example/a"/>
    <updated>2026-12-01T00:00:00Z</updated><category term="Stage"/></entry></feed>`
  const [offer] = extractOffers({ url, body })
  assert.equal(offer!.url, 'https://jobs.example/a')
  assert.equal(offer!.publishedAt, '2026-12-01T00:00:00.000Z')
  assert.deepEqual(offer!.details, ['Stage'])
})

test('prefers JobPosting data in HTML, and falls back to titled links', () => {
  const posting = {
    '@graph': [{
      '@type': 'JobPosting', title: 'Dev TS', url: '/job/1', datePosted: '2026-12-20',
      hiringOrganization: { name: 'Zephyr' }, jobLocation: { address: { addressLocality: 'Lyon' } },
    }],
  }
  const [offer] = extractOffers({ url, body: `<script type="application/ld+json">${JSON.stringify(posting)}</script>` })
  assert.deepEqual([offer!.title, offer!.organization, offer!.location], ['Dev TS', 'Zephyr', 'Lyon'])

  const links = extractOffers({
    url,
    body: `<nav><a href="/x">Un lien de navigation</a></nav>
      <li><a href="/h">Hackathon IA Paris</a> 48 h</li><a href="/y">Voir</a>`,
  })
  assert.deepEqual(links.map((l) => [l.title, l.description]), [['Hackathon IA Paris', 'Hackathon IA Paris 48 h']])
})

test('hostile documents fail without blocking the process', async () => {
  await assert.rejects(parsePage({ url, body: '<rss><!DOCTYPE x [<!ENTITY a "b">]></rss>' }))
  let ticks = 0
  const timer = setInterval(() => ticks++, 20)
  await parsePage({ url, body: '<div><a href="/x">'.repeat(100_000) }).catch(() => {})
  clearInterval(timer)
  assert.ok(ticks > 0)
})

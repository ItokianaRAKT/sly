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

test('reads JSON job APIs', () => {
  const job = {
    title: 'Backend Dev', url: 'https://jobs.example/j', company_name: 'Zephyr', job_type: 'full_time', salary: '',
    candidate_required_location: 'Europe', publication_date: '2026-12-01T00:00:00Z', description: '<p>Node.js</p>',
  }
  const [offer] = extractOffers({ url, body: JSON.stringify({ 'job-count': 1, jobs: [job, { title: 'Sans lien' }] }) })
  assert.deepEqual(offer, {
    title: 'Backend Dev',
    url: 'https://jobs.example/j',
    description: 'Node.js',
    organization: 'Zephyr',
    location: 'Europe',
    publishedAt: '2026-12-01T00:00:00.000Z',
    details: ['full time'],
  })
  assert.deepEqual(extractOffers({ url, body: '{"error":"nope"}' }), [])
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

  const page = `<article><a href="/z">Tous les articles</a>${'Master '.repeat(300)}</article>`
  assert.equal(extractOffers({ url, body: page })[0]!.description, '')
})

test('hostile documents fail without blocking the process', async () => {
  await assert.rejects(parsePage({ url, body: '<rss><!DOCTYPE x [<!ENTITY a "b">]></rss>' }))
  let ticks = 0
  const timer = setInterval(() => ticks++, 20)
  await parsePage({ url, body: '<div><a href="/x">'.repeat(100_000) }).catch(() => {})
  clearInterval(timer)
  assert.ok(ticks > 0)
})

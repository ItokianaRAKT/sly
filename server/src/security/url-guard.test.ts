import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { assertPublicUrl, fetchPage, isPublicAddress, readLimited } from './url-guard.ts'

test('isPublicAddress blocks local, private and embedded addresses', () => {
  const refused = [
    '127.0.0.1', '127.9.9.9', '0.0.0.0', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '169.254.169.254', '100.64.0.1', '224.0.0.1', '255.255.255.255', '::1', '::', 'fd00::1', 'fe80::1',
    '::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::7f00:1', '2002:7f00:1::', 'not-an-ip',
  ]
  for (const address of refused) assert.equal(isPublicAddress(address), false, address)
  for (const address of ['8.8.8.8', '172.32.0.1', '192.167.1.1', '2606:4700::1111'])
    assert.equal(isPublicAddress(address), true, address)
})

test('assertPublicUrl refuses unsafe protocols and disguised local hosts', async () => {
  const refused = [
    'file:///etc/passwd', 'javascript:alert(1)', 'ftp://8.8.8.8/', 'http://user:pw@8.8.8.8/',
    'http://localhost:3001/', 'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://127.1/',
    'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://169.254.169.254/latest/meta-data',
  ]
  for (const url of refused) await assert.rejects(assertPublicUrl(url), { name: 'UrlGuardError' }, url)
  assert.equal(await assertPublicUrl('https://8.8.8.8'), 'https://8.8.8.8/')
})

test('fetchPage never reaches a local server', async () => {
  let hits = 0
  const server = createServer((_, res) => {
    hits++
    res.end('secret')
  }).listen(0)
  const { port } = server.address() as AddressInfo
  await assert.rejects(fetchPage(`http://localhost:${port}/`), { message: /privée/ })
  assert.equal(hits, 0)
  server.close()
})

test('readLimited stops oversized bodies', async () => {
  const chunk = new Uint8Array(10)
  assert.equal((await readLimited([chunk, chunk], 20)).byteLength, 20)
  await assert.rejects(readLimited([chunk, chunk, chunk], 20), { message: /volumineuse/ })
})

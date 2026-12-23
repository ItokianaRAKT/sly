import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SafeUrlSchema } from './sly.schema.ts'

test('SafeUrlSchema accepts and normalizes http(s) URLs', () => {
  assert.equal(SafeUrlSchema.parse('  https://Example.com/jobs?q=a+b '), 'https://example.com/jobs?q=a+b')
  assert.equal(SafeUrlSchema.parse('http://example.com'), 'http://example.com/')
  assert.equal(SafeUrlSchema.parse('https:example.com'), 'https://example.com/')
})

test('SafeUrlSchema rejects dangerous or malformed URLs', () => {
  const rejected = [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    'blob:https://example.com/id',
    '//example.com',
    'example.com/jobs',
    'https://',
    'https://user:secret@example.com',
    '',
  ]
  for (const url of rejected) assert.equal(SafeUrlSchema.safeParse(url).success, false, url)
})

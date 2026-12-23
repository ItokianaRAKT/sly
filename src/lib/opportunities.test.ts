import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoFinds, seedCategories, seedOpportunities } from '../data/seed.ts'
import { CategorySchema, OpportunitySchema } from '../schemas/sly.schema.ts'
import { matchesKeywords, matchesQuery } from './opportunities.ts'

const category = { ...seedCategories[0]!, includeKeywords: [] as string[], excludeKeywords: [] as string[] }
const offer = {
  ...seedOpportunities()[0]!,
  title: 'Développeur JavaScript',
  organization: 'Social Club',
  location: 'Présentiel',
  details: ['C++'],
  reasons: ['Aucun Senior requis'],
  warnings: [],
}

test('keywords match whole words, ignoring case and accents', () => {
  const included = (k: string) => matchesKeywords(offer, { ...category, includeKeywords: [k] })
  assert.equal(included('javascript'), true)
  assert.equal(included('developpeur'), true)
  assert.equal(included('C++'), true)
  assert.equal(included('Java'), false)
  assert.equal(included('IA'), false)
})

test('excluded keywords only count in the title', () => {
  const excluded = (k: string) => !matchesKeywords(offer, { ...category, excludeKeywords: [k] })
  assert.equal(excluded('DEVELOPPEUR'), true)
  assert.equal(excluded('Présentiel'), false)
  assert.equal(excluded('Senior'), false)
})

test('search requires every word', () => {
  assert.equal(matchesQuery(offer, ' social  dev '), true)
  assert.equal(matchesQuery(offer, 'social python'), false)
  assert.equal(matchesQuery(offer, ''), true)
})

test('demo data is valid and visible with the default keywords', () => {
  seedCategories.forEach((c) => CategorySchema.parse(c))
  for (const o of [...seedOpportunities(), ...demoFinds()]) {
    OpportunitySchema.parse(o)
    assert.equal(matchesKeywords(o, seedCategories.find((c) => c.id === o.categoryId)!), true, o.title)
  }
})

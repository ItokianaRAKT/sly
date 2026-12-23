import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { after, test } from 'node:test'
import { openDb } from './db.ts'

const dir = mkdtempSync(join(tmpdir(), 'sly-'))
after(() => rmSync(dir, { recursive: true }))

/** Builds a version 1 database holding the old internship category, then reopens it. */
function migrate(file: string, name: string, keywords: string[]) {
  const path = join(dir, file)
  openDb(path)
  const old = new DatabaseSync(path)
  old.prepare('INSERT INTO categories VALUES (?, ?, ?, ?)').run('stages-backend', name, JSON.stringify(keywords), '[]')
  for (const url of ['https://www.hellowork.com/fr-fr/stage.html', 'https://mine.example/'])
    old.prepare('INSERT INTO sources VALUES (?, ?)').run('stages-backend', url)
  old.exec("DELETE FROM categories WHERE id = 'stages'; PRAGMA user_version = 1")
  old.close()
  return openDb(path).getCategory('stages-backend')
}

const oldKeywords = ['Node.js', 'Python', 'Go', 'API REST', 'SQL']

test('the old backend internship category becomes generic', () => {
  assert.deepEqual(migrate('default.db', 'Stages Backend', oldKeywords), {
    id: 'stages-backend',
    name: 'Stages',
    sources: [{ url: 'https://mine.example/' }],
    includeKeywords: ['Stage', 'Stagiaire', 'Intern', 'Internship'],
    excludeKeywords: [],
  })
})

test('values the user changed survive the migration', () => {
  const category = migrate('custom.db', 'Mes stages', ['Rust'])
  assert.equal(category!.name, 'Mes stages')
  assert.deepEqual(category!.includeKeywords, ['Rust'])
})

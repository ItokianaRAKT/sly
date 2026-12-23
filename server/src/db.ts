import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Category, CategoryPatch } from './schemas.ts'
import { seedCategories } from './seed.ts'

const SCHEMA = `
  CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    include_keywords TEXT NOT NULL DEFAULT '[]',
    exclude_keywords TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE sources (
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    UNIQUE (category_id, url)
  );
  CREATE TABLE opportunities (
    id TEXT PRIMARY KEY,
    hash TEXT NOT NULL UNIQUE,
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    organization TEXT NOT NULL,
    location TEXT NOT NULL,
    published_at TEXT NOT NULL,
    details TEXT NOT NULL,
    score INTEGER NOT NULL,
    reasons TEXT NOT NULL,
    warnings TEXT NOT NULL,
    url TEXT NOT NULL,
    ignored INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE scan_runs (
    id INTEGER PRIMARY KEY,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    found INTEGER NOT NULL DEFAULT 0,
    errors TEXT NOT NULL DEFAULT '[]'
  );
  PRAGMA user_version = 1;
`

type Row = Record<string, string | number | null>
const parseList = (value: unknown) => JSON.parse(String(value)) as string[]

export type Db = ReturnType<typeof openDb>

export function openDb(path: string) {
  const sql = new DatabaseSync(path)
  sql.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')

  function transaction<T>(run: () => T): T {
    sql.exec('BEGIN')
    try {
      const result = run()
      sql.exec('COMMIT')
      return result
    } catch (error) {
      sql.exec('ROLLBACK')
      throw error
    }
  }

  const toCategory = (row: Row): Category => ({
    id: String(row.id),
    name: String(row.name),
    sources: sql
      .prepare('SELECT url FROM sources WHERE category_id = ? ORDER BY rowid')
      .all(String(row.id))
      .map((s) => ({ url: String(s.url) })),
    includeKeywords: parseList(row.include_keywords),
    excludeKeywords: parseList(row.exclude_keywords),
  })

  function getCategory(id: string) {
    const row = sql.prepare('SELECT * FROM categories WHERE id = ?').get(id)
    return row && toCategory(row as Row)
  }

  const insertCategory = (id: string, name: string) =>
    sql.prepare('INSERT INTO categories (id, name) VALUES (?, ?)').run(id, name)

  /** Each list present in the patch replaces the stored one. */
  function applyPatch(id: string, { sources, includeKeywords, excludeKeywords }: CategoryPatch) {
    if (includeKeywords)
      sql.prepare('UPDATE categories SET include_keywords = ? WHERE id = ?').run(JSON.stringify(includeKeywords), id)
    if (excludeKeywords)
      sql.prepare('UPDATE categories SET exclude_keywords = ? WHERE id = ?').run(JSON.stringify(excludeKeywords), id)
    if (sources) {
      sql.prepare('DELETE FROM sources WHERE category_id = ?').run(id)
      const insert = sql.prepare('INSERT OR IGNORE INTO sources (category_id, url) VALUES (?, ?)')
      for (const { url } of sources) insert.run(id, url)
    }
  }

  if (sql.prepare('PRAGMA user_version').get()?.user_version === 0)
    transaction(() => {
      sql.exec(SCHEMA)
      for (const category of seedCategories) {
        insertCategory(category.id, category.name)
        applyPatch(category.id, category)
      }
    })

  return {
    getCategory,
    listCategories: () =>
      sql.prepare('SELECT * FROM categories ORDER BY rowid').all().map((row) => toCategory(row as Row)),
    createCategory(name: string) {
      const id = randomUUID()
      insertCategory(id, name)
      return getCategory(id)!
    },
    updateCategory(id: string, patch: CategoryPatch) {
      transaction(() => applyPatch(id, patch))
      return getCategory(id)
    },
    deleteCategory: (id: string) => sql.prepare('DELETE FROM categories WHERE id = ?').run(id).changes > 0,
  }
}

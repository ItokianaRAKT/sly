import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Category, CategoryPatch, Opportunity } from './schemas.ts'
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
`

// The starter internship category used to target backend only. Each value the user changed is left alone,
// and the id stays: offer hashes depend on it.
const GENERIC_INTERNSHIPS = `
  UPDATE categories SET include_keywords = '["Stage","Stagiaire","Intern","Internship"]'
    WHERE id = 'stages-backend' AND include_keywords = '["Node.js","Python","Go","API REST","SQL"]';
  UPDATE categories SET name = 'Stages'
    WHERE id = 'stages-backend' AND name = 'Stages Backend'
      AND NOT EXISTS (SELECT 1 FROM categories WHERE lower(name) = 'stages');
  DELETE FROM sources
    WHERE category_id = 'stages-backend' AND url = 'https://www.hellowork.com/fr-fr/stage.html';
`

export type NewOpportunity = Omit<Opportunity, 'id' | 'categoryId' | 'ignored'> & { hash: string }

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

  const toOpportunity = (row: Row): Opportunity => ({
    id: String(row.id),
    categoryId: String(row.category_id),
    title: String(row.title),
    organization: String(row.organization),
    location: String(row.location),
    publishedAt: String(row.published_at),
    details: parseList(row.details),
    score: Number(row.score),
    reasons: parseList(row.reasons),
    warnings: parseList(row.warnings),
    url: String(row.url),
    ignored: row.ignored === 1,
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

  const version = Number(sql.prepare('PRAGMA user_version').get()?.user_version)
  if (version === 1) transaction(() => sql.exec(`${GENERIC_INTERNSHIPS} PRAGMA user_version = 2;`))
  if (version === 0)
    transaction(() => {
      sql.exec(SCHEMA)
      for (const category of seedCategories) {
        insertCategory(category.id, category.name)
        applyPatch(category.id, category)
      }
      sql.exec('PRAGMA user_version = 2')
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

    hasOpportunity: (hash: string) =>
      sql.prepare('SELECT 1 FROM opportunities WHERE hash = ?').get(hash) !== undefined,
    /** Stores the offers and returns those that were new; nothing if the category was deleted meanwhile. */
    addOpportunities(categoryId: string, offers: NewOpportunity[]) {
      if (!getCategory(categoryId)) return []
      const insert = sql.prepare(`
        INSERT OR IGNORE INTO opportunities
          (id, hash, category_id, title, organization, location, published_at, details, score, reasons, warnings, url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING *
      `)
      return transaction(() =>
        offers
          .map((o) =>
            insert.get(
              randomUUID(),
              o.hash,
              categoryId,
              o.title,
              o.organization,
              o.location,
              o.publishedAt,
              JSON.stringify(o.details),
              o.score,
              JSON.stringify(o.reasons),
              JSON.stringify(o.warnings),
              o.url,
            ),
          )
          .filter((row) => row !== undefined)
          .map((row) => toOpportunity(row as Row)),
      )
    },

    // shortcut: only the 500 latest offers are served, add pagination if that becomes too few.
    listOpportunities: () =>
      sql
        .prepare('SELECT * FROM opportunities ORDER BY published_at DESC LIMIT 500')
        .all()
        .map((row) => toOpportunity(row as Row)),
    setIgnored(id: string, ignored: boolean) {
      const row = sql.prepare('UPDATE opportunities SET ignored = ? WHERE id = ? RETURNING *').get(Number(ignored), id)
      return row && toOpportunity(row as Row)
    },

    lastScanAt: () => {
      const row = sql.prepare('SELECT started_at FROM scan_runs ORDER BY id DESC LIMIT 1').get()
      return row && String(row.started_at)
    },
    startScan: () =>
      Number(sql.prepare('INSERT INTO scan_runs (started_at) VALUES (?)').run(new Date().toISOString()).lastInsertRowid),
    finishScan(id: number, found: number, errors: string[]) {
      sql
        .prepare('UPDATE scan_runs SET finished_at = ?, found = ?, errors = ? WHERE id = ?')
        .run(new Date().toISOString(), found, JSON.stringify(errors), id)
    },
  }
}

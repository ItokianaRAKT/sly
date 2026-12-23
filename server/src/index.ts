import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

const dataDir = join(import.meta.dirname, '../data')
mkdirSync(dataDir, { recursive: true })

const db = openDb(join(dataDir, 'sly.db'))
const app = createApp({ db })

// Local interface only: the API has no authentication.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port: Number(process.env.PORT || 3001) }, ({ port }) =>
  console.log(`SLY API: http://localhost:${port}`),
)

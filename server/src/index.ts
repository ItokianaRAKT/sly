import { EventEmitter } from 'node:events'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { serve } from '@hono/node-server'
import { createApp, type Events } from './app.ts'
import { openDb } from './db.ts'
import { createScanner } from './scan/scan.ts'
import { startSchedule } from './scan/schedule.ts'

const dataDir = join(import.meta.dirname, '../data')
mkdirSync(dataDir, { recursive: true })

const db = openDb(join(dataDir, 'sly.db'))
const events: Events = new EventEmitter()
events.setMaxListeners(0) // One listener per open tab.
const scanner = createScanner({ db, onOpportunity: (o) => events.emit('opportunity', o) })
const app = createApp({ db, scanner, events })
startSchedule(db, scanner)

// Local interface only: the API has no authentication.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port: Number(process.env.PORT || 3001) }, ({ port }) =>
  console.log(`SLY API: http://localhost:${port}`),
)

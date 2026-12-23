import type { Db } from '../db.ts'
import type { Scanner } from './scan.ts'

const DAILY_HOUR = 8

/** The last and next daily scan times around a date, in local time. */
export function dailySlots(now: Date) {
  const last = new Date(now)
  last.setHours(DAILY_HOUR, 0, 0, 0)
  if (last > now) last.setDate(last.getDate() - 1)
  const next = new Date(last)
  next.setDate(next.getDate() + 1)
  return { last, next }
}

/** Checks every minute rather than sleeping 24 h, so a scan missed while the computer was off or asleep is caught up. */
export function startSchedule(db: Db, scanner: Scanner) {
  const tick = () => {
    const lastScan = db.lastScanAt()
    if (!lastScan || new Date(lastScan) < dailySlots(new Date()).last)
      scanner.run().catch((error) => console.error('Daily scan failed:', error))
  }
  tick()
  return setInterval(tick, 60_000)
}

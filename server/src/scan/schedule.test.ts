import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { openDb } from '../db.ts'
import { dailySlots, startSchedule } from './schedule.ts'

test('dailySlots surrounds the current time with two 08:00 slots', () => {
  const slots = (d: Date) => Object.values(dailySlots(d)).map((s) => [s.getDate(), s.getHours()])
  assert.deepEqual(slots(new Date(2026, 11, 23, 7, 59)), [[22, 8], [23, 8]])
  assert.deepEqual(slots(new Date(2026, 11, 23, 8, 0)), [[23, 8], [24, 8]])
})

test('the schedule catches up at start, then runs once a day', () => {
  mock.timers.enable({ apis: ['Date', 'setInterval'], now: new Date(2026, 11, 23, 12) })
  const db = openDb(':memory:')
  let runs = 0
  const run = async () => {
    runs++
    db.startScan()
    return []
  }
  const timer = startSchedule(db, { run })
  assert.equal(runs, 1)
  mock.timers.tick(19 * 3_600_000)
  assert.equal(runs, 1)
  mock.timers.tick(2 * 3_600_000)
  assert.equal(runs, 2)
  clearInterval(timer)
  mock.timers.reset()
})

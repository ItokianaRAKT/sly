import { useEffect, useState } from 'react'

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto', style: 'short' })
const clock = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' })
const shortDate = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' })

/** "il y a 2h", "hier", "dans 14h" */
export function formatRelative(iso: string, now: number) {
  const minutes = (Date.parse(iso) - now) / 60_000
  const size = Math.abs(minutes)
  const text =
    size < 60
      ? relative.format(Math.round(minutes), 'minute')
      : size < 1440
        ? relative.format(Math.round(minutes / 60), 'hour')
        : relative.format(Math.round(minutes / 1440), 'day')
  return text.replace(/(\d)\s+h$/, '$1h')
}

/** "Aujourd'hui 08:00", "Hier 08:00", "21 déc. 08:00" */
export function formatDayTime(iso: string, now: number) {
  const date = new Date(iso)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const day = date.toDateString()
  const label =
    day === new Date(now).toDateString()
      ? "Aujourd'hui"
      : day === yesterday.toDateString()
        ? 'Hier'
        : shortDate.format(date)
  return `${label} ${clock.format(date)}`
}

/** Current time, refreshed every minute so relative dates stay true in a tab left open. */
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

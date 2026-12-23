import { formatDayTime, formatRelative, useNow } from '../lib/time.ts'
import { useSly } from '../store/sly.store.ts'

export function Header() {
  const scan = useSly((s) => s.scan)
  const scanning = useSly((s) => s.scanning)
  const ready = useSly((s) => s.status === 'ready')
  const runScan = useSly((s) => s.runScan)
  // The clock ticks once a minute, so a scan that just ended can be ahead of it.
  const now = Math.max(useNow(), scan ? Date.parse(scan.lastScanAt) : 0)

  return (
    <header className="border-line bg-card border-b shadow-sm">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Emblem />
          SLY
        </h1>
        {scan && (
          <p className="border-line bg-canvas text-muted order-last w-full rounded-full border px-3.5 py-1.5 text-center text-sm md:order-none md:w-auto">
            <span className="text-ink font-medium">Scan quotidien :</span> {formatDayTime(scan.lastScanAt, now)} •
            Prochain {formatRelative(scan.nextScanAt, now)}
          </p>
        )}
        <button
          type="button"
          className="btn-primary flex items-center gap-2"
          disabled={scanning || !ready}
          aria-busy={scanning}
          onClick={runScan}
        >
          {scanning && (
            <span
              aria-hidden
              className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
            />
          )}
          {scanning ? 'Scan en cours…' : 'Actualiser maintenant'}
        </button>
      </div>
    </header>
  )
}

const Emblem = () => (
  <svg
    viewBox="0 0 32 34"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden
    className="text-navy size-9"
  >
    <path d="M10 13h12l-6 20zM16 13v14M14.8 13V5.5M17.2 13V5.5M4 9l3.5 8.5L1 17.5 10 27M28 9l-3.5 8.5 6.5 0L22 27" />
    <circle cx="16" cy="3.5" r="2" />
  </svg>
)

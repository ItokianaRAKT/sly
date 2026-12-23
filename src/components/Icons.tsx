const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

export const PlusIcon = () => (
  <svg {...base} className="size-4">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const CloseIcon = () => (
  <svg {...base} className="size-3.5">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const TrashIcon = () => (
  <svg {...base} strokeWidth={1.75} className="size-4">
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
  </svg>
)

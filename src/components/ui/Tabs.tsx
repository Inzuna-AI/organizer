interface Props<T extends string> {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  label?: string
}

/** Umschalter zwischen Ansichten einer Seite (z. B. Wochenplan / Gerichte, Kalender / Stundenplan) */
export function Tabs<T extends string>({ value, options, onChange, label = 'Ansicht' }: Props<T>) {
  // Ab 4 Reitern wird es auf dem Handy eng: Symbol über dem Text, Text kleiner
  const compact = options.length >= 4
  return (
    <div
      className="grid rounded-xl bg-slate-200 p-1 text-sm"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="tablist"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 min-w-0 rounded-lg font-medium ${value === o.value ? 'bg-white shadow-sm' : 'text-slate-600'}`}
        >
          {compact ? <CompactLabel label={o.label} /> : o.label}
        </button>
      ))}
    </div>
  )
}

/** „📅 Woche“ → Symbol oben, Text darunter (nur auf schmalen Bildschirmen) */
function CompactLabel({ label }: { label: string }) {
  const i = label.indexOf(' ')
  if (i < 0) return <>{label}</>
  return (
    <>
      <span className="block py-0.5 leading-none sm:hidden">{label.slice(0, i)}</span>
      <span className="block truncate px-0.5 text-xs leading-tight sm:hidden">{label.slice(i + 1)}</span>
      <span className="hidden sm:inline">{label}</span>
    </>
  )
}

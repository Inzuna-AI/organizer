// Farbauswahl mit Farben, die auf hellem und dunklem Hintergrund lesbar sind.

export const PALETTE = [
  // Rot und Rosa, Orange
  '#9f1239',
  '#e11d48',
  '#d9467a',
  '#f472b6',
  '#e76f51',
  '#f97316',
  // Gelb, Sand, Grün
  '#d97706',
  '#d4a017',
  '#b08968',
  '#84cc16',
  '#5fa463',
  '#16a34a',
  // Türkis, Blau
  '#047857',
  '#2a9d8f',
  '#0891b2',
  '#0ea5e9',
  '#3b82f6',
  '#4f46e5',
  // Violett, Grau
  '#6c8ea4',
  '#8e7dbe',
  '#a855f7',
  '#c026d3',
  '#475569',
  '#78716c',
]

/** Schon vergebene Farbe: wer sie hat (Symbol wird im Farbfeld gezeigt, Name im Tooltip) */
export interface ColorUse {
  icon: string
  name: string
}

interface Props {
  value: string
  onChange: (color: string) => void
  label?: string
  /** Vergebene Farben (Farbe in Kleinbuchstaben → Einträge). Bleiben auswählbar. */
  used?: Map<string, ColorUse[]>
}

export function ColorPicker({ value, onChange, label = 'Farbe', used }: Props) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-slate-700">{label}</legend>
      <div className="grid grid-cols-6 gap-2">
        {PALETTE.map((c) => {
          const uses = used?.get(c) ?? []
          const names = uses.map((u) => u.name).join(', ')
          return (
            <button
              key={c}
              type="button"
              onClick={() => onChange(c)}
              aria-label={uses.length ? `Farbe ${c}, schon vergeben: ${names}` : `Farbe ${c}`}
              title={uses.length ? `Schon vergeben: ${names}` : undefined}
              aria-pressed={value.toLowerCase() === c}
              className={`flex h-10 items-center justify-center rounded-full border-2 text-base leading-none ${
                value.toLowerCase() === c ? 'border-slate-900 ring-2 ring-white ring-inset' : 'border-transparent'
              }`}
              style={{ backgroundColor: c }}
            >
              {uses.length > 0 && (
                <span aria-hidden="true" className="flex items-center rounded-full bg-white/85 px-1.5 py-0.5 text-sm text-slate-900">
                  {uses[0].icon || '•'}
                  {uses.length > 1 && <span className="ml-0.5 text-[10px] font-semibold">+{uses.length - 1}</span>}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {used && used.size > 0 && (
        <p className="mt-1.5 text-xs text-slate-500">Mit Symbol = schon vergeben, kann trotzdem gewählt werden.</p>
      )}
    </fieldset>
  )
}

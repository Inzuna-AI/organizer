import type { ReactNode } from 'react'

interface Props {
  title: ReactNode
  /** Symbol vor der Überschrift, nur am PC */
  icon?: string
  open: boolean
  onToggle: () => void
  /** Farbe der Überschrift, z. B. 'text-red-600' */
  tone?: string
  /** Rechts neben der Überschrift, z. B. ein Link */
  extra?: ReactNode
  children: ReactNode
}

/** Abschnitt mit Überschrift zum Ein- und Ausklappen. Am PC (ab 1024 px) als Kachel. */
export function CollapsibleSection({ title, icon, open, onToggle, tone = 'text-slate-500', extra, children }: Props) {
  return (
    <section className="lg:rounded-3xl lg:border lg:border-slate-200 lg:bg-slate-100 lg:p-4 lg:dark:bg-slate-50">
      <div data-tile-head className={`mb-2 flex items-center justify-between gap-2 ${open ? '' : 'lg:mb-0'}`}>
        <h3 className={`text-sm font-semibold lg:text-base ${tone === 'text-slate-500' ? 'text-slate-500 lg:text-slate-700' : tone}`}>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="-ml-1 flex min-h-9 items-center gap-1.5 rounded-lg px-1"
          >
            <span aria-hidden className={`inline-block text-xs transition-transform ${open ? 'rotate-90' : ''}`}>
              ▶
            </span>
            {icon && (
              <span aria-hidden className="hidden lg:inline">
                {icon}
              </span>
            )}
            {title}
          </button>
        </h3>
        {extra}
      </div>
      {open && children}
    </section>
  )
}

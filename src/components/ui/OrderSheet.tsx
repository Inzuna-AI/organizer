import { useEffect } from 'react'
import { moveEntry } from '@/lib/order'
import { Button } from './Button'

interface Props<T extends string> {
  open: boolean
  title: string
  hint?: string
  /** Einträge in der aktuellen Reihenfolge */
  items: Array<{ key: T; label: string }>
  onChange: (order: T[]) => void
  onClose: () => void
  /** Standardreihenfolge; zeigt den Knopf „Standard“ */
  defaultOrder?: T[]
}

/** Bottom-Sheet: Reihenfolge mit ↑/↓ ändern; jede Änderung gilt sofort. */
export function OrderSheet<T extends string>({ open, title, hint, items, onChange, onClose, defaultOrder }: Props<T>) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const order = items.map((i) => i.key)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-title"
        className="max-h-[85dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="order-title" className="text-lg font-semibold">
          {title}
        </h2>
        {hint && <p className="text-sm text-slate-600">{hint}</p>}
        <ol className="space-y-2">
          {items.map(({ key, label }, i) => (
            <li key={key} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-1 pr-1 pl-3">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
              <button
                type="button"
                disabled={i === 0}
                onClick={() => onChange(moveEntry(order, i, -1))}
                aria-label={`${label} nach oben`}
                className="flex size-11 items-center justify-center rounded-lg text-lg text-brand-700 active:bg-brand-50 disabled:opacity-25"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === items.length - 1}
                onClick={() => onChange(moveEntry(order, i, 1))}
                aria-label={`${label} nach unten`}
                className="flex size-11 items-center justify-center rounded-lg text-lg text-brand-700 active:bg-brand-50 disabled:opacity-25"
              >
                ↓
              </button>
            </li>
          ))}
        </ol>
        <div className={`grid gap-2 pt-1 ${defaultOrder ? 'grid-cols-2' : ''}`}>
          {defaultOrder && (
            <Button
              variant="secondary"
              disabled={order.join() === defaultOrder.join()}
              onClick={() => onChange(defaultOrder)}
            >
              Standard
            </Button>
          )}
          <Button onClick={onClose}>Fertig</Button>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/Button'
import { useTripChoices } from '../store'

interface Props {
  /** bereits gewählte Listen (beim Ändern) */
  selected?: string[]
  submitLabel: string
  onSubmit: (listIds: string[]) => void
  onClose: () => void
}

/** „Wohin geht es heute?“: Einkaufslisten für den heutigen Einkauf ankreuzen. Nur einbinden, wenn geöffnet. */
export function TripListsDialog({ selected = [], submitLabel, onSubmit, onClose }: Props) {
  const choices = useTripChoices()
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set(selected))
  const chosen = choices.filter((c) => ids.has(c.id)).map((c) => c.id)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function toggle(id: string) {
    setIds((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  // Portal: Aufgabenzeilen sind verschiebbar (transform), darin wäre „fixed“ nicht der ganze Bildschirm
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-title"
        className="max-h-[85dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="trip-title" className="text-lg font-semibold">
          🛒 Wohin geht es heute?
        </h2>
        <p className="text-sm text-slate-600">Kreuze die Einkaufslisten an, die du heute ansteuerst.</p>
        <ul className="space-y-2">
          {choices.map((c) => (
            <li key={c.id}>
              <label
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 ${
                  ids.has(c.id) ? 'border-brand-700 bg-brand-50' : 'border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={ids.has(c.id)}
                  onChange={() => toggle(c.id)}
                  className="size-6 shrink-0 accent-brand-700"
                />
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                <span className={`shrink-0 text-sm ${c.open ? 'font-medium text-brand-700' : 'text-slate-400'}`}>
                  {c.open ? `${c.open} offen` : 'leer'}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Abbrechen
          </Button>
          <Button disabled={chosen.length === 0} onClick={() => onSubmit(chosen)}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

import { Link } from 'react-router'
import { openShoppingList, useTripLists } from '@/features/shopping'

interface Props {
  listIds: string[]
  onEdit: () => void
}

/** Unter einer für heute vorgenommenen Einkaufs-Aufgabe: gewählte Listen mit offenen Artikeln, Tipp öffnet die Liste */
export function TripRow({ listIds, onEdit }: Props) {
  const lists = useTripLists(listIds)
  return (
    <div className="flex flex-wrap gap-2 pr-3 pb-3">
      {lists.map((l) => (
        <Link
          key={l.id}
          to="/einkauf"
          onClick={() => openShoppingList(l.id)}
          aria-label={`Liste „${l.name}“ öffnen, ${l.open ? `${l.open} offen` : 'fertig'}`}
          className={`flex min-h-9 max-w-full items-center gap-1.5 rounded-full border px-3 text-sm ${
            l.open ? 'border-brand-700 bg-brand-50 font-medium active:bg-brand-100' : 'border-slate-200 text-slate-500 active:bg-slate-50'
          }`}
        >
          <span className="truncate">{l.name}</span>
          <span className="shrink-0">{l.open || '✓'}</span>
        </Link>
      ))}
      <button
        type="button"
        onClick={onEdit}
        className="min-h-9 rounded-full border border-dashed border-slate-300 px-3 text-sm text-slate-600 active:bg-slate-50"
      >
        {lists.length ? 'Ändern' : '🛒 Listen wählen'}
      </button>
    </div>
  )
}

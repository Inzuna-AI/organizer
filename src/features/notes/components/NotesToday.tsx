import { Link } from 'react-router'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { useNotes } from '../store'
import { NoteCard } from './NoteCard'

/** So viele Notizen zeigt die Kachel */
const NOTES_PREVIEW = 4

interface Props {
  open: boolean
  onToggle: () => void
}

/** Kachel in „Heute“ am PC: angeheftete und zuletzt geänderte Notizen */
export function NotesTodaySection({ open, onToggle }: Props) {
  const notes = useNotes()
  return (
    <CollapsibleSection
      title={`Notizen (${notes.length})`}
      icon="📝"
      open={open}
      onToggle={onToggle}
      extra={
        <Link to={notes.length > 0 ? '/notizen' : '/notizen/neu'} className="text-xs text-brand-700">
          {notes.length > 0 ? 'Alle anzeigen' : '＋ Neue Notiz'}
        </Link>
      }
    >
      {notes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
          Noch keine Notizen.
        </p>
      ) : (
        <ul className="grid grid-cols-2 items-start gap-2">
          {notes.slice(0, NOTES_PREVIEW).map((n) => (
            <li key={n.id} className="min-w-0">
              <NoteCard note={n} />
            </li>
          ))}
        </ul>
      )}
    </CollapsibleSection>
  )
}

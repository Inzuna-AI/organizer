// Notizen: reine Logik (Sortierung, Vorschau, leere Zettel).
import type { ChecklistItem, Note, NoteTable } from '@/types/data'
import { firstCell, isEmptyTable } from './table'

/** Inhalt, den man im Editor bearbeitet */
export interface NoteDraft {
  title: string
  text: string
  checklist: ChecklistItem[]
  color: string | null
  pinned: boolean
  /** fehlt = keine Tabelle */
  tables?: NoteTable[]
}

export const EMPTY_DRAFT: NoteDraft = { title: '', text: '', checklist: [], color: null, pinned: false }

/** Angeheftete zuerst, sonst zuletzt geänderte oben. */
export function sortNotes(notes: Note[]): Note[] {
  return notes
    .filter((n) => !n.deleted)
    .sort((a, b) => (a.pinned === b.pinned ? b.updatedAt.localeCompare(a.updatedAt) : a.pinned ? -1 : 1))
}

/** Kein Titel, kein Text, keine Punkte, keine ausgefüllte Tabelle → Zettel wird nicht angelegt bzw. verworfen. */
export function isEmptyNote(n: Pick<NoteDraft, 'title' | 'text' | 'checklist' | 'tables'>): boolean {
  return !n.title.trim() && !n.text.trim() && n.checklist.every((i) => !i.title.trim()) && (n.tables ?? []).every(isEmptyTable)
}

/** Überschrift auf der Kachel: Titel, sonst erste Textzeile, erster Punkt oder erste Tabellenzelle. */
export function noteHeading(n: Pick<NoteDraft, 'title' | 'text' | 'checklist' | 'tables'>): string {
  const firstLine = n.text.split('\n').find((l) => l.trim())?.trim()
  const firstItem = n.checklist.find((i) => i.title.trim())?.title.trim()
  return n.title.trim() || firstLine || firstItem || firstCell(n.tables) || 'Leere Notiz'
}

/** Text unter der Überschrift (ohne die Zeile, die schon als Überschrift dient). */
export function notePreview(n: Pick<NoteDraft, 'title' | 'text'>, maxChars = 160): string {
  let lines = n.text.split('\n').map((l) => l.trim()).filter(Boolean)
  if (!n.title.trim()) lines = lines.slice(1)
  const s = lines.join('\n')
  return s.length > maxChars ? `${s.slice(0, maxChars).trimEnd()} …` : s
}

/** „3/5“ für Zettel mit Punkten, sonst null */
export function checklistProgress(items: ChecklistItem[]): string | null {
  const real = items.filter((i) => i.title.trim())
  return real.length ? `${real.filter((i) => i.done).length}/${real.length}` : null
}

/** Leere Punkte (z. B. versehentlich angelegt) nicht speichern */
export function cleanChecklist(items: ChecklistItem[]): ChecklistItem[] {
  return items.filter((i) => i.title.trim())
}

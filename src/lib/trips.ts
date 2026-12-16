// Einkauf für heute: Welche Einkaufslisten gehören zu den heute vorgenommenen Einkaufs-Aufgaben?
// Reine Logik, genutzt von Aufgaben (Auswahl, Abhaken) und Einkaufszettel (Hinweis „Heute noch“).

import type { Occurrence, Task } from '@/types/data'
import { isOngoing } from './periods'
import { isSeries, occurrenceId } from './recurrence'

/** Listen aller für heute vorgenommenen, noch offenen Einkäufe (ohne Doppelte) */
export function todaysTripLists(tasks: Task[], occurrences: Occurrence[], today: string): string[] {
  const ids = new Set<string>()
  for (const t of tasks) {
    const p = t.plannedFor
    if (t.deleted || !t.shopping || p?.date !== today || !p.listIds) continue
    const date = isOngoing(t) ? today : isSeries(t) ? p.occurrenceDate : null
    const done = date
      ? occurrences.some((o) => o.id === occurrenceId(t.id, date) && !o.deleted && o.status !== 'open')
      : t.status === 'done'
    if (!done) p.listIds.forEach((id) => ids.add(id))
  }
  return [...ids]
}

// Konkrete Termine von Aufgaben (Serien aufgelöst) für Zusammenfassung, Erinnerungen und App-Badge.
// Rein, ohne Store: genutzt von der App und von src/notify (Node).
import type { DataFile, Task } from '@/types/data'
import { expandRange, isSeries, overdueInstance } from './recurrence'
import { isPeriodTask } from './periods'
import { concernsMe, sharedPersonIds } from './persons'

/** Ein konkreter Termin einer Aufgabe (bei Serien eine Instanz) */
export interface Slot {
  task: Task
  /** ursprüngliches Datum bei Serien, sonst null */
  date: string | null
  startAt: string
  allDay: boolean
  status: 'open' | 'done'
  assigneeIds: string[]
}

/** Termine aller Aufgaben im Zeitraum [from, to] (nach tatsächlichem Datum); ohne Zeitraum-Aufgaben (kein fester Tag) */
export function slotsBetween(data: Pick<DataFile, 'tasks' | 'occurrences'>, from: string, to: string): Slot[] {
  const out: Slot[] = []
  for (const t of data.tasks) {
    if (t.deleted || !t.startAt || isPeriodTask(t)) continue
    if (isSeries(t)) {
      for (const i of expandRange(t, data.occurrences, from, to)) {
        out.push({ task: t, date: i.date, startAt: i.startAt, allDay: i.allDay, status: i.status, assigneeIds: i.assigneeIds })
      }
    } else {
      const day = t.startAt.slice(0, 10)
      if (day >= from && day <= to) {
        out.push({
          task: t,
          date: null,
          startAt: t.startAt,
          allDay: t.allDay || t.startAt.length < 16,
          status: t.status,
          assigneeIds: t.assigneeIds,
        })
      }
    }
  }
  return out
}

/** Überfällige offene Termine (bei Serien nur der letzte verpasste, wie in der App) */
export function overdueSlots(data: Pick<DataFile, 'tasks' | 'occurrences'>, today: string): Slot[] {
  const out: Slot[] = []
  for (const t of data.tasks) {
    if (t.deleted || !t.startAt || isPeriodTask(t)) continue
    if (isSeries(t)) {
      const i = overdueInstance(t, data.occurrences, today)
      if (i) out.push({ task: t, date: i.date, startAt: i.startAt, allDay: i.allDay, status: 'open', assigneeIds: i.assigneeIds })
    } else if (t.status === 'open' && t.startAt.slice(0, 10) < today) {
      out.push({ task: t, date: null, startAt: t.startAt, allDay: t.allDay, status: 'open', assigneeIds: t.assigneeIds })
    }
  }
  return out
}

/**
 * Zahl fürs App-Badge: offene Aufgaben von heute plus überfällige, die mir, einem Kind (shared)
 * oder niemandem zugeordnet sind. Ohne Zeitraum-Aufgaben.
 */
export function badgeCount(data: Pick<DataFile, 'tasks' | 'occurrences' | 'persons'>, personId: string | null, today: string): number {
  const shared = sharedPersonIds(data.persons)
  const mine = (s: Slot) => s.status === 'open' && (s.assigneeIds.length === 0 || concernsMe(s.assigneeIds, personId, shared))
  return slotsBetween(data, today, today).filter(mine).length + overdueSlots(data, today).filter(mine).length
}

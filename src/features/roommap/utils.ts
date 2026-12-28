// Wohnungsübersicht: Aufgaben auf Räume verteilen und beschriften (reine Logik, Anordnung: layout.ts).
import type { Room } from '@/types/data'
import { formatDay } from '@/lib/dates'
import { describePeriodRepeat, isOngoing, periodInterval, untilLabel } from '@/lib/periods'
import { describeRule } from '@/lib/recurrence'
import { sortTasks, taskPeriod, type TaskInstance } from '@/features/tasks'

export type MapView = 'active' | 'all'

/** Ast „Ohne Raum“ (auch für Aufgaben, deren Raum gelöscht wurde) */
export const NO_ROOM = 'ohne'

export interface Branch {
  id: string
  name: string
  icon: string
  color: string
  tasks: TaskInstance[]
}

/**
 * Jede nicht endgültig erledigte Aufgabe genau einmal: bei Serien der früheste offene Termin,
 * Daueraufgaben immer (auch wenn sie heute schon abgehakt sind).
 */
export function currentTasks(instances: TaskInstance[]): TaskInstance[] {
  const byId = new Map<string, TaskInstance>()
  for (const t of instances) {
    if (isOngoing(t) ? !t.current : t.status !== 'open') continue
    const known = byId.get(t.id)
    if (!known || (t.startAt ?? '') < (known.startAt ?? '')) byId.set(t.id, t)
  }
  return [...byId.values()]
}

/** Jetzt dran: Tag heute oder früher, Zeitraum schon begonnen, Daueraufgabe heute noch offen. Ohne Inbox. */
export function isActive(t: TaskInstance, today: string): boolean {
  if (t.status !== 'open') return false
  return isOngoing(t) || (!!t.startAt && t.startAt.slice(0, 10) <= today)
}

/** Alle Räume in ihrer Reihenfolge, auch leere; „Ohne Raum“ nur, wenn es solche Aufgaben gibt */
export function buildBranches(rooms: Room[], tasks: TaskInstance[]): Branch[] {
  const known = new Set(rooms.map((r) => r.id))
  const of = (id: string) => sortTasks(tasks.filter((t) => (t.roomId && known.has(t.roomId) ? t.roomId : NO_ROOM) === id))
  const out: Branch[] = rooms.map((r) => ({ id: r.id, name: r.name, icon: r.icon, color: r.color, tasks: of(r.id) }))
  const rest = of(NO_ROOM)
  if (rest.length > 0) out.push({ id: NO_ROOM, name: 'Ohne Raum', icon: '📋', color: '#7b8799', tasks: rest })
  return out
}

/** Fälligkeit und Intervall: „Heute · Jede Woche am Mo“, „bis So, 03.01. · 1 Woche nach Erledigung“ */
export function dueLabel(t: TaskInstance, today: string, seriesStart: string | null): string {
  if (isOngoing(t)) return 'Dauerhaft'
  if (!t.startAt) return 'Ohne Termin'
  const period = taskPeriod(t)
  const due = !period
    ? formatDay(t.startAt.slice(0, 10), today)
    : period.from > today
      ? `ab ${formatDay(period.from, today)}`
      : untilLabel(period.to, today)
  if (!t.recurrenceRule) return due
  const repeat = period
    ? describePeriodRepeat(t.period ?? 'week', periodInterval(t), t.recurrenceMode)
    : describeRule(t.recurrenceRule, (seriesStart ?? t.startAt).slice(0, 10), t.recurrenceMode)
  return `${due} · ${repeat}`
}

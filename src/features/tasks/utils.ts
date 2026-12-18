// Reine Aufgabenlogik: Datum/Zeit, Filter, Sortierung, Gruppierung, Heute-Ansicht.

import type { ChecklistItem, Occurrence, Priority, Task } from '@/types/data'
import { addDays, formatDay } from '@/lib/dates'
import { newBase, touch } from '@/lib/records'
import { concernsMe } from '@/lib/persons'
import {
  doneInstances,
  expandRange,
  freeStart,
  isSeries,
  nextAfterCompletion,
  nextOpen,
  occurrenceId,
  occurrenceMap,
  overdueInstance,
  type Instance,
} from '@/lib/recurrence'
import { isOngoing, isPeriodTask, periodInstances, periodLabel, periodRange, periodStartOf, type PeriodUnit } from '@/lib/periods'

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export const DURATION_OPTIONS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360]

export function formatDuration(min: number): string {
  if (min < 60) return `${min} Min.`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} Std. ${m} Min.` : `${h} Std.`
}

// ---------- Datum und Uhrzeit ----------

/** JJJJ-MM-TT oder null (Inbox) */
export function taskDate(t: Pick<Task, 'startAt'>): string | null {
  return t.startAt ? t.startAt.slice(0, 10) : null
}

/** HH:MM oder null (ganztägig / Inbox) */
export function taskTime(t: Pick<Task, 'startAt' | 'allDay'>): string | null {
  if (!t.startAt || t.allDay || t.startAt.length < 16) return null
  return t.startAt.slice(11, 16)
}

/** Aus Formularwerten: Datum leer → Inbox, Uhrzeit leer → ganztägig */
export function buildStartAt(date: string, time: string): { startAt: string | null; allDay: boolean } {
  if (!date) return { startAt: null, allDay: false }
  if (!time) return { startAt: date, allDay: true }
  return { startAt: `${date}T${time}`, allDay: false }
}

export function isInbox(t: Task): boolean {
  return !t.startAt && !isOngoing(t)
}

export function isOverdue(t: Task, today: string): boolean {
  const range = taskPeriod(t)
  if (range) return t.status === 'open' && range.to < today
  const d = taskDate(t)
  return t.status === 'open' && d !== null && d < today
}

/** Zeitraum einer Aufgabe bzw. eines Serien-Zeitraums (startAt = erster Tag); null = fester Tag */
export function taskPeriod(t: Pick<Task, 'period' | 'startAt' | 'recurrenceRule'>): { from: string; to: string } | null {
  if (!isPeriodTask(t)) return null
  return periodRange(t, t.startAt!.slice(0, 10))
}

export function checklistProgress(items: ChecklistItem[]): { done: number; total: number } {
  return { done: items.filter((i) => i.done).length, total: items.length }
}

// ---------- Anlegen ----------

export type TaskInput = Pick<
  Task,
  | 'title'
  | 'description'
  | 'roomId'
  | 'priority'
  | 'startAt'
  | 'allDay'
  | 'durationMin'
  | 'assigneeIds'
  | 'checklist'
  | 'recurrenceRule'
  | 'recurrenceMode'
  | 'rotation'
  | 'reminderTimes'
  | 'period'
  | 'ongoing'
  | 'shopping'
>

export function createTask(input: TaskInput, personId: string | null): Task {
  return {
    ...newBase(personId),
    ...input,
    // Eine Serie und ein Zeitraum brauchen einen Starttermin
    recurrenceRule: input.startAt ? input.recurrenceRule : null,
    period: input.startAt ? (input.period ?? null) : null,
    ongoing: isOngoing(input) || undefined,
    status: 'open',
    completedAt: null,
  }
}

// ---------- Serien → einzelne Termine ----------

/**
 * Aufgabe, wie sie in Listen erscheint. Bei Serien ein einzelner Termin:
 * startAt, status, completedAt und assigneeIds gelten für diesen Termin.
 */
export interface TaskInstance extends Task {
  /** ursprüngliches Datum des Termins (nur bei Serien), bei Daueraufgaben der Tag */
  occurrenceDate?: string
  /** Termin wurde einzeln verschoben */
  moved?: boolean
  /** wer den Termin abgehakt hat */
  completedBy?: string | null
  /** Daueraufgabe: Eintrag für heute (offen oder heute erledigt), nicht der Verlauf */
  current?: boolean
}

export function toTaskInstance(t: Task, i: Instance): TaskInstance {
  return {
    ...t,
    startAt: i.startAt,
    allDay: i.allDay,
    status: i.status,
    completedAt: i.completedAt,
    assigneeIds: i.assigneeIds,
    occurrenceDate: i.date,
    moved: i.moved,
    completedBy: i.completedBy,
  }
}

/** Schlüssel für React-Listen */
export function instanceKey(t: TaskInstance): string {
  return t.occurrenceDate ? `${t.id}:${t.occurrenceDate}` : t.id
}

/** Link zur Bearbeitung (bei Serien mit Termin) */
export function taskLink(t: TaskInstance): string {
  return t.occurrenceDate && !isOngoing(t) ? `/aufgaben/${t.id}?datum=${t.occurrenceDate}` : `/aufgaben/${t.id}`
}

/** Daueraufgabe: ein Eintrag für heute (offen oder heute erledigt) und die früheren Male als erledigt */
function ongoingInstances(t: Task, occurrences: Occurrence[], today: string): TaskInstance[] {
  const open: TaskInstance = { ...t, status: 'open', completedAt: null, occurrenceDate: today, current: true }
  const done = occurrences
    .filter((o) => o.taskId === t.id && !o.deleted && o.status === 'done')
    .map((o): TaskInstance => ({
      ...t,
      status: 'done',
      completedAt: o.completedAt,
      completedBy: o.completedBy,
      occurrenceDate: o.originalDate,
      current: o.originalDate === today,
    }))
  return done.some((i) => i.current) ? done : [open, ...done]
}

/**
 * Für Listen (Heute, Geplant, Zeitraum, Erledigt): einmalige Aufgaben unverändert, Serien als einzelne Termine:
 * der letzte verpasste (überfällig), alle von heute und morgen, der nächste offene und alle erledigten.
 * Zeitraum-Serien: der laufende Zeitraum, ggf. der nächste und alle erledigten (siehe periodInstances).
 */
export function listInstances(tasks: Task[], occurrences: Occurrence[], today: string): TaskInstance[] {
  const out: TaskInstance[] = []
  for (const t of tasks) {
    if (t.deleted) continue
    if (isOngoing(t)) {
      out.push(...ongoingInstances(t, occurrences, today))
      continue
    }
    if (!isSeries(t)) {
      out.push(t)
      continue
    }
    if (isPeriodTask(t)) {
      for (const i of periodInstances(t, occurrences, today)) out.push(toTaskInstance(t, i))
      continue
    }
    const byDate = new Map<string, Instance>()
    const add = (i: Instance | null) => {
      if (i) byDate.set(i.date, i)
    }
    add(overdueInstance(t, occurrences, today))
    expandRange(t, occurrences, today, addDays(today, 1)).forEach(add)
    add(nextOpen(t, occurrences, today))
    doneInstances(t, occurrences).forEach(add)
    for (const i of byDate.values()) out.push(toTaskInstance(t, i))
  }
  return out
}

/** Occurrence anlegen oder ändern (deterministische id, gelöschte werden wiederbelebt). */
export function upsertOccurrence(
  list: Occurrence[],
  taskId: string,
  date: string,
  personId: string | null,
  changes: Partial<Occurrence>,
): Occurrence[] {
  const id = occurrenceId(taskId, date)
  const existing = list.find((o) => o.id === id)
  if (existing) {
    return list.map((o) => (o.id === id ? touch(o, personId, { deleted: false, ...changes }) : o))
  }
  const rec: Occurrence = {
    ...newBase(personId),
    id,
    taskId,
    originalDate: date,
    movedTo: null,
    status: 'open',
    completedAt: null,
    completedBy: null,
    assigneeId: null,
    ...changes,
  }
  return [...list, rec]
}

/** „Diesmal auslassen“ bei after_completion: ein Abstand ab heute bzw. ab dem Beginn, falls der noch kommt */
export function skippedStart(t: Task, occurrences: Occurrence[], today: string): string {
  const start = t.startAt!.slice(0, 10)
  return freeStart(nextAfterCompletion(t, start > today ? start : today), occurrenceMap(occurrences, t.id))
}

/** Stand vor dem Abhaken, für „Rückgängig“ */
export interface DoneUndo {
  task: Task
  /** Termin bzw. Tag (Serien, Daueraufgaben); null = einmalige Aufgabe */
  date: string | null
  /** Occurrence vorher (evtl. gelöscht); null = gab es noch nicht */
  occurrence: Occurrence | null
  /** Beginn der Aufgabe nach dem Abhaken (ab Erledigung springt er weiter) */
  startAfter: string | null
}

/**
 * Abhaken zurücknehmen: genau der alte Stand, auch „Diesmal zuständig“ und Verschiebungen.
 * Hat inzwischen jemand anderes den Termin geöffnet oder den Beginn geändert, bleibt das stehen.
 */
export function revertDone<T extends { tasks: Task[]; occurrences: Occurrence[] }>(
  data: T,
  undo: DoneUndo,
  personId: string | null,
): T {
  const { task, date, occurrence, startAfter } = undo
  if (!date) {
    return {
      ...data,
      tasks: data.tasks.map((t) =>
        t.id === task.id && t.status === 'done' ? touch(t, personId, { status: task.status, completedAt: task.completedAt }) : t,
      ),
    }
  }
  const id = occurrenceId(task.id, date)
  if (!data.occurrences.some((o) => o.id === id && !o.deleted && o.status === 'done')) return data
  return {
    ...data,
    occurrences: data.occurrences.map((o) =>
      o.id === id ? (occurrence ? touch(occurrence, personId) : touch(o, personId, { deleted: true })) : o,
    ),
    tasks:
      startAfter === task.startAt
        ? data.tasks
        : data.tasks.map((t) =>
            t.id === task.id && t.startAt === startAfter ? touch(t, personId, { startAt: task.startAt }) : t,
          ),
  }
}

// ---------- Filter ----------

export type TaskView = 'planned' | 'period' | 'inbox' | 'done'

export interface TaskFilter {
  view: TaskView
  roomId: string | null
  personId: string | null
  /** nur Aufgaben, die meId zugewiesen sind */
  mineOnly: boolean
  meId: string | null
  /** Kinder ohne Gerät: ihre Aufgaben zählen bei „Meine“ für alle (sharedPersonIds) */
  shared?: string[]
}

export function matchesFilter(t: Task, f: Omit<TaskFilter, 'view'>): boolean {
  if (t.deleted) return false
  if (f.roomId && t.roomId !== f.roomId) return false
  if (f.personId && !t.assigneeIds.includes(f.personId)) return false
  if (f.mineOnly && !concernsMe(t.assigneeIds, f.meId, f.shared)) return false
  return true
}

export function inView(t: TaskInstance, view: TaskView): boolean {
  if (view === 'done') return t.status === 'done'
  if (view === 'inbox') return t.status === 'open' && isInbox(t)
  // Daueraufgaben bleiben auch nach dem Abhaken stehen
  if (view === 'period' && isOngoing(t)) return !!t.current
  if (view === 'period') return t.status === 'open' && isPeriodTask(t)
  return t.status === 'open' && !!t.startAt && !isPeriodTask(t)
}

export function filterTasks(tasks: TaskInstance[], f: TaskFilter): TaskInstance[] {
  const out = tasks.filter((t) => inView(t, f.view) && matchesFilter(t, f))
  return f.view === 'done' ? sortDone(out) : sortTasks(out)
}

// ---------- Sortierung ----------

/** Nach Datum, dann ganztägig vor Uhrzeit, dann Priorität, dann Titel. Inbox nach Priorität/Erstellung. */
export function sortTasks(tasks: TaskInstance[]): TaskInstance[] {
  return [...tasks].sort((a, b) => {
    const da = taskDate(a) ?? '9999'
    const db = taskDate(b) ?? '9999'
    if (da !== db) return da < db ? -1 : 1
    const ta = taskTime(a) ?? ''
    const tb = taskTime(b) ?? ''
    if (ta !== tb) return ta < tb ? -1 : 1
    const pa = PRIORITY_RANK[a.priority] ?? 1
    const pb = PRIORITY_RANK[b.priority] ?? 1
    if (pa !== pb) return pa - pb
    return a.title.localeCompare(b.title, 'de')
  })
}

export type TaskSort = 'standard' | 'room' | 'person' | 'short' | 'long'

export const TASK_SORTS: Array<{ key: TaskSort; label: string }> = [
  { key: 'standard', label: 'Standard' },
  { key: 'room', label: '🏠 Raum' },
  { key: 'person', label: '👤 Person' },
  { key: 'short', label: '⏱ Kurz zuerst' },
  { key: 'long', label: '⏱ Lang zuerst' },
]

export interface SortContext {
  /** Raum-id → Position (Reihenfolge der Räume) */
  roomOrder: Map<string, number>
  /** Person-id → Position (Reihenfolge der Personen) */
  personOrder: Map<string, number>
}

/**
 * Innerhalb einer Gruppe umsortieren. Stabil: Bei Gleichstand bleibt die bisherige (Standard-)Reihenfolge.
 * Ohne Raum, ohne Person bzw. ohne Dauer steht hinten.
 */
export function applySort<T extends Pick<Task, 'roomId' | 'assigneeIds' | 'durationMin'>>(
  tasks: T[],
  sort: TaskSort,
  ctx: SortContext,
): T[] {
  if (sort === 'standard') return tasks
  const key = (t: T): number => {
    if (sort === 'room') return (t.roomId != null ? ctx.roomOrder.get(t.roomId) : undefined) ?? Infinity
    if (sort === 'person') return Math.min(Infinity, ...t.assigneeIds.map((id) => ctx.personOrder.get(id) ?? Infinity))
    if (!t.durationMin) return Infinity
    return sort === 'short' ? t.durationMin : -t.durationMin
  }
  return [...tasks].sort((a, b) => {
    const ka = key(a)
    const kb = key(b)
    return ka === kb ? 0 : ka < kb ? -1 : 1
  })
}

/** Erledigte: zuletzt erledigt zuerst */
export function sortDone(tasks: TaskInstance[]): TaskInstance[] {
  return [...tasks].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
}

// ---------- Gruppierung ----------

export interface TaskGroup {
  key: string
  label: string
  overdue?: boolean
  tasks: TaskInstance[]
}

/** Geplante Aufgaben nach Tag gruppieren, überfällige zuerst in einer eigenen Gruppe. */
export function groupByDay(tasks: TaskInstance[], today: string): TaskGroup[] {
  const groups: TaskGroup[] = []
  const overdue = tasks.filter((t) => isOverdue(t, today))
  if (overdue.length) groups.push({ key: 'overdue', label: 'Überfällig', overdue: true, tasks: overdue })
  const byDay = new Map<string, TaskInstance[]>()
  for (const t of tasks) {
    if (isOverdue(t, today)) continue
    const d = taskDate(t)
    if (!d) continue
    if (!byDay.has(d)) byDay.set(d, [])
    byDay.get(d)!.push(t)
  }
  for (const [d, list] of [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    groups.push({ key: d, label: formatDay(d, today), tasks: list })
  }
  return groups
}

/**
 * Zeitraum-Aufgaben gruppieren: Daueraufgaben ganz oben, dann überfällige (Zeitraum vorbei), jetzt aktive
 * (was zuerst endet, zuerst) und kommende (was zuerst beginnt, zuerst).
 */
export function groupByPeriod(tasks: TaskInstance[], today: string): TaskGroup[] {
  const ongoing = tasks.filter(isOngoing)
  const rest = tasks.filter((t) => !isOngoing(t) && taskPeriod(t))
  const groups: TaskGroup[] = [
    { key: 'ongoing', label: 'Dauerhaft', tasks: ongoing },
    { key: 'overdue', label: 'Überfällig', overdue: true, tasks: sortByPeriodEnd(rest.filter((t) => isOverdue(t, today))) },
    {
      key: 'active',
      label: 'Jetzt aktiv',
      tasks: sortByPeriodEnd(rest.filter((t) => periodStarted(t, today) && !isOverdue(t, today))),
    },
    { key: 'upcoming', label: 'Kommt später', tasks: sortTasks(rest.filter((t) => !periodStarted(t, today))) },
  ]
  return groups.filter((g) => g.tasks.length > 0)
}

/** Liegt today im Zeitraum (oder ist er schon vorbei)? Für die Heute-Ansicht. */
export function periodStarted(t: Task, today: string): boolean {
  const range = taskPeriod(t)
  return !!range && range.from <= today
}

/** Für das Formular: Auswahl der nächsten Wochen bzw. Monate */
export function periodChoices(unit: PeriodUnit, today: string, count: number): Array<{ from: string; label: string }> {
  const out: Array<{ from: string; label: string }> = []
  let from = periodStartOf(today, unit)
  for (let i = 0; i < count; i++) {
    const range = periodRange({ period: unit, recurrenceRule: null, startAt: from }, from)
    const name = periodLabel(range, unit, today)
    const withDates =
      (unit === 'week' && (name === 'Diese Woche' || name === 'Nächste Woche')) || unit === 'quarter' || unit === 'half'
    const dates = withDates
      ? ` (${range.from.slice(8, 10)}.${range.from.slice(5, 7)}.–${range.to.slice(8, 10)}.${range.to.slice(5, 7)}.)`
      : ''
    out.push({ from, label: `${name}${dates}` })
    from = addDays(range.to, 1)
  }
  return out
}

// ---------- Für heute vornehmen (Zeitraum- und Daueraufgaben) ----------

/** Lässt sich die Aufgabe für heute vornehmen? Offene Daueraufgabe oder Zeitraum-Aufgabe, deren Zeitraum schon läuft (oder vorbei ist). */
export function canPlanToday(t: TaskInstance, today: string): boolean {
  return !t.deleted && t.status === 'open' && (isOngoing(t) || periodStarted(t, today))
}

/** Ist genau dieser Zeitraum für heute vorgenommen? Gestern Vorgenommenes zählt nicht mehr. */
export function plannedToday(t: TaskInstance, today: string): boolean {
  const p = t.plannedFor
  if (!p || p.date !== today) return false
  if (isOngoing(t)) return t.occurrenceDate === today
  return isPeriodTask(t) && (p.occurrenceDate ?? null) === (t.occurrenceDate ?? null)
}

/** Einkauf, der für heute vorgenommen und noch offen ist: gewählte Einkaufslisten (evtl. leer). Sonst null. */
export function tripListIds(t: TaskInstance, today: string): string[] | null {
  return t.shopping && t.status === 'open' && plannedToday(t, today) ? (t.plannedFor?.listIds ?? []) : null
}

// ---------- Heute-Ansicht ----------

export interface TodayBuckets {
  overdue: TaskInstance[]
  today: TaskInstance[]
  /** Zeitraum-Aufgaben, deren Zeitraum läuft */
  period: TaskInstance[]
  /** heute erledigt (fällig heute oder heute abgehakt) */
  doneToday: TaskInstance[]
  inboxCount: number
  tomorrowCount: number
}

export function todayBuckets(
  tasks: TaskInstance[],
  today: string,
  f: Pick<TaskFilter, 'mineOnly' | 'meId' | 'shared'>,
  completedDay: (iso: string) => string,
): TodayBuckets {
  const filter = { roomId: null, personId: null, mineOnly: f.mineOnly, meId: f.meId, shared: f.shared }
  const relevant = tasks.filter((t) => matchesFilter(t, filter))
  const open = relevant.filter((t) => t.status === 'open')
  const tomorrow = addDays(today, 1)
  // Für heute vorgenommene Zeitraum-Aufgaben stehen unter „Aufgaben heute“: bei „Meine“ die eigenen
  // (auch wenn jemand anderes zuständig ist), bei „Alle“ alle. Vorgenommene der anderen Person bleiben im Zeitraum.
  const plannedHere = (t: TaskInstance) =>
    plannedToday(t, today) && (!f.mineOnly || (!!f.meId && t.plannedFor?.personId === f.meId))
  const planned = tasks.filter((t) => !t.deleted && t.status === 'open' && plannedHere(t))
  return {
    overdue: sortTasks(open.filter((t) => isOverdue(t, today) && !plannedHere(t))),
    today: sortTasks([...open.filter((t) => !isPeriodTask(t) && taskDate(t) === today), ...planned]),
    period: sortByPeriodEnd(open.filter((t) => periodStarted(t, today) && !isOverdue(t, today) && !plannedHere(t))),
    doneToday: sortDone(
      relevant.filter(
        (t) =>
          t.status === 'done' &&
          ((!isPeriodTask(t) && taskDate(t) === today) ||
            (t.completedAt !== null && completedDay(t.completedAt) === today)),
      ),
    ),
    inboxCount: open.filter(isInbox).length,
    tomorrowCount: open.filter((t) => !isPeriodTask(t) && taskDate(t) === tomorrow).length,
  }
}

/** Zeitraum-Aufgaben: was zuerst endet, zuerst; dann Priorität und Titel */
function sortByPeriodEnd(tasks: TaskInstance[]): TaskInstance[] {
  return [...tasks].sort((a, b) => {
    const ea = taskPeriod(a)?.to ?? ''
    const eb = taskPeriod(b)?.to ?? ''
    if (ea !== eb) return ea < eb ? -1 : 1
    const pa = PRIORITY_RANK[a.priority] ?? 1
    const pb = PRIORITY_RANK[b.priority] ?? 1
    if (pa !== pb) return pa - pb
    return a.title.localeCompare(b.title, 'de')
  })
}

// Gemeinsame Bausteine für Benachrichtigungen (laufen im GitHub-Workflow, nicht in der App).
import type { DataFile, Device, Occurrence, Task } from '@/types/data'
import { isSeries, nextOpen } from '@/lib/recurrence'
import { formatDay } from '@/lib/dates'
import { concernsMe } from '@/lib/persons'
import { isPeriodTask, openPeriod, periodLabel, periodRange } from '@/lib/periods'
import { berlinParts, inQuietHours } from './time'

// Termine von Aufgaben liegen in lib/slots (auch für das App-Badge)
export { overdueSlots, slotsBetween, type Slot } from '@/lib/slots'
import { badgeCount } from '@/lib/slots'

/**
 * Jede Nachricht trägt die aktuelle Badge-Zahl des Geräts (offene Aufgaben heute + überfällig).
 * Ist das Badge auf dem Gerät abgeschaltet, steht 0 drin, damit ein altes Badge verschwindet.
 */
export function withBadges<M extends { device: Device; payload: PushPayload }>(messages: M[], data: DataFile, now: Date): M[] {
  const today = berlinParts(now).date
  return messages.map((m) => ({
    ...m,
    payload: {
      ...m.payload,
      badge: (m.device.notify.appBadge ?? true) ? badgeCount(data, m.device.personId, today) : 0,
    },
  }))
}

/** Inhalt einer Push-Nachricht; der Service Worker zeigt sie an. */
export interface PushPayload {
  title: string
  body: string
  /** relativ zur App, z. B. „#/aufgaben/<id>?datum=…“ */
  url: string
  tag?: string
  /** Zahl am App-Symbol (offene Aufgaben heute + überfällig); fehlt = Badge nicht ändern */
  badge?: number
}

/** Ruhezeiten dieses Geräts (Berliner Uhrzeit) */
export function isQuiet(device: Device, now: Date): boolean {
  return inQuietHours(berlinParts(now).time, device.notify.quietHours)
}

/** Abgelaufene Push-Anmeldungen (HTTP 404/410) als gelöscht markieren */
export function expireDevices(data: DataFile, ids: string[], nowIso: string): DataFile {
  if (ids.length === 0) return data
  const set = new Set(ids)
  return {
    ...data,
    devices: data.devices.map((d) =>
      set.has(d.id) ? { ...d, deleted: true, pushSubscription: null, updatedAt: nowIso, updatedBy: null } : d,
    ),
  }
}

/** Geräte, an die gesendet werden kann */
export function activeDevices(data: DataFile): Device[] {
  return data.devices.filter((d) => !d.deleted && d.pushSubscription?.endpoint)
}

export function personName(data: DataFile, id: string | null): string {
  return data.persons.find((p) => p.id === id)?.name ?? 'Jemand'
}

export function taskUrl(taskId: string, date: string | null): string {
  return date ? `#/aufgaben/${taskId}?datum=${date}` : `#/aufgaben/${taskId}`
}

export function eventUrl(eventId: string, date: string | null): string {
  return date ? `#/termine/${eventId}?datum=${date}` : `#/termine/${eventId}`
}

/** Wer ist aktuell zuständig? Bei Serien die Personen des nächsten offenen Termins. */
export function currentAssignees(t: Task, occurrences: Occurrence[], today: string): { ids: string[]; date: string | null } {
  if (!isSeries(t)) return { ids: t.assigneeIds, date: null }
  const i = isPeriodTask(t) ? openPeriod(t, occurrences, today) : nextOpen(t, occurrences, today)
  return i ? { ids: i.assigneeIds, date: i.date } : { ids: [], date: null }
}

/**
 * Betrifft eine Aufgabe dieses Gerät? Raumfilter gilt immer, „Nur meine Aufgaben“ nur, wenn gesetzt.
 * mineOrUnassigned: auch Aufgaben ohne Zuständige zählen (für Erinnerungen und Zusammenfassung).
 */
export function relevant(
  device: Device,
  roomId: string | null,
  assigneeIds: string[],
  opts: { mineOrUnassigned?: boolean; shared?: string[] } = {},
): boolean {
  const n = device.notify
  if (n.rooms.length > 0 && (!roomId || !n.rooms.includes(roomId))) return false
  // Aufgaben eines Kindes (shared) zählen für alle als „meine“
  const mine = concernsMe(assigneeIds, device.personId, opts.shared)
  if (opts.mineOrUnassigned) return mine || (!n.onlyMyTasks && assigneeIds.length === 0)
  return !n.onlyMyTasks || mine
}

/** „Heute 10:00“, „Morgen“ oder „Sa, 21.11.“ für die Nachricht */
export function slotLabel(startAt: string, allDay: boolean, today: string): string {
  const day = formatDay(startAt.slice(0, 10), today)
  return !allDay && startAt.length >= 16 ? `${day} ${startAt.slice(11, 16)}` : day
}

/** Titel aufzählen: „A, B, C und 2 weitere“ */
export function listTitles(titles: string[], max = 3): string {
  const uniq = [...new Set(titles)]
  if (uniq.length <= max) return uniq.join(', ')
  return `${uniq.slice(0, max).join(', ')} und ${uniq.length - max} weitere`
}

/** „Diese Woche“, „Dezember“ … für Zeitraum-Aufgaben (start = erster Tag des Zeitraums) */
export function periodSlotLabel(t: Task, start: string, today: string): string {
  return periodLabel(periodRange(t, start), t.period ?? 'week', today)
}

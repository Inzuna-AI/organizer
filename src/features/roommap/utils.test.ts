import { describe, expect, it } from 'vitest'
import type { Occurrence, Room, Task } from '@/types/data'
import { listInstances } from '@/features/tasks'
import { buildBranches, currentTasks, dueLabel, isActive, NO_ROOM } from './utils'

const TODAY = '2026-12-28' // Montag

const base = { updatedAt: '2026-12-01T00:00:00Z', deleted: false, createdBy: null, updatedBy: null }
function task(id: string, over: Partial<Task> = {}): Task {
  return {
    ...base,
    id,
    title: id,
    description: '',
    roomId: null,
    priority: 'medium',
    startAt: null,
    allDay: true,
    durationMin: null,
    status: 'open',
    completedAt: null,
    assigneeIds: [],
    recurrenceRule: null,
    recurrenceMode: 'fixed',
    rotation: false,
    checklist: [],
    ...over,
  }
}
const room = (id: string): Room => ({ ...base, id, name: id, color: '#123456', icon: '🍳', sortOrder: 1 })
const current = (tasks: Task[], occs: Occurrence[] = []) => currentTasks(listInstances(tasks, occs, TODAY))
const doneOn = (taskId: string, date: string): Occurrence => ({
  ...base,
  id: `${taskId}:${date}`,
  taskId,
  originalDate: date,
  movedTo: null,
  status: 'done',
  completedAt: `${date}T10:00:00Z`,
  completedBy: null,
  assigneeId: null,
})
const daily = { startAt: '2026-12-01', recurrenceRule: 'FREQ=DAILY' }

describe('currentTasks / isActive', () => {
  it('zeigt jede Serie nur einmal, mit dem frühesten offenen Termin', () => {
    const list = current([task('a', daily)])
    expect(list.map((t) => t.startAt)).toEqual(['2026-12-27'])
  })

  it('nimmt nach dem Abhaken den nächsten Termin, der noch nicht aktiv ist', () => {
    const [t] = current([task('a', daily)], [doneOn('a', '2026-12-27'), doneOn('a', TODAY)])
    expect(t.startAt).toBe('2026-12-29')
    expect(isActive(t, TODAY)).toBe(false)
  })

  it('lässt erledigte und gelöschte weg', () => {
    expect(current([task('a', { status: 'done' }), task('b', { deleted: true })])).toEqual([])
  })

  it('aktiv sind heutige, frühere, laufende Zeiträume und Daueraufgaben, nicht Späteres und Inbox', () => {
    const list = current([
      task('heute', { startAt: TODAY }),
      task('früher', { startAt: '2026-12-20' }),
      task('später', { startAt: '2026-12-29' }),
      task('inbox'),
      task('zeitraum', { startAt: '2026-12-01', period: 'month' }),
      task('kommt', { startAt: '2027-01-01', period: 'month' }),
      task('dauer', { ongoing: true }),
    ])
    expect(list).toHaveLength(7)
    expect(list.filter((t) => isActive(t, TODAY)).map((t) => t.id)).toEqual(['heute', 'früher', 'zeitraum', 'dauer'])
  })

  it('heute abgehakte Daueraufgabe bleibt unter „Alle“, ist aber nicht aktiv', () => {
    const [t] = current([task('d', { ongoing: true })], [doneOn('d', TODAY)])
    expect(t.id).toBe('d')
    expect(isActive(t, TODAY)).toBe(false)
  })
})

describe('buildBranches', () => {
  it('behält leere Räume und sammelt den Rest unter „Ohne Raum“', () => {
    const tasks = current([task('a', { roomId: 'bad' }), task('b'), task('c', { roomId: 'gelöscht' })])
    const b = buildBranches([room('küche'), room('bad')], tasks)
    expect(b.map((x) => [x.id, x.tasks.map((t) => t.id)])).toEqual([
      ['küche', []],
      ['bad', ['a']],
      [NO_ROOM, ['b', 'c']],
    ])
  })

  it('ohne solche Aufgaben kein Ast „Ohne Raum“', () => {
    expect(buildBranches([room('bad')], []).map((b) => b.id)).toEqual(['bad'])
  })
})

describe('dueLabel', () => {
  const label = (t: Task) => dueLabel(current([t])[0], TODAY, t.startAt)
  it('Fälligkeit und Intervall', () => {
    expect(label(task('a', { startAt: TODAY }))).toBe('Heute')
    expect(label(task('a'))).toBe('Ohne Termin')
    expect(label(task('a', { ongoing: true }))).toBe('Dauerhaft')
    expect(label(task('a', { startAt: TODAY, recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO' }))).toBe('Heute · Jede Woche am Mo')
    expect(
      label(
        task('a', {
          startAt: TODAY,
          period: 'week',
          recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO',
          recurrenceMode: 'after_completion',
        }),
      ),
    ).toBe('bis So, 03.01.2027 · 1 Woche nach Erledigung')
  })

  it('jährlich: Intervall nennt den Tag der Serie, nicht den verschobenen Termin', () => {
    const t = task('a', { startAt: '2026-12-28', recurrenceRule: 'FREQ=YEARLY' })
    const moved: Occurrence = { ...doneOn('a', TODAY), status: 'open', completedAt: null, movedTo: '2026-12-30' }
    expect(dueLabel(current([t], [moved])[0], TODAY, t.startAt)).toBe('Mi, 30.12. · Jedes Jahr am 28.12.')
  })
})

import { describe, expect, it } from 'vitest'
import type { Occurrence, Task } from '@/types/data'
import { todaysTripLists } from './trips'

const TODAY = '2026-12-16'
const base = { updatedAt: '2026-12-16T08:00:00.000Z', deleted: false, createdBy: null, updatedBy: null }

function trip(over: Partial<Task> = {}): Task {
  return {
    ...base,
    id: 't1',
    title: 'Einkaufen',
    description: '',
    roomId: null,
    priority: 'medium',
    startAt: null,
    allDay: false,
    durationMin: null,
    status: 'open',
    completedAt: null,
    assigneeIds: [],
    recurrenceRule: null,
    recurrenceMode: 'fixed',
    rotation: false,
    checklist: [],
    ongoing: true,
    shopping: true,
    plannedFor: { date: TODAY, personId: 'ich', occurrenceDate: TODAY, listIds: ['lidl', 'rewe'] },
    ...over,
  }
}

function occ(date: string, over: Partial<Occurrence> = {}): Occurrence {
  return {
    ...base,
    id: `t1:${date}`,
    taskId: 't1',
    originalDate: date,
    movedTo: null,
    status: 'done',
    completedAt: null,
    completedBy: null,
    assigneeId: null,
    ...over,
  }
}

describe('todaysTripLists', () => {
  it('liefert die gewählten Listen nur am Tag des Einkaufs', () => {
    expect(todaysTripLists([trip()], [], TODAY)).toEqual(['lidl', 'rewe'])
    expect(todaysTripLists([trip()], [], '2026-12-17')).toEqual([])
  })

  it('mehrere Einkäufe ohne doppelte Listen', () => {
    const other = trip({
      id: 't2',
      plannedFor: { date: TODAY, personId: 'lena', occurrenceDate: TODAY, listIds: ['rewe', 'dm'] },
    })
    expect(todaysTripLists([trip(), other], [], TODAY)).toEqual(['lidl', 'rewe', 'dm'])
  })

  it('abgehakter Einkauf zählt nicht mehr, wieder geöffneter schon', () => {
    expect(todaysTripLists([trip()], [occ(TODAY)], TODAY)).toEqual([])
    expect(todaysTripLists([trip()], [occ(TODAY, { status: 'open' })], TODAY)).toEqual(['lidl', 'rewe'])
    expect(todaysTripLists([trip()], [occ('2026-12-15')], TODAY)).toEqual(['lidl', 'rewe'])
  })

  it('Zeitraum-Aufgabe: einmalig über status, Serie über den Zeitraum', () => {
    const once = { ongoing: undefined, startAt: '2026-12-14', allDay: true, period: 'week' as const }
    const planned = { date: TODAY, personId: 'ich', listIds: ['lidl'] }
    const single = trip({ ...once, plannedFor: { ...planned, occurrenceDate: null } })
    expect(todaysTripLists([single], [], TODAY)).toEqual(['lidl'])
    expect(todaysTripLists([{ ...single, status: 'done' }], [], TODAY)).toEqual([])
    const series = trip({
      ...once,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO',
      plannedFor: { ...planned, occurrenceDate: '2026-12-14' },
    })
    expect(todaysTripLists([series], [], TODAY)).toEqual(['lidl'])
    expect(todaysTripLists([series], [occ('2026-12-14')], TODAY)).toEqual([])
  })

  it('nur Einkaufs-Aufgaben, keine gelöschten', () => {
    expect(todaysTripLists([trip({ shopping: undefined })], [], TODAY)).toEqual([])
    expect(todaysTripLists([trip({ deleted: true })], [], TODAY)).toEqual([])
  })
})

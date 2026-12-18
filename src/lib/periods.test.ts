import { describe, expect, it } from 'vitest'
import type { Occurrence, Task } from '@/types/data'
import {
  activePeriod,
  convertPeriodSeries,
  currentPeriod,
  daysLeft,
  normalizePeriodReminders,
  parsePeriodReminder,
  periodReminderDate,
  describePeriodRepeat,
  openPeriod,
  periodInstances,
  periodLabel,
  periodRange,
  periodRule,
  periodStartOf,
  untilLabel,
} from './periods'
import { buildRule, defaultSpec, freeStart, instanceAt, nextAfterCompletion, occurrenceMap } from './recurrence'

// 2026-11-19 ist ein Donnerstag
const TODAY = '2026-11-19'

const base = { updatedAt: '2026-11-01T00:00:00Z', deleted: false, createdBy: null, updatedBy: null }

function task(o: Partial<Task>): Task {
  return {
    ...base,
    id: 't',
    title: 'Fenster putzen',
    description: '',
    roomId: null,
    priority: 'medium',
    startAt: '2026-11-16',
    allDay: true,
    durationMin: null,
    status: 'open',
    completedAt: null,
    assigneeIds: [],
    recurrenceRule: null,
    recurrenceMode: 'fixed',
    rotation: false,
    checklist: [],
    period: 'week',
    ...o,
  }
}

function occ(date: string, status: Occurrence['status']): Occurrence {
  return {
    ...base,
    id: `t:${date}`,
    taskId: 't',
    originalDate: date,
    movedTo: null,
    status,
    completedAt: status === 'done' ? '2026-11-18T10:00:00Z' : null,
    completedBy: null,
    assigneeId: null,
  }
}

describe('Zeiträume', () => {
  it('Beginn und Ende', () => {
    expect(periodStartOf(TODAY, 'week')).toBe('2026-11-16')
    expect(periodStartOf('2026-11-22', 'week')).toBe('2026-11-16')
    expect(periodStartOf(TODAY, 'month')).toBe('2026-11-01')
    expect(periodRange(task({}), '2026-11-16')).toEqual({ from: '2026-11-16', to: '2026-11-22' })
    expect(periodRange(task({ recurrenceRule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO' }), '2026-11-16').to).toBe('2026-11-29')
    expect(periodRange(task({ period: 'month' }), '2026-12-01')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(periodRange(task({ period: 'month', recurrenceRule: 'FREQ=MONTHLY;INTERVAL=3' }), '2026-11-01').to).toBe(
      '2027-01-31',
    )
  })

  it('Quartal, Halbjahr, Jahr am Kalender ausgerichtet', () => {
    expect(periodStartOf(TODAY, 'quarter')).toBe('2026-10-01')
    expect(periodStartOf('2026-03-31', 'quarter')).toBe('2026-01-01')
    expect(periodStartOf(TODAY, 'half')).toBe('2026-07-01')
    expect(periodStartOf('2026-06-30', 'half')).toBe('2026-01-01')
    expect(periodStartOf(TODAY, 'year')).toBe('2026-01-01')
    expect(periodRange(task({ period: 'quarter' }), '2026-10-01')).toEqual({ from: '2026-10-01', to: '2026-12-31' })
    expect(periodRange(task({ period: 'half' }), '2027-01-01').to).toBe('2027-06-30')
    expect(periodRange(task({ period: 'year' }), '2027-01-01').to).toBe('2027-12-31')
    // Jedes 2. Quartal: 6 Monate Zeit
    const q2 = task({ period: 'quarter', startAt: '2026-10-01', recurrenceRule: periodRule('quarter', 2) })
    expect(periodRange(q2, '2026-10-01').to).toBe('2027-03-31')
    expect(periodLabel({ from: '2026-10-01', to: '2026-12-31' }, 'quarter', TODAY)).toBe('4. Quartal')
    expect(periodLabel({ from: '2027-01-01', to: '2027-03-31' }, 'quarter', TODAY)).toBe('1. Quartal 2027')
    expect(periodLabel({ from: '2027-07-01', to: '2027-12-31' }, 'half', TODAY)).toBe('2. Halbjahr 2027')
    expect(periodLabel({ from: '2027-01-01', to: '2027-12-31' }, 'year', TODAY)).toBe('2027')
  })

  it('Serie jedes Quartal: laufendes Quartal, danach das nächste', () => {
    const t = task({ period: 'quarter', startAt: '2026-04-01', recurrenceRule: periodRule('quarter', 1) })
    expect(currentPeriod(t, [], TODAY)?.date).toBe('2026-10-01')
    expect(openPeriod(t, [occ('2026-10-01', 'done')], TODAY)?.date).toBe('2027-01-01')
    const y = task({ period: 'year', startAt: '2025-01-01', recurrenceRule: periodRule('year', 1) })
    expect(currentPeriod(y, [], TODAY)?.date).toBe('2026-01-01')
  })

  it('Regel wie buildRule', () => {
    expect(periodRule('week', 1)).toBe(buildRule(defaultSpec('weekly', '2026-11-16'), '2026-11-16'))
    expect(periodRule('week', 2)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO')
    expect(periodRule('month', 1)).toBe('FREQ=MONTHLY')
    expect(periodRule('year', 1)).toBe('FREQ=MONTHLY;INTERVAL=12')
    expect(periodRule('quarter', 2)).toBe('FREQ=MONTHLY;INTERVAL=6')
    expect(describePeriodRepeat('year', 1)).toBe('Jedes Jahr')
    expect(describePeriodRepeat('quarter', 1)).toBe('Jedes Quartal')
    expect(describePeriodRepeat('half', 2)).toBe('Alle 2 Halbjahre')
    expect(describePeriodRepeat('week', null)).toBe('Einmalig')
  })

  it('Namen', () => {
    expect(periodLabel({ from: '2026-11-16', to: '2026-11-22' }, 'week', TODAY)).toBe('Diese Woche')
    expect(periodLabel({ from: '2026-11-23', to: '2026-11-29' }, 'week', TODAY)).toBe('Nächste Woche')
    expect(periodLabel({ from: '2026-11-30', to: '2026-12-06' }, 'week', TODAY)).toBe('30.11.–06.12.')
    expect(periodLabel({ from: '2026-11-16', to: '2026-11-29' }, 'week', TODAY)).toBe('16.11.–29.11.')
    expect(periodLabel({ from: '2026-12-01', to: '2026-12-31' }, 'month', TODAY)).toBe('Dezember')
    expect(periodLabel({ from: '2026-12-01', to: '2027-01-31' }, 'month', TODAY)).toBe('Dezember–Januar 2027')
    expect(untilLabel('2026-11-22', TODAY)).toBe('bis So, 22.11.')
    expect(untilLabel(TODAY, TODAY)).toBe('bis heute')
  })

  it('Serie: laufender Zeitraum, nach Erledigen der nächste, Verpasstes verfällt', () => {
    const t = task({ startAt: '2026-11-02', recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO' })
    // Woche vom 09.11. wurde nicht erledigt: verfällt still
    expect(periodInstances(t, [], TODAY).map((i) => i.date)).toEqual(['2026-11-16'])
    expect(currentPeriod(t, [], TODAY)?.status).toBe('open')

    const done = [occ('2026-11-16', 'done')]
    const list = periodInstances(t, done, TODAY)
    expect(list.map((i) => [i.date, i.status])).toEqual([
      ['2026-11-16', 'done'],
      ['2026-11-23', 'open'],
    ])
    expect(openPeriod(t, done, TODAY)?.date).toBe('2026-11-23')

    // Ausgelassen: nächster Zeitraum erscheint
    expect(periodInstances(t, [occ('2026-11-16', 'skipped')], TODAY).map((i) => i.date)).toEqual(['2026-11-23'])
  })

  it('Serie alle 2 Wochen und monatlich', () => {
    const two = task({ startAt: '2026-11-09', recurrenceRule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO' })
    // 09.11.–22.11. läuft noch
    expect(currentPeriod(two, [], TODAY)?.date).toBe('2026-11-09')
    const monthly = task({ period: 'month', startAt: '2026-10-01', recurrenceRule: 'FREQ=MONTHLY' })
    expect(currentPeriod(monthly, [], TODAY)?.date).toBe('2026-11-01')
    expect(currentPeriod(monthly, [], '2026-12-31')?.date).toBe('2026-12-01')
  })

  it('Serie beginnt später', () => {
    const t = task({ period: 'month', startAt: '2027-01-01', recurrenceRule: 'FREQ=MONTHLY' })
    expect(currentPeriod(t, [], TODAY)).toBeNull()
    expect(periodInstances(t, [], TODAY).map((i) => i.date)).toEqual(['2027-01-01'])
  })

  it('Rotation pro Zeitraum', () => {
    const t = task({
      startAt: '2026-11-02',
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO',
      rotation: true,
      assigneeIds: ['a', 'b'],
    })
    // 02.11. = a, 09.11. = b, 16.11. = a
    expect(currentPeriod(t, [], TODAY)?.assigneeIds).toEqual(['a'])
    expect(openPeriod(t, [occ('2026-11-16', 'done')], TODAY)?.assigneeIds).toEqual(['b'])
  })
})

describe('Erinnerungen bei Zeiträumen', () => {
  const r = (from: string, to: string) => ({ from, to })
  it('Tag der Erinnerung je Zeitraum', () => {
    expect(periodReminderDate(r('2026-11-16', '2026-11-22'), 'week', 'start')).toBe('2026-11-16')
    expect(periodReminderDate(r('2026-11-16', '2026-11-22'), 'week', 'end')).toBe('2026-11-20')
    expect(periodReminderDate(r('2026-11-16', '2026-11-29'), 'week', 'end')).toBe('2026-11-27')
    expect(periodReminderDate(r('2026-11-01', '2026-11-30'), 'month', 'end')).toBe('2026-11-24')
    expect(periodReminderDate(r('2026-10-01', '2026-12-31'), 'quarter', 'end')).toBe('2026-12-18')
    expect(periodReminderDate(r('2027-01-01', '2027-06-30'), 'half', 'end')).toBe('2027-06-01')
    expect(periodReminderDate(r('2027-01-01', '2027-12-31'), 'year', 'start')).toBe('2027-01-02')
    expect(periodReminderDate(r('2027-01-01', '2027-12-31'), 'year', 'end')).toBe('2027-12-01')
  })

  it('Codes lesen und bereinigen', () => {
    expect(parsePeriodReminder('end@09:00')).toEqual({ which: 'end', time: '09:00' })
    expect(parsePeriodReminder('0@09:00')).toBeNull()
    expect(normalizePeriodReminders(['end@09:00', '0@09:00', 'start@09:00'])).toEqual(['start@09:00', 'end@09:00'])
    expect(normalizePeriodReminders([])).toBeUndefined()
    expect(daysLeft('2026-11-24', '2026-11-30')).toBe(7)
  })
})

describe('Ab Erledigung', () => {
  const bad = (o: Partial<Task> = {}) =>
    task({ period: 'month', startAt: '2027-02-15', recurrenceRule: 'FREQ=MONTHLY', recurrenceMode: 'after_completion', ...o })

  it('erledigt am 15.01.: wieder offen vom 15.02. bis 14.03.', () => {
    expect(nextAfterCompletion(bad(), '2027-01-15')).toBe('2027-02-15')
    expect(periodRange(bad(), '2027-02-15')).toEqual({ from: '2027-02-15', to: '2027-03-14' })
    expect(periodRange(bad(), '2027-01-31').to).toBe('2027-02-27')
    expect(periodLabel({ from: '2027-02-15', to: '2027-03-14' }, 'month', '2027-02-20')).toBe('15.02.–14.03.')
    // Drei Monate ab Februar sind kein Kalenderquartal
    expect(periodLabel({ from: '2027-02-01', to: '2027-04-30' }, 'quarter', '2027-02-20')).toBe('Februar–April')
    expect(describePeriodRepeat('month', 1, 'after_completion')).toBe('1 Monat nach Erledigung')
    expect(describePeriodRepeat('week', 2, 'after_completion')).toBe('2 Wochen nach Erledigung')
  })

  it('kommend, laufend, überfällig: immer genau ein offener Zeitraum', () => {
    for (const day of ['2027-01-20', '2027-02-15', '2027-03-14', '2027-06-01']) {
      expect(periodInstances(bad(), [], day).map((i) => [i.date, i.status])).toEqual([['2027-02-15', 'open']])
      expect(openPeriod(bad(), [], day)?.date).toBe('2027-02-15')
    }
    expect(currentPeriod(bad(), [], '2027-02-14')).toBeNull()
    expect(activePeriod(bad(), [], '2027-03-14')?.to).toBe('2027-03-14')
    expect(activePeriod(bad(), [], '2027-03-15')).toBeNull()
  })

  it('vorzeitig erledigt: kein doppelter Tag, Rotation wechselt trotzdem', () => {
    const occs = [occ('2027-02-15', 'done')]
    expect(freeStart('2027-02-15', occurrenceMap(occs, 't'))).toBe('2027-02-16')
    const t = bad({ startAt: '2027-02-01', rotation: true, assigneeIds: ['a', 'b'] })
    expect(instanceAt(t, occs, '2027-02-01')?.assigneeIds).toEqual(['b'])
  })

  it('Erinnerung vor Ablauf bei Halbjahr/Jahr: einen Monat vorher', () => {
    expect(periodReminderDate({ from: '2027-02-15', to: '2028-02-14' }, 'year', 'end')).toBe('2028-01-15')
  })
})

describe('Umstellung alter Serien auf „ab Erledigung“', () => {
  const monthly = (o: Partial<Task> = {}) =>
    task({ period: 'month', startAt: '2026-09-01', recurrenceRule: 'FREQ=MONTHLY', ...o })
  const run = (t: Task, occurrences: Occurrence[] = []) => convertPeriodSeries({ tasks: [t], occurrences }, TODAY)

  it('nie erledigt = laufender Zeitraum, sonst letzte Erledigung + Abstand', () => {
    expect(run(monthly()).tasks[0]).toMatchObject({ startAt: '2026-11-01', recurrenceMode: 'after_completion' })
    // completedAt = 18.11.
    expect(run(monthly(), [occ('2026-11-01', 'done')]).tasks[0].startAt).toBe('2026-12-18')
    expect(run(monthly(), [occ('2026-11-01', 'skipped')]).tasks[0].startAt).toBe('2026-12-01')
    expect(run(monthly({ startAt: '2027-03-01' })).tasks[0].startAt).toBe('2027-03-01')
  })

  it('lässt alles andere in Ruhe und läuft nur einmal', () => {
    for (const t of [
      monthly({ recurrenceMode: 'calendar' }),
      monthly({ recurrenceMode: 'after_completion' }),
      monthly({ deleted: true }),
      monthly({ recurrenceRule: null }),
      monthly({ period: null }),
    ]) {
      const d = { tasks: [t], occurrences: [] }
      expect(convertPeriodSeries(d, TODAY)).toBe(d)
    }
    const once = run(monthly(), [occ('2026-11-01', 'done')])
    expect(convertPeriodSeries(once, '2027-05-01')).toBe(once)
    expect(once.tasks[0].updatedAt).toBe(base.updatedAt)
  })

  it('reihum: es bleibt dran, wer dran war, auch im Verlauf', () => {
    // Sep a, Okt b, Nov c, Dez a
    const t = monthly({ rotation: true, assigneeIds: ['a', 'b', 'c'] })
    for (const occs of [[], [occ('2026-11-01', 'done')], [occ('2026-09-01', 'done'), occ('2026-11-01', 'done')]]) {
      const out = run(t, occs)
      expect(openPeriod(out.tasks[0], out.occurrences, TODAY)?.assigneeIds).toEqual(
        openPeriod(t, occs, TODAY)?.assigneeIds,
      )
      for (const o of out.occurrences) {
        expect(instanceAt(out.tasks[0], out.occurrences, o.originalDate)?.assigneeIds).toEqual(
          instanceAt(t, occs, o.originalDate)?.assigneeIds,
        )
      }
    }
  })
})

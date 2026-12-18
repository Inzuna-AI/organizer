import { describe, expect, it } from 'vitest'
import type { Task } from '@/types/data'
import {
  applySort,
  buildStartAt,
  checklistProgress,
  createTask,
  filterTasks,
  formatDuration,
  groupByDay,
  groupByPeriod,
  isOverdue,
  periodChoices,
  revertDone,
  skippedStart,
  sortTasks,
  taskDate,
  taskTime,
  todayBuckets,
  listInstances,
  canPlanToday,
  plannedToday,
  upsertOccurrence,
  type TaskInput,
} from './utils'
import { occurrenceId } from '@/lib/recurrence'

const TODAY = '2026-11-19'
const sameDay = (iso: string) => iso.slice(0, 10)

let n = 0
function task(over: Partial<Task> = {}): Task {
  const input: TaskInput = {
    title: `Aufgabe ${++n}`,
    description: '',
    roomId: null,
    priority: 'medium',
    startAt: null,
    allDay: false,
    durationMin: null,
    assigneeIds: [],
    checklist: [],
    recurrenceRule: null,
    recurrenceMode: 'fixed',
    rotation: false,
  }
  return { ...createTask(input, 'p1'), ...over }
}

describe('Datum und Uhrzeit', () => {
  it('baut startAt aus Formularwerten', () => {
    expect(buildStartAt('', '10:00')).toEqual({ startAt: null, allDay: false })
    expect(buildStartAt('2026-11-20', '')).toEqual({ startAt: '2026-11-20', allDay: true })
    expect(buildStartAt('2026-11-20', '10:00')).toEqual({ startAt: '2026-11-20T10:00', allDay: false })
  })

  it('liest Datum und Uhrzeit', () => {
    expect(taskDate(task({ startAt: '2026-11-20T10:00' }))).toBe('2026-11-20')
    expect(taskTime(task({ startAt: '2026-11-20T10:00' }))).toBe('10:00')
    expect(taskTime(task({ startAt: '2026-11-20', allDay: true }))).toBeNull()
    expect(taskDate(task())).toBeNull()
  })

  it('erkennt Überfälliges nur bei offenen Aufgaben', () => {
    expect(isOverdue(task({ startAt: '2026-11-18' }), TODAY)).toBe(true)
    expect(isOverdue(task({ startAt: '2026-11-19T08:00' }), TODAY)).toBe(false)
    expect(isOverdue(task({ startAt: '2026-11-18', status: 'done' }), TODAY)).toBe(false)
    expect(isOverdue(task(), TODAY)).toBe(false)
  })

  it('formatiert Dauer', () => {
    expect(formatDuration(30)).toBe('30 Min.')
    expect(formatDuration(60)).toBe('1 Std.')
    expect(formatDuration(90)).toBe('1 Std. 30 Min.')
  })
})

describe('createTask', () => {
  it('setzt Standardwerte', () => {
    const t = task()
    expect(t.status).toBe('open')
    expect(t.recurrenceRule).toBeNull()
    expect(t.createdBy).toBe('p1')
  })
})

describe('Filter', () => {
  const tasks = [
    task({ id: 'inbox', startAt: null }),
    task({ id: 'plan-lena', startAt: '2026-11-20', assigneeIds: ['lena'], roomId: 'bad' }),
    task({ id: 'plan-ich', startAt: '2026-11-21', assigneeIds: ['ich'], roomId: 'kueche' }),
    task({ id: 'done', startAt: '2026-11-18', status: 'done', completedAt: '2026-11-18T12:00:00Z' }),
    task({ id: 'deleted', startAt: '2026-11-20', deleted: true }),
  ]
  const base = { roomId: null, personId: null, mineOnly: false, meId: 'ich' }

  it('trennt Geplant, Inbox und Erledigt', () => {
    expect(filterTasks(tasks, { ...base, view: 'planned' }).map((t) => t.id)).toEqual(['plan-lena', 'plan-ich'])
    expect(filterTasks(tasks, { ...base, view: 'inbox' }).map((t) => t.id)).toEqual(['inbox'])
    expect(filterTasks(tasks, { ...base, view: 'done' }).map((t) => t.id)).toEqual(['done'])
  })

  it('filtert nach Raum, Person und „Meine Aufgaben“', () => {
    expect(filterTasks(tasks, { ...base, view: 'planned', roomId: 'bad' }).map((t) => t.id)).toEqual(['plan-lena'])
    expect(filterTasks(tasks, { ...base, view: 'planned', personId: 'lena' }).map((t) => t.id)).toEqual(['plan-lena'])
    expect(filterTasks(tasks, { ...base, view: 'planned', mineOnly: true }).map((t) => t.id)).toEqual(['plan-ich'])
  })
})

describe('Sortierung und Gruppierung', () => {
  it('sortiert nach Datum, ganztägig zuerst, dann Uhrzeit und Priorität', () => {
    const sorted = sortTasks([
      task({ id: 'b-10', startAt: '2026-11-20T10:00' }),
      task({ id: 'a-allday', startAt: '2026-11-20', allDay: true }),
      task({ id: 'b-08', startAt: '2026-11-20T08:00' }),
      task({ id: 'early', startAt: '2026-11-19', allDay: true, priority: 'low' }),
      task({ id: 'early-high', startAt: '2026-11-19', allDay: true, priority: 'high' }),
    ])
    expect(sorted.map((t) => t.id)).toEqual(['early-high', 'early', 'a-allday', 'b-08', 'b-10'])
  })

  it('gruppiert nach Tag mit Überfällig zuerst', () => {
    const groups = groupByDay(
      sortTasks([
        task({ startAt: '2026-11-17' }),
        task({ startAt: '2026-11-19' }),
        task({ startAt: '2026-11-20' }),
        task({ startAt: '2026-11-20T09:00' }),
      ]),
      TODAY,
    )
    expect(groups.map((g) => [g.label, g.tasks.length])).toEqual([
      ['Überfällig', 1],
      ['Heute', 1],
      ['Morgen', 2],
    ])
  })
})

describe('todayBuckets', () => {
  it('liefert überfällige, heutige und heute erledigte Aufgaben', () => {
    const tasks = [
      task({ id: 'over', startAt: '2026-11-10' }),
      task({ id: 'today', startAt: '2026-11-19T09:00', assigneeIds: ['ich'] }),
      task({ id: 'tomorrow', startAt: '2026-11-20' }),
      task({ id: 'inbox' }),
      task({ id: 'done-old-today', startAt: '2026-11-10', status: 'done', completedAt: '2026-11-19T08:00:00Z' }),
      task({ id: 'done-yesterday', startAt: '2026-11-18', status: 'done', completedAt: '2026-11-18T08:00:00Z' }),
    ]
    const b = todayBuckets(tasks, TODAY, { mineOnly: false, meId: 'ich' }, sameDay)
    expect(b.overdue.map((t) => t.id)).toEqual(['over'])
    expect(b.today.map((t) => t.id)).toEqual(['today'])
    expect(b.doneToday.map((t) => t.id)).toEqual(['done-old-today'])
    expect(b.inboxCount).toBe(1)
    expect(b.tomorrowCount).toBe(1)

    const mine = todayBuckets(tasks, TODAY, { mineOnly: true, meId: 'ich' }, sameDay)
    expect(mine.overdue).toEqual([])
    expect(mine.today.map((t) => t.id)).toEqual(['today'])
  })

  it('Aufgaben eines Kindes zählen bei „Meine“ für alle', () => {
    const tasks = [
      task({ id: 'kind', startAt: '2026-11-19', assigneeIds: ['erina'] }),
      task({ id: 'lena', startAt: '2026-11-19', assigneeIds: ['lena'] }),
    ]
    const ohne = todayBuckets(tasks, TODAY, { mineOnly: true, meId: 'ich' }, sameDay)
    expect(ohne.today).toEqual([])
    const mit = todayBuckets(tasks, TODAY, { mineOnly: true, meId: 'ich', shared: ['erina'] }, sameDay)
    expect(mit.today.map((t) => t.id)).toEqual(['kind'])
  })
})

describe('applySort', () => {
  const ctx = {
    roomOrder: new Map([
      ['kueche', 0],
      ['bad', 1],
    ]),
    personOrder: new Map([
      ['ich', 0],
      ['lena', 1],
    ]),
  }
  const list = [
    task({ id: 'a', roomId: 'bad', assigneeIds: ['lena'], durationMin: 30 }),
    task({ id: 'b', roomId: null, assigneeIds: [], durationMin: null }),
    task({ id: 'c', roomId: 'kueche', assigneeIds: ['lena', 'ich'], durationMin: 10 }),
    task({ id: 'd', roomId: 'bad', assigneeIds: ['ich'], durationMin: 60 }),
  ]
  const ids = (s: Parameters<typeof applySort>[1]) => applySort(list, s, ctx).map((t) => t.id)

  it('Standard lässt die Reihenfolge', () => expect(ids('standard')).toEqual(['a', 'b', 'c', 'd']))
  it('nach Raum, stabil, ohne Raum hinten', () => expect(ids('room')).toEqual(['c', 'a', 'd', 'b']))
  it('nach Person (erste in der Reihenfolge), ohne hinten', () => expect(ids('person')).toEqual(['c', 'd', 'a', 'b']))
  it('nach Dauer, ohne Dauer hinten', () => {
    expect(ids('short')).toEqual(['c', 'a', 'd', 'b'])
    expect(ids('long')).toEqual(['d', 'a', 'c', 'b'])
  })
})

describe('checklistProgress', () => {
  it('zählt erledigte Punkte', () => {
    expect(
      checklistProgress([
        { id: '1', title: 'a', done: true },
        { id: '2', title: 'b', done: false },
      ]),
    ).toEqual({ done: 1, total: 2 })
  })
})

describe('Serien in Listen', () => {
  it('zeigt überfälligen, heutigen, morgigen und erledigte Termine einer täglichen Serie', () => {
    const t = task({ startAt: '2026-11-10', allDay: true, recurrenceRule: 'FREQ=DAILY' })
    const done = {
      id: occurrenceId(t.id, '2026-11-12'),
      updatedAt: 'x',
      deleted: false,
      createdBy: null,
      updatedBy: null,
      taskId: t.id,
      originalDate: '2026-11-12',
      movedTo: null,
      status: 'done' as const,
      completedAt: '2026-11-12T10:00:00.000Z',
      completedBy: 'p1',
      assigneeId: null,
    }
    const list = listInstances([t], [done], TODAY)
    expect(list.map((i) => [i.occurrenceDate, i.status]).sort()).toEqual([
      ['2026-11-12', 'done'],
      ['2026-11-18', 'open'],
      ['2026-11-19', 'open'],
      ['2026-11-20', 'open'],
    ])
    const b = todayBuckets(list, TODAY, { mineOnly: false, meId: null }, sameDay)
    expect(b.overdue.map((i) => i.occurrenceDate)).toEqual(['2026-11-18'])
    expect(b.today.map((i) => i.occurrenceDate)).toEqual(['2026-11-19'])
    expect(b.tomorrowCount).toBe(1)
  })

  it('wöchentliche Serie zeigt nur den nächsten Termin', () => {
    const t = task({ startAt: '2026-11-21T10:00', recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA' })
    expect(listInstances([t], [], TODAY).map((i) => i.startAt)).toEqual(['2026-11-21T10:00'])
  })

  it('createTask ohne Datum ist nie eine Serie', () => {
    expect(task({}).recurrenceRule).toBeNull()
  })

  it('upsertOccurrence legt an und ändert denselben Datensatz', () => {
    let occs = upsertOccurrence([], 't', '2026-11-21', 'p1', { status: 'done' })
    occs = upsertOccurrence(occs, 't', '2026-11-21', 'p2', { status: 'open' })
    expect(occs).toHaveLength(1)
    expect(occs[0]).toMatchObject({ id: 't:2026-11-21', status: 'open', updatedBy: 'p2' })
  })
})

describe('Daueraufgaben', () => {
  const keller = task({ id: 'd1', title: 'Keller', ongoing: true })
  const week = task({ title: 'Fenster', startAt: '2026-11-16', allDay: true, period: 'week' })
  const past = task({ title: 'Altpapier', startAt: '2026-11-09', allDay: true, period: 'week' })
  const inbox = task({ title: 'Idee' })
  const f = { roomId: null, personId: null, mineOnly: false, meId: 'ich' }
  const doneOn = (date: string) =>
    upsertOccurrence([], 'd1', date, 'ich', { status: 'done', completedAt: `${date}T10:00:00Z`, completedBy: 'ich' })
  const titles = (l: Array<{ title: string }>) => l.map((t) => t.title)

  it('stehen ganz oben im Zeitraum, nicht in Inbox, Geplant oder Heute', () => {
    const all = listInstances([week, past, inbox, keller], [], TODAY)
    const groups = groupByPeriod(filterTasks(all, { ...f, view: 'period' }), TODAY)
    expect(groups.map((g) => g.label)).toEqual(['Dauerhaft', 'Überfällig', 'Jetzt aktiv'])
    expect(titles(filterTasks(all, { ...f, view: 'inbox' }))).toEqual(['Idee'])
    expect(titles(filterTasks(all, { ...f, view: 'planned' }))).toEqual([])
    const b = todayBuckets(all, TODAY, f, sameDay)
    expect([titles(b.today), titles(b.period), titles(b.overdue), b.inboxCount]).toEqual([[], ['Fenster'], ['Altpapier'], 1])
  })

  it('für heute vorgenommen: nur heute unter „Aufgaben heute“', () => {
    const t = { ...keller, plannedFor: { date: TODAY, personId: 'ich', occurrenceDate: TODAY } }
    const now = listInstances([t], [], TODAY)
    expect(canPlanToday(now[0], TODAY)).toBe(true)
    expect(titles(todayBuckets(now, TODAY, f, sameDay).today)).toEqual(['Keller'])
    expect(titles(todayBuckets(now, TODAY, { ...f, mineOnly: true, meId: 'lena' }, sameDay).today)).toEqual([])
    const next = listInstances([t], [], '2026-11-20')
    expect(titles(todayBuckets(next, '2026-11-20', f, sameDay).today)).toEqual([])
  })

  it('abgehakt: heute erledigt und weiter in der Liste, morgen wieder offen mit Verlauf', () => {
    const occs = doneOn(TODAY)
    const now = listInstances([keller], occs, TODAY)
    expect(now.map((t) => t.status)).toEqual(['done'])
    expect(canPlanToday(now[0], TODAY)).toBe(false)
    expect(titles(filterTasks(now, { ...f, view: 'period' }))).toEqual(['Keller'])
    expect(titles(todayBuckets(now, TODAY, f, sameDay).doneToday)).toEqual(['Keller'])

    const next = listInstances([keller], occs, '2026-11-20')
    expect(filterTasks(next, { ...f, view: 'period' }).map((t) => t.status)).toEqual(['open'])
    expect(filterTasks(next, { ...f, view: 'done' }).map((t) => t.occurrenceDate)).toEqual([TODAY])
    expect(canPlanToday(next.find((t) => t.current)!, '2026-11-20')).toBe(true)
  })

  it('bleibt offen, auch wenn eine ältere App-Version sie ganz abgehakt hat', () => {
    const old = { ...keller, status: 'done' as const, completedAt: '2026-11-18T10:00:00Z' }
    expect(listInstances([old], [], TODAY).map((t) => [t.status, t.completedAt])).toEqual([['open', null]])
  })

  it('Feld nur bei Daueraufgaben, nie zusammen mit einem Datum', () => {
    const { ongoing: _o, ...input } = keller // eslint-disable-line @typescript-eslint/no-unused-vars
    expect('ongoing' in JSON.parse(JSON.stringify(createTask(input, 'p1')))).toBe(false)
    expect(createTask({ ...keller, startAt: TODAY }, 'p1').ongoing).toBeUndefined()
    expect(createTask(keller, 'p1').ongoing).toBe(true)
  })
})

describe('Aufgaben mit Zeitraum', () => {
  // 19.11.2026 = Donnerstag, Woche 16.–22.11.
  const week = task({ title: 'Fenster', startAt: '2026-11-16', allDay: true, period: 'week' })
  const month = task({ title: 'Keller', startAt: '2026-11-01', allDay: true, period: 'month' })
  const nextMonth = task({ title: 'Garage', startAt: '2026-12-01', allDay: true, period: 'month' })
  const past = task({ title: 'Altpapier', startAt: '2026-11-09', allDay: true, period: 'week' })
  const series = task({
    title: 'Bad',
    startAt: '2026-11-02',
    allDay: true,
    period: 'week',
    recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO',
  })
  const fixed = task({ title: 'Müll', startAt: '2026-11-19' })
  const all = listInstances([week, month, nextMonth, past, series, fixed], [], TODAY)

  it('eigene Ansicht, nicht unter Geplant', () => {
    const f = { roomId: null, personId: null, mineOnly: false, meId: null }
    expect(filterTasks(all, { ...f, view: 'planned' }).map((t) => t.title)).toEqual(['Müll'])
    expect(filterTasks(all, { ...f, view: 'period' }).map((t) => t.title).sort()).toEqual(
      ['Altpapier', 'Bad', 'Fenster', 'Garage', 'Keller'],
    )
  })

  it('überfällig erst nach Ende des Zeitraums, Serien verfallen still', () => {
    expect(isOverdue(week, TODAY)).toBe(false)
    expect(isOverdue(week, '2026-11-23')).toBe(true)
    expect(isOverdue(past, TODAY)).toBe(true)
    // Serie: nur der laufende Zeitraum, nichts überfällig
    expect(all.filter((t) => t.title === 'Bad').map((t) => t.occurrenceDate)).toEqual(['2026-11-16'])
  })

  it('Gruppen: überfällig, laufend, kommend', () => {
    const groups = groupByPeriod(all.filter((t) => t.period), TODAY)
    expect(groups.map((g) => [g.label, g.tasks.map((t) => t.title)])).toEqual([
      ['Überfällig', ['Altpapier']],
      ['Jetzt aktiv', ['Bad', 'Fenster', 'Keller']],
      ['Kommt später', ['Garage']],
    ])
  })

  it('ab Erledigung: kommend nur unter Aufgaben, aktiv auch in Heute, danach überfällig', () => {
    const t = task({
      id: 'ab',
      title: 'Bad',
      startAt: '2027-02-15',
      allDay: true,
      period: 'month',
      recurrenceRule: 'FREQ=MONTHLY',
      recurrenceMode: 'after_completion',
    })
    const at = (day: string) => {
      const list = listInstances([t], [], day)
      const b = todayBuckets(list, day, { mineOnly: false, meId: null }, sameDay)
      return [groupByPeriod(list, day)[0].label, b.period.length, b.overdue.length]
    }
    expect(at('2027-02-14')).toEqual(['Kommt später', 0, 0])
    expect(at('2027-02-15')).toEqual(['Jetzt aktiv', 1, 0])
    expect(at('2027-03-14')).toEqual(['Jetzt aktiv', 1, 0])
    expect(at('2027-03-15')).toEqual(['Überfällig', 0, 1])
    // Auslassen: ab heute bzw. ab dem Beginn einen Monat weiter
    expect(skippedStart(t, [], '2027-01-20')).toBe('2027-03-15')
    expect(skippedStart(t, [], '2027-02-20')).toBe('2027-03-20')
  })

  it('Heute: eigener Abschnitt, nicht bei „heute“ oder „morgen“', () => {
    const b = todayBuckets(all, TODAY, { mineOnly: false, meId: null }, sameDay)
    expect(b.today.map((t) => t.title)).toEqual(['Müll'])
    expect(b.period.map((t) => t.title)).toEqual(['Bad', 'Fenster', 'Keller'])
    expect(b.overdue.map((t) => t.title)).toEqual(['Altpapier'])
    // Am Montag der Woche erscheint die Aufgabe nicht unter „Aufgaben heute“
    const monday = todayBuckets(all, '2026-11-16', { mineOnly: false, meId: null }, sameDay)
    expect(monday.today.map((t) => t.title)).toEqual([])
  })

  it('für heute vorgenommen: unter „Aufgaben heute“, morgen wieder normal im Zeitraum', () => {
    const plan = (personId: string, occurrenceDate: string | null = null, date = TODAY) => ({ date, personId, occurrenceDate })
    const list = listInstances(
      [
        { ...week, plannedFor: plan('ich') },
        { ...month, plannedFor: plan('lena') },
        { ...series, plannedFor: plan('ich', '2026-11-16') },
        { ...past, plannedFor: plan('ich') },
        nextMonth,
        fixed,
      ],
      [],
      TODAY,
    )
    const f = { mineOnly: false, meId: 'ich' }
    const b = todayBuckets(list, TODAY, f, sameDay)
    expect(b.today.map((t) => t.title).sort()).toEqual(['Altpapier', 'Bad', 'Fenster', 'Keller', 'Müll'])
    expect(b.period).toEqual([])
    expect(b.overdue).toEqual([])

    // „Meine“: nur selbst Vorgenommenes (auch ohne Zuständigkeit); das von Lena bleibt im Zeitraum
    const mine = todayBuckets(
      list.map((t) => ({ ...t, assigneeIds: t.title === 'Keller' ? ['ich'] : t.assigneeIds })),
      TODAY,
      { mineOnly: true, meId: 'ich' },
      sameDay,
    )
    expect(mine.today.map((t) => t.title).sort()).toEqual(['Altpapier', 'Bad', 'Fenster'])
    expect(mine.period.map((t) => t.title)).toEqual(['Keller'])

    // Am nächsten Tag verfällt das Vornehmen still
    const tomorrow = todayBuckets(list, '2026-11-20', f, sameDay)
    expect(tomorrow.today.map((t) => t.title)).toEqual([])
    expect(tomorrow.period.map((t) => t.title)).toEqual(['Bad', 'Fenster', 'Keller'])

    // Erledigt = nicht mehr vorgenommen, nur noch unter „Erledigt heute“
    const done = { ...list.find((t) => t.title === 'Fenster')!, status: 'done' as const, completedAt: `${TODAY}T10:00:00Z` }
    const d = todayBuckets([done], TODAY, f, sameDay)
    expect(d.today).toEqual([])
    expect(d.doneToday.map((t) => t.title)).toEqual(['Fenster'])
  })

  it('vornehmen gilt nur für den gewählten Zeitraum einer Serie und nur für laufende Zeiträume', () => {
    const bad = listInstances([{ ...series, plannedFor: { date: TODAY, personId: 'ich', occurrenceDate: '2026-11-09' } }], [], TODAY)[0]
    expect(plannedToday(bad, TODAY)).toBe(false)
    expect(canPlanToday(bad, TODAY)).toBe(true)
    expect(canPlanToday(listInstances([nextMonth], [], TODAY)[0], TODAY)).toBe(false)
    expect(canPlanToday(listInstances([fixed], [], TODAY)[0], TODAY)).toBe(false)
  })

  it('Auswahl im Formular', () => {
    expect(periodChoices('week', TODAY, 3).map((c) => c.label)).toEqual([
      'Diese Woche (16.11.–22.11.)',
      'Nächste Woche (23.11.–29.11.)',
      '30.11.–06.12.',
    ])
    expect(periodChoices('month', TODAY, 3).map((c) => [c.from, c.label])).toEqual([
      ['2026-11-01', 'November'],
      ['2026-12-01', 'Dezember'],
      ['2027-01-01', 'Januar 2027'],
    ])
  })

  it('ohne Datum kein Zeitraum', () => {
    expect(createTask({ ...week, startAt: null, period: 'week' }, null).period).toBeNull()
  })
})

describe('revertDone („Rückgängig“ nach dem Abhaken)', () => {
  it('einmalige Aufgabe wieder offen', () => {
    const before = task({ id: 'x', title: 'Altglas' })
    const done = { ...before, status: 'done' as const, completedAt: '2026-11-19T10:00:00Z' }
    const out = revertDone({ tasks: [done], occurrences: [] }, { task: before, date: null, occurrence: null, startAfter: null }, 'ich')
    expect(out.tasks[0]).toMatchObject({ status: 'open', completedAt: null, updatedBy: 'ich' })
  })

  it('ab Erledigung: Beginn und „Diesmal zuständig“ kommen zurück', () => {
    const before = task({ id: 's', startAt: '2026-11-15', allDay: true, period: 'month', recurrenceRule: 'FREQ=MONTHLY', recurrenceMode: 'after_completion' })
    const open = upsertOccurrence([], 's', '2026-11-15', 'lena', { assigneeId: 'lena' })
    const done = upsertOccurrence(open, 's', '2026-11-15', 'ich', { status: 'done', completedAt: '2026-11-19T10:00:00Z' })
    const after = { ...before, startAt: '2026-12-19' }
    const undo = { task: before, date: '2026-11-15', occurrence: open[0], startAfter: '2026-12-19' }
    const out = revertDone({ tasks: [after], occurrences: done }, undo, 'ich')
    expect(out.tasks[0].startAt).toBe('2026-11-15')
    expect(out.occurrences[0]).toMatchObject({ status: 'open', completedAt: null, assigneeId: 'lena', deleted: false })
    // Ohne vorherigen Eintrag: Tombstone
    expect(revertDone({ tasks: [after], occurrences: done }, { ...undo, occurrence: null }, 'ich').occurrences[0].deleted).toBe(true)
    // Inzwischen woanders geöffnet: nichts tun
    const other = { tasks: [after], occurrences: open }
    expect(revertDone(other, undo, 'ich')).toBe(other)
  })
})

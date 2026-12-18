import { describe, expect, it } from 'vitest'
import type { CalEvent, DataFile, Device, FreezerItem, Note, NotifySettings, Occurrence, ShoppingItem, Task } from '@/types/data'
import { changeRun, composeMessage, detectChanges, eventsForDevice, testMessages } from './changes'
import { expireDevices, withBadges, type PushPayload } from './common'
import { badgeCount } from '@/lib/slots'
import { emptyState, reminderRun } from './reminders'
import { berlinParts, berlinWallToDate, inQuietHours } from './time'

const T0 = '2026-11-01T00:00:00.000Z'
const T1 = '2026-11-19T09:00:00.000Z'
const ME = 'me'
const LENA = 'lena'

function task(o: Partial<Task>): Task {
  return {
    id: 't',
    updatedAt: T0,
    deleted: false,
    createdBy: LENA,
    updatedBy: LENA,
    title: 'Aufgabe',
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
    ...o,
  }
}

const NOTIFY: NotifySettings = {
  newTask: true,
  assignedToMe: true,
  completedByOther: true,
  changedOrMoved: true,
  newShoppingItem: true,
  newEvent: true,
  onlyMyTasks: false,
  dueReminder: true,
  dueReminderMinutesBefore: 60,
  dailySummary: true,
  dailySummaryTime: '07:30',
  quietHours: null,
  rooms: [],
}

function device(id: string, personId: string, notify: Partial<NotifySettings> = {}): Device {
  return {
    id,
    updatedAt: T0,
    deleted: false,
    createdBy: personId,
    updatedBy: personId,
    personId,
    name: `Handy ${id}`,
    pushSubscription: { endpoint: `https://push/${id}`, keys: { p256dh: 'x', auth: 'y' } },
    notify: { ...NOTIFY, ...notify },
  }
}

function data(o: Partial<DataFile> = {}): DataFile {
  return {
    schemaVersion: 2,
    persons: [
      {
        id: ME,
        name: 'Ich',
        kuerzel: 'IC',
        color: '#000',
        updatedAt: T0,
        deleted: false,
        createdBy: null,
        updatedBy: null,
      },
      {
        id: LENA,
        name: 'Lena',
        kuerzel: 'LE',
        color: '#000',
        updatedAt: T0,
        deleted: false,
        createdBy: null,
        updatedBy: null,
      },
    ],
    rooms: [],
    tasks: [],
    occurrences: [],
    events: [],
    shoppingLists: [],
    shoppingItems: [],
    notes: [],
    recipes: [],
    meals: [],
    timetable: [],
    freezer: [],
    devices: [device('d-me', ME), device('d-lena', LENA)],
    ...o,
  }
}

function item(id: string, name: string, o: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id,
    updatedAt: T1,
    deleted: false,
    createdBy: LENA,
    updatedBy: LENA,
    listId: 'l',
    name,
    quantity: '',
    note: '',
    checked: false,
    checkedAt: null,
    sortOrder: 0,
    ...o,
  }
}

const TODAY = '2026-11-19'
const NOON = new Date('2026-11-19T11:00:00Z') // 12:00 Berlin

describe('time', () => {
  it('rechnet Berliner Wandzeit in echte Zeitpunkte um (Winter- und Sommerzeit)', () => {
    expect(berlinWallToDate('2026-11-20T10:00').toISOString()).toBe('2026-11-20T09:00:00.000Z')
    expect(berlinWallToDate('2026-07-01T10:00').toISOString()).toBe('2026-07-01T08:00:00.000Z')
    expect(berlinParts(new Date('2026-11-19T23:30:00Z'))).toEqual({ date: '2026-11-20', time: '00:30' })
  })

  it('Ruhezeiten auch über Mitternacht', () => {
    const q = { from: '22:00', to: '07:00' }
    expect(inQuietHours('23:00', q)).toBe(true)
    expect(inQuietHours('06:59', q)).toBe(true)
    expect(inQuietHours('07:00', q)).toBe(false)
    expect(inQuietHours('12:00', { from: '12:00', to: '14:00' })).toBe(true)
    expect(inQuietHours('12:00', null)).toBe(false)
  })
})

describe('Änderungen', () => {
  it('neue Aufgabe von Lena, mir zugewiesen → nur mein Gerät, als „Dir zugewiesen“', () => {
    const prev = data()
    const next = data({
      tasks: [task({ title: 'Bad putzen', assigneeIds: [ME], startAt: '2026-11-20T10:00', updatedAt: T1 })],
    })
    const msgs = changeRun(prev, next, NOON)
    expect(msgs.map((m) => m.device.id)).toEqual(['d-me'])
    expect(msgs[0].payload).toMatchObject({
      title: 'Dir zugewiesen',
      body: 'Bad putzen · Morgen 10:00',
      url: '#/aufgaben/t',
    })
  })

  it('mehrere neue Aufgaben werden zu einer Nachricht', () => {
    const next = data({
      tasks: [task({ id: 'a', title: 'A' }), task({ id: 'b', title: 'B' }), task({ id: 'c', title: 'C' })],
    })
    const msgs = changeRun(data(), next, NOON)
    expect(msgs).toHaveLength(1)
    expect(msgs[0].payload).toMatchObject({ title: 'Lena hat 3 neue Aufgaben angelegt', body: 'A, B, C', url: '#/' })
  })

  it('Einkaufsartikel gebündelt, auch wieder geöffnete', () => {
    const prev = data({ shoppingItems: [item('x', 'Brot', { checked: true, updatedAt: T0 })] })
    const next = data({
      shoppingItems: [item('x', 'Brot'), item('m', 'Milch'), item('e', 'Eier'), item('k', 'Käse'), item('a', 'Äpfel')],
    })
    const [msg] = changeRun(prev, next, NOON)
    expect(msg.device.id).toBe('d-me')
    expect(msg.payload).toMatchObject({
      title: 'Lena hat 5 Artikel hinzugefügt',
      body: 'Brot, Milch, Eier und 2 weitere',
      url: '#/einkauf',
    })
  })

  it('„Nächster Einkauf“: Zurückstellen und direkt für später anlegen still, Zurückholen zählt als neu', () => {
    const prev = data({
      shoppingItems: [item('x', 'Brot', { updatedAt: T0 }), item('m', 'Milch', { later: true, updatedAt: T0 })],
    })
    const deferred = data({
      shoppingItems: [
        item('x', 'Brot', { later: true }),
        item('m', 'Milch', { later: true }),
        item('n', 'Nudeln', { later: true }),
      ],
    })
    expect(changeRun(prev, deferred, NOON)).toEqual([])
    const back = data({ shoppingItems: [item('x', 'Brot'), item('m', 'Milch')] })
    const [msg] = changeRun(prev, back, NOON)
    expect(msg.payload).toMatchObject({ title: 'Einkaufszettel', body: 'Lena hat Milch hinzugefügt' })
  })

  it('Abhaken mit Rotation: Lena bekommt „erledigt“ und „dir zugewiesen“ in einer Nachricht', () => {
    const series = task({
      id: 's',
      title: 'Müll',
      startAt: '2026-11-16',
      allDay: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO,TH',
      rotation: true,
      assigneeIds: [ME, LENA],
      createdBy: ME,
      updatedBy: ME,
    })
    // Termine: Mo 16. (0 → ME), Do 19. (1 → LENA), Mo 23. (2 → ME) …
    // Ich erledige den Termin am 19. → nächster offener ist der 23. (ME). Also Rotation andersherum testen:
    const done19: Occurrence = {
      id: 's:2026-11-19',
      taskId: 's',
      originalDate: '2026-11-19',
      movedTo: null,
      status: 'done',
      completedAt: T1,
      completedBy: ME,
      assigneeId: ME,
      updatedAt: T1,
      deleted: false,
      createdBy: ME,
      updatedBy: ME,
    }
    const done16 = { ...done19, id: 's:2026-11-16', originalDate: '2026-11-16', assigneeId: null, updatedAt: T0 }
    // Vorher: 16. erledigt, 19. (Lena, von mir übernommen) offen
    const prev = data({
      tasks: [series],
      occurrences: [done16, { ...done19, status: 'open', completedAt: null, completedBy: null, updatedAt: T0 }],
    })
    const next = data({ tasks: [series], occurrences: [done16, done19] })
    const msgs = changeRun(prev, next, NOON)
    // Nächster offener Termin: 23.11. → Index 2 → ME. Lena wird nicht neu zuständig.
    expect(msgs.map((m) => m.device.id)).toEqual(['d-lena'])
    expect(msgs[0].payload).toMatchObject({ title: 'Ich hat erledigt', body: 'Müll' })

    // Erledige ich am 23. (ME) → nächster ist Do 26. (Index 3 → LENA)
    const done23 = { ...done19, id: 's:2026-11-23', originalDate: '2026-11-23', assigneeId: null }
    const msgs2 = changeRun(next, data({ tasks: [series], occurrences: [done16, done19, done23] }), NOON)
    expect(msgs2).toHaveLength(1)
    expect(msgs2[0].device.id).toBe('d-lena')
    expect(msgs2[0].payload).toMatchObject({ title: 'Neues von Ich', body: '1 dir zugewiesen · 1 erledigt' })
  })

  it('„nach Erledigung“: Abhaken meldet nur „erledigt“, nicht zusätzlich „geändert“', () => {
    const before = task({
      id: 'a',
      title: 'Gießen',
      startAt: '2026-11-19',
      allDay: true,
      recurrenceRule: 'FREQ=DAILY;INTERVAL=3',
      recurrenceMode: 'after_completion',
    })
    const after = { ...before, startAt: '2026-11-22', updatedAt: T1 }
    const occ: Occurrence = {
      id: 'a:2026-11-19',
      taskId: 'a',
      originalDate: '2026-11-19',
      movedTo: null,
      status: 'done',
      completedAt: T1,
      completedBy: LENA,
      assigneeId: null,
      updatedAt: T1,
      deleted: false,
      createdBy: LENA,
      updatedBy: LENA,
    }
    const events = detectChanges(data({ tasks: [before] }), data({ tasks: [after], occurrences: [occ] }), TODAY)
    expect(events.map((e) => e.kind)).toEqual(['completed'])
  })

  it('Einstellungen: eigene Änderungen, abgeschaltete Arten, Räume und „nur meine“', () => {
    const events = detectChanges(
      data(),
      data({
        tasks: [
          task({ id: 'a', title: 'Küche', roomId: 'kueche' }),
          task({ id: 'b', title: 'Bad', roomId: 'bad', assigneeIds: [LENA] }),
          task({ id: 'c', title: 'Meins', createdBy: ME, updatedBy: ME }),
        ],
      }),
      TODAY,
    )
    const titles = (d: Device) => eventsForDevice(d, events).map((e) => e.title)
    expect(titles(device('1', ME))).toEqual(['Küche', 'Bad'])
    expect(titles(device('2', ME, { newTask: false }))).toEqual([])
    expect(titles(device('3', ME, { rooms: ['bad'] }))).toEqual(['Bad'])
    expect(titles(device('4', ME, { onlyMyTasks: true }))).toEqual([])
  })

  it('Aufgaben eines Kindes gelten bei „nur meine“ für alle Eltern', () => {
    const events = detectChanges(
      data(),
      data({ tasks: [task({ id: 'k', title: 'Kind', assigneeIds: ['erina'] })] }),
      TODAY,
    )
    const only = device('1', ME, { onlyMyTasks: true })
    expect(eventsForDevice(only, events).map((e) => e.title)).toEqual([])
    expect(eventsForDevice(only, events, ['erina']).map((e) => e.title)).toEqual(['Kind'])
  })

  it('Änderung an Titel oder Termin wird gemeldet, Checkliste nicht', () => {
    const a = task({ id: 'a', title: 'Alt', checklist: [{ id: 'c', title: 'x', done: false }] })
    const ticked = { ...a, checklist: [{ id: 'c', title: 'x', done: true }], updatedAt: T1 }
    expect(detectChanges(data({ tasks: [a] }), data({ tasks: [ticked] }), TODAY)).toEqual([])
    const renamed = { ...a, title: 'Neu', updatedAt: T1 }
    const [msg] = changeRun(data({ tasks: [a] }), data({ tasks: [renamed] }), NOON)
    expect(msg.payload.title).toBe('Lena hat eine Aufgabe geändert')
  })

  it('Ruhezeiten unterdrücken Änderungen, aber nicht den Test', () => {
    const quiet = data({ devices: [device('d-me', ME, { quietHours: { from: '11:00', to: '13:00' } })] })
    const next = { ...quiet, tasks: [task({})], devices: quiet.devices.map((d) => ({ ...d, testRequestedAt: T1 })) }
    const msgs = changeRun(quiet, next, NOON)
    expect(msgs.map((m) => m.payload.tag)).toEqual(['test'])
  })

  it('Testanfrage nur bei geändertem Zeitstempel', () => {
    const d = data({ devices: [{ ...device('d-me', ME), testRequestedAt: T0 }] })
    expect(testMessages(d, d)).toEqual([])
    const asked = { ...d, devices: [{ ...d.devices[0], testRequestedAt: T1 }] }
    expect(testMessages(d, asked)[0].payload.body).toBe('Push funktioniert auf „Handy d-me“.')
  })

  it('ohne vorherigen Stand keine Nachrichten', () => {
    expect(changeRun(null, data({ tasks: [task({})] }), NOON)).toEqual([])
  })

  it('composeMessage: mehrere Personen', () => {
    const msg = composeMessage(
      [
        { kind: 'completed', by: ME, title: 'A', taskId: 'a', date: null, roomId: null, assigneeIds: [] },
        { kind: 'newShoppingItem', by: LENA, title: 'Milch', taskId: null, date: null, roomId: null, assigneeIds: [] },
      ],
      data(),
    )
    expect(msg).toMatchObject({ title: 'Neues im Organizer', body: '1 erledigt · 1 Einkaufsartikel', url: '#/' })
  })
})

describe('Notizen', () => {
  function note(id: string, o: Partial<Note> = {}): Note {
    return {
      id,
      updatedAt: T1,
      deleted: false,
      createdBy: LENA,
      updatedBy: LENA,
      title: 'Geschenkideen',
      text: '',
      checklist: [],
      color: null,
      pinned: false,
      ...o,
    }
  }
  const devices = [device('d-me', ME), device('d-lena', LENA)]

  it('neue Notiz der anderen Person → Nachricht mit Link, nicht an die eigene', () => {
    const prev = data({ devices })
    const msgs = changeRun(prev, { ...prev, notes: [note('n1')] }, NOON)
    expect(msgs).toHaveLength(1)
    expect(msgs[0].device.id).toBe('d-me')
    expect(msgs[0].payload).toMatchObject({ title: 'Neue Notiz von Lena', body: 'Geschenkideen', url: '#/notizen/n1' })
  })

  it('ohne Titel zählt die erste Zeile; leere Notizen und Bearbeiten lösen nichts aus', () => {
    const prev = data({ devices, notes: [note('alt')] })
    const next = {
      ...prev,
      notes: [
        note('alt', { text: 'geändert', updatedAt: '2026-11-19T10:00:00.000Z' }),
        note('leer', { title: '', text: '  ' }),
        note('ohne', { title: '', text: '\nWLAN Gäste\nxyz' }),
        note('tabelle', { title: '', text: '', tables: [{ id: 't', rows: [['', 'Zelt']] }] }),
      ],
    }
    const changes = detectChanges(prev, next, '2026-11-19').filter((e) => e.kind === 'newNote')
    expect(changes.map((e) => e.title)).toEqual(['WLAN Gäste', 'Zelt'])
  })

  it('Schalter „Neue Notiz“ aus → keine Nachricht; mehrere werden gebündelt', () => {
    const prev = data({ devices: [device('d-me', ME, { newNote: false })] })
    expect(changeRun(prev, { ...prev, notes: [note('n1')] }, NOON)).toEqual([])
    const on = data({ devices })
    const msgs = changeRun(on, { ...on, notes: [note('n1'), note('n2', { title: 'WLAN' })] }, NOON)
    expect(msgs[0].payload).toMatchObject({ title: 'Lena hat 2 neue Notizen angelegt', url: '#/notizen' })
  })

  it('Daten ohne notes (ältere Datei) brechen nichts', () => {
    const prev = data({ devices }) as Partial<DataFile>
    delete prev.notes
    expect(changeRun(prev as DataFile, prev as DataFile, NOON)).toEqual([])
  })
})

describe('Erinnerungen und Zusammenfassung', () => {
  const at = (iso: string) => new Date(iso)
  const timed = task({
    id: 'a',
    title: 'Arzt',
    startAt: '2026-11-19T15:00',
    assigneeIds: [ME],
    reminderTimes: ['0@14:00'],
  })
  const onlyMe = (o: Partial<NotifySettings> = {}) => [device('d-me', ME, { dailySummary: false, ...o })]

  it('feste Uhrzeit: bis zu 15 Minuten früher, bis zu 30 Minuten später, nur einmal', () => {
    const d = data({ tasks: [timed], devices: onlyMe() })
    expect(reminderRun(d, emptyState(), at('2026-11-19T12:37:00Z')).messages).toEqual([]) // 13:37
    const run = reminderRun(d, emptyState(), at('2026-11-19T12:50:00Z')) // 13:50, Soll 14:00
    expect(run.messages[0].payload).toMatchObject({
      title: 'Erinnerung',
      body: 'Arzt · Heute 15:00',
      url: '#/aufgaben/a',
    })
    expect(reminderRun(d, run.state, at('2026-11-19T13:20:00Z')).messages).toEqual([])
    expect(reminderRun(d, emptyState(), at('2026-11-19T13:25:00Z')).messages).toHaveLength(1) // 14:25 (verzögert)
    expect(reminderRun(d, emptyState(), at('2026-11-19T13:37:00Z')).messages).toEqual([]) // 14:37
  })

  it('ohne angekreuzte Uhrzeit keine Erinnerung, Geräte-Schalter aus = nichts', () => {
    const none = data({ tasks: [{ ...timed, reminderTimes: undefined }], devices: onlyMe() })
    expect(reminderRun(none, emptyState(), at('2026-11-19T12:50:00Z')).messages).toEqual([])
    // altes Feld aus v1.1.0 wird ignoriert
    const old = data({ tasks: [{ ...timed, reminderTimes: undefined, reminderMin: 60 } as Task], devices: onlyMe() })
    expect(reminderRun(old, emptyState(), at('2026-11-19T12:50:00Z')).messages).toEqual([])
    const off = data({ tasks: [timed], devices: onlyMe({ dueReminder: false }) })
    expect(reminderRun(off, emptyState(), at('2026-11-19T12:50:00Z')).messages).toEqual([])
  })

  it('nachts nichts (auch bei manuellem Start)', () => {
    const early = task({
      id: 'f',
      title: 'Flug',
      startAt: '2026-11-19T07:00',
      assigneeIds: [ME],
      reminderTimes: ['0@05:30'],
    })
    const night = reminderRun(data({ tasks: [early], devices: onlyMe() }), emptyState(), at('2026-11-19T04:30:00Z')) // 05:30
    expect(night.messages).toEqual([])
    expect(night.state.sent).toEqual({})
  })

  it('mehrere Uhrzeiten: jede einzeln, auch nach Beginn', () => {
    const t = task({
      id: 'z',
      title: 'Zahnarzt',
      startAt: '2026-11-26T10:00',
      assigneeIds: [ME],
      reminderTimes: ['-7@09:00', '-1@15:00', '0@09:00', '0@21:00'],
    })
    const d = data({ tasks: [t], devices: onlyMe() })
    // 1 Woche vorher: 19.11. um 09:07
    const week = reminderRun(d, emptyState(), at('2026-11-19T08:07:00Z'))
    expect(week.messages[0].payload).toMatchObject({ title: 'Erinnerung', body: 'Zahnarzt · Do, 26.11. 10:00' })
    expect(reminderRun(d, week.state, at('2026-11-19T08:37:00Z')).messages).toEqual([])
    // Vortag 15 Uhr und am Tag 21 Uhr (nach Beginn, Aufgabe noch offen)
    expect(reminderRun(d, emptyState(), at('2026-11-25T14:07:00Z')).messages[0].payload.body).toBe(
      'Zahnarzt · Morgen 10:00',
    )
    expect(reminderRun(d, emptyState(), at('2026-11-26T20:07:00Z')).messages[0].payload.body).toBe(
      'Zahnarzt · Heute 10:00',
    )
    // erledigt: nichts mehr
    const done = data({ tasks: [{ ...t, status: 'done' }], devices: onlyMe() })
    expect(reminderRun(done, emptyState(), at('2026-11-26T20:07:00Z')).messages).toEqual([])
  })

  it('zwei Uhrzeiten im selben Lauf: eine Zeile, beide gemerkt', () => {
    const t = { ...timed, reminderTimes: ['0@14:00', '0@14:15'] }
    const run = reminderRun(data({ tasks: [t], devices: onlyMe() }), emptyState(), at('2026-11-19T13:05:00Z')) // 14:05
    expect(run.messages).toHaveLength(1)
    expect(run.messages[0].payload.title).toBe('Erinnerung')
    expect(Object.keys(run.state.sent)).toHaveLength(2)
  })

  it('feste Uhrzeiten bei ganztägigen Terminen', () => {
    const e: CalEvent = {
      id: 'e',
      updatedAt: T1,
      deleted: false,
      createdBy: LENA,
      updatedBy: LENA,
      title: 'Urlaub',
      location: '',
      note: '',
      startAt: '2026-11-21',
      endAt: '2026-11-23',
      allDay: true,
      personIds: [ME],
      recurrenceRule: null,
      exceptions: [],
      reminderTimes: ['-1@08:00'],
    }
    const run = reminderRun(data({ events: [e], devices: onlyMe() }), emptyState(), at('2026-11-20T07:07:00Z'))
    expect(run.messages[0].payload).toMatchObject({ body: 'Urlaub · Morgen', url: '#/termine/e' })
  })

  it('Lenas Aufgaben erinnern mich nicht, Aufgaben ohne Zuständige schon', () => {
    const d = data({
      tasks: [
        { ...timed, assigneeIds: [LENA] },
        { ...timed, id: 'b', title: 'Offen', assigneeIds: [] },
      ],
      devices: onlyMe(),
    })
    const run = reminderRun(d, emptyState(), at('2026-11-19T13:05:00Z'))
    expect(run.messages.map((m) => m.payload.body)).toEqual(['Offen · Heute 15:00'])
  })

  it('mehrere Einträge: eine Nachricht', () => {
    const allDay = task({
      id: 'g',
      title: 'Müll',
      startAt: '2026-11-19',
      allDay: true,
      assigneeIds: [ME],
      reminderTimes: ['0@14:00'],
    })
    const run = reminderRun(
      data({ tasks: [allDay, timed], devices: onlyMe() }),
      emptyState(),
      at('2026-11-19T13:05:00Z'),
    )
    expect(run.messages[0].payload).toMatchObject({ title: 'Erinnerung: 2 Aufgaben', body: 'Müll, Arzt' })
  })

  it('Serien: Termin von heute, erledigte nicht', () => {
    const series = task({
      id: 's',
      title: 'Gießen',
      startAt: '2026-11-16T15:00',
      recurrenceRule: 'FREQ=DAILY',
      assigneeIds: [ME],
      reminderTimes: ['0@14:00'],
    })
    const done: Occurrence = {
      id: 's:2026-11-19',
      taskId: 's',
      originalDate: '2026-11-19',
      movedTo: null,
      status: 'done',
      completedAt: T1,
      completedBy: ME,
      assigneeId: null,
      updatedAt: T1,
      deleted: false,
      createdBy: ME,
      updatedBy: ME,
    }
    const d = data({ tasks: [series], devices: onlyMe() })
    expect(reminderRun(d, emptyState(), at('2026-11-19T13:05:00Z')).messages[0].payload.url).toBe(
      '#/aufgaben/s?datum=2026-11-19',
    )
    expect(reminderRun({ ...d, occurrences: [done] }, emptyState(), at('2026-11-19T13:05:00Z')).messages).toEqual([])
  })

  it('Ruhezeiten: nichts senden und nichts als erledigt merken', () => {
    const d = data({ tasks: [timed], devices: onlyMe({ quietHours: { from: '13:00', to: '14:30' } }) })
    const run = reminderRun(d, emptyState(), at('2026-11-19T13:05:00Z'))
    expect(run.messages).toEqual([])
    expect(run.state.sent).toEqual({})
  })

  it('tägliche Zusammenfassung einmal am Tag ab der Wunschzeit', () => {
    const overdue = task({ id: 'o', title: 'Alt', startAt: '2026-11-17', allDay: true, assigneeIds: [ME] })
    const d = data({ tasks: [timed, overdue], devices: [device('d-me', ME, { dueReminder: false })] })
    expect(reminderRun(d, emptyState(), at('2026-11-19T06:00:00Z')).messages).toEqual([]) // 07:00
    const run = reminderRun(d, emptyState(), at('2026-11-19T07:05:00Z')) // 08:05
    expect(run.messages[0].payload).toMatchObject({
      title: 'Dein Tag',
      body: 'Heute: 1 Aufgabe, 1 überfällig\nAlt, Arzt',
    })
    expect(reminderRun(d, run.state, at('2026-11-19T08:05:00Z')).messages).toEqual([])
    // viel zu spät (nach 3 Stunden) nicht mehr nachholen
    expect(reminderRun(d, emptyState(), at('2026-11-19T10:35:00Z')).messages).toEqual([])
  })

  it('ohne Aufgaben keine Zusammenfassung, aber als erledigt gemerkt', () => {
    const run = reminderRun(data({ devices: [device('d-me', ME)] }), emptyState(), at('2026-11-19T07:05:00Z'))
    expect(run.messages).toEqual([])
    expect(run.state.summaries).toEqual({ 'd-me': TODAY })
  })

  it('alte Einträge werden aufgeräumt', () => {
    const state = { sent: { alt: '2026-11-10T00:00:00Z', neu: '2026-11-19T00:00:00Z' }, summaries: {} }
    expect(Object.keys(reminderRun(data({ devices: [] }), state, NOON).state.sent)).toEqual(['neu'])
  })
})

describe('abgelaufene Anmeldungen', () => {
  it('werden als gelöscht markiert', () => {
    const out = expireDevices(data(), ['d-lena'], T1)
    expect(out.devices.find((d) => d.id === 'd-lena')).toMatchObject({
      deleted: true,
      pushSubscription: null,
      updatedAt: T1,
    })
    expect(out.devices.find((d) => d.id === 'd-me')?.deleted).toBe(false)
  })
})

describe('Termine', () => {
  const ERINA = 'erina'
  function ev(o: Partial<CalEvent>): CalEvent {
    return {
      id: 'e',
      updatedAt: T1,
      deleted: false,
      createdBy: LENA,
      updatedBy: LENA,
      title: 'Zahnarzt',
      location: '',
      note: '',
      startAt: '2026-11-20T15:00',
      endAt: '2026-11-20T16:00',
      allDay: false,
      personIds: [ME],
      recurrenceRule: null,
      exceptions: [],
      ...o,
    }
  }
  const at = (iso: string) => new Date(iso)

  it('Lena legt einen Termin für mich an: Nachricht mit Link zum Termin', () => {
    const out = changeRun(data(), data({ events: [ev({})] }), NOON)
    expect(out).toHaveLength(1)
    expect(out[0].device.id).toBe('d-me')
    expect(out[0].payload).toMatchObject({
      title: 'Neuer Termin von Lena',
      body: 'Zahnarzt · Morgen 15:00',
      url: '#/termine/e',
    })
  })

  it('nicht beteiligt oder Schalter aus: keine Nachricht', () => {
    expect(changeRun(data(), data({ events: [ev({ personIds: [ERINA] })] }), NOON)).toEqual([])
    const off = data({ events: [ev({})], devices: [device('d-me', ME, { newEvent: false })] })
    expect(changeRun(data(), off, NOON)).toEqual([])
  })

  it('Termin ohne Personen gilt für alle; geänderte Zeit wird gemeldet', () => {
    const before = data({ events: [ev({ personIds: [], updatedAt: T0 })] })
    const after = data({ events: [ev({ personIds: [], startAt: '2026-11-20T17:00', endAt: '2026-11-20T18:00' })] })
    const out = changeRun(before, after, NOON)
    expect(out.map((m) => m.payload.title)).toEqual(['Lena hat einen Termin geändert'])
  })

  it('Erinnerung vor einem Termin und Zählung in der Zusammenfassung', () => {
    const d = data({
      events: [ev({ startAt: '2026-11-19T15:00', endAt: '2026-11-19T16:00', reminderTimes: ['0@14:00'] })],
      devices: [device('d-me', ME)],
    })
    // 13:50 Berlin, Termin um 15:00, Erinnerung um 14 Uhr
    const run = reminderRun(d, emptyState(), at('2026-11-19T12:50:00Z'))
    expect(run.messages[0].payload).toMatchObject({
      title: 'Erinnerung',
      body: 'Zahnarzt · Heute 15:00',
      url: '#/termine/e',
    })
    expect(reminderRun(d, run.state, at('2026-11-19T13:05:00Z')).messages).toEqual([])
    const summary = reminderRun(
      { ...d, devices: [device('d-me', ME, { dueReminder: false })] },
      emptyState(),
      at('2026-11-19T07:05:00Z'),
    )
    expect(summary.messages[0].payload.body).toBe('Heute: 1 Termin\nZahnarzt')
  })

  it('Daten ohne events (Schema 1) brechen nichts', () => {
    const old = { ...data() } as Partial<DataFile>
    delete old.events
    expect(() => changeRun(old as DataFile, old as DataFile, NOON)).not.toThrow()
    expect(() => reminderRun(old as DataFile, emptyState(), NOON)).not.toThrow()
  })
})

describe('Daueraufgaben', () => {
  const keller = task({ id: 'd', title: 'Keller', ongoing: true, assigneeIds: [ME], updatedAt: T1 })

  it('neu und abgehakt werden gemeldet, vornehmen nicht', () => {
    expect(changeRun(data(), data({ tasks: [keller] }), NOON)[0].payload).toMatchObject({
      title: 'Dir zugewiesen',
      body: 'Keller · Dauerhaft',
    })
    const prev = data({ tasks: [keller] })
    const done: Occurrence = {
      id: 'd:2026-11-19',
      taskId: 'd',
      originalDate: '2026-11-19',
      movedTo: null,
      status: 'done',
      completedAt: T1,
      completedBy: LENA,
      assigneeId: null,
      updatedAt: T1,
      deleted: false,
      createdBy: LENA,
      updatedBy: LENA,
    }
    const events = detectChanges(prev, { ...prev, occurrences: [done] }, '2026-11-19')
    expect(events.map((e) => [e.kind, e.by, e.assigneeIds])).toEqual([['completed', LENA, [ME]]])
    const planned = {
      ...keller,
      updatedAt: '2026-11-19T10:00:00.000Z',
      plannedFor: { date: '2026-11-19', personId: LENA, occurrenceDate: '2026-11-19' },
    }
    expect(detectChanges(prev, data({ tasks: [planned] }), '2026-11-19')).toEqual([])
  })

  it('zählt nicht fürs Badge und löst keine Zusammenfassung aus', () => {
    const d = data({ tasks: [keller], devices: [device('d-me', ME)] })
    expect(badgeCount(d, ME, '2026-11-19')).toBe(0)
    expect(reminderRun(d, emptyState(), new Date('2026-11-19T07:05:00Z')).messages).toEqual([])
  })
})

describe('Aufgaben mit Zeitraum', () => {
  const week = task({
    id: 'w',
    title: 'Fenster',
    startAt: '2026-11-16',
    allDay: true,
    period: 'week',
    assigneeIds: [ME],
    updatedAt: T1,
  })

  it('neue Zeitraum-Aufgabe: „Diese Woche“ statt Datum', () => {
    const msgs = changeRun(data(), data({ tasks: [week] }), NOON)
    expect(msgs[0].payload).toMatchObject({ title: 'Dir zugewiesen', body: 'Fenster · Diese Woche' })
  })

  it('Rotation: nach dem Erledigen ist die andere Person für den nächsten Zeitraum zuständig', () => {
    const series = task({
      id: 's',
      title: 'Bad',
      startAt: '2026-11-02',
      allDay: true,
      period: 'week',
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO',
      rotation: true,
      assigneeIds: [ME, LENA],
      createdBy: ME,
      updatedBy: ME,
    })
    // Zeiträume: 02.11. ME, 09.11. LENA, 16.11. ME (läuft), 23.11. LENA
    const done: Occurrence = {
      id: 's:2026-11-16',
      taskId: 's',
      originalDate: '2026-11-16',
      movedTo: null,
      status: 'done',
      completedAt: T1,
      completedBy: ME,
      assigneeId: null,
      updatedAt: T1,
      deleted: false,
      createdBy: ME,
      updatedBy: ME,
    }
    const prev = data({ tasks: [series] })
    const msgs = changeRun(prev, { ...prev, occurrences: [done] }, NOON)
    const lena = msgs.find((m) => m.device.personId === LENA)
    // „erledigt“ und „dir zugewiesen“ (für die nächste Woche) in einer Nachricht
    expect(lena?.payload.body).toBe('1 dir zugewiesen · 1 erledigt')
    expect(msgs.find((m) => m.device.personId === ME)).toBeUndefined()
  })

  it('ab Erledigung: Abhaken meldet „erledigt“, nicht zusätzlich „geändert“', () => {
    const t = task({
      ...week,
      id: 's',
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=MO',
      recurrenceMode: 'after_completion',
      updatedBy: ME,
    })
    const done: Occurrence = {
      id: 's:2026-11-16',
      taskId: 's',
      originalDate: '2026-11-16',
      movedTo: null,
      status: 'done',
      completedAt: T1,
      completedBy: ME,
      assigneeId: ME,
      updatedAt: T1,
      deleted: false,
      createdBy: ME,
      updatedBy: ME,
    }
    const prev = data({ tasks: [t] })
    const moved = { ...t, startAt: '2026-11-26', updatedAt: '2026-11-19T11:00:00Z' }
    expect(detectChanges(prev, { ...prev, tasks: [moved], occurrences: [done] }, TODAY).map((e) => e.kind)).toEqual(['completed'])
    // Beginn von Hand geändert: weiterhin „geändert“
    expect(detectChanges(prev, { ...prev, tasks: [moved] }, TODAY).map((e) => e.kind)).toEqual(['changed'])
  })

  it('keine Erinnerungen und nicht in der Zusammenfassung', () => {
    const monday = task({ ...week, reminderTimes: ['0@09:00'] })
    const d = data({ tasks: [monday], devices: [device('d-me', ME)] })
    // Montag 16.11., 09:05 Berlin
    const run = reminderRun(d, emptyState(), new Date('2026-11-16T08:05:00Z'))
    expect(run.messages).toEqual([])
    // Nach Ende der Woche auch nicht als überfällig
    expect(reminderRun(d, emptyState(), new Date('2026-11-24T07:05:00Z')).messages).toEqual([])
  })

  describe('Erinnerung zum Start und kurz vor Ablauf', () => {
    const both = task({ ...week, reminderTimes: ['start@09:00', 'end@09:00'] })
    const me = () => [device('d-me', ME, { dailySummary: false })]

    it('Woche: Montag 9 Uhr und Freitag 9 Uhr, jeweils einmal', () => {
      const d = data({ tasks: [both], devices: me() })
      const mon = reminderRun(d, emptyState(), new Date('2026-11-16T08:05:00Z'))
      expect(mon.messages[0].payload).toMatchObject({ title: 'Erinnerung', url: '#/aufgaben/w' })
      expect(mon.messages[0].payload.body).toMatch(/^Fenster · Diese Woche \(bis .*22\.11\.\)$/)
      expect(reminderRun(d, mon.state, new Date('2026-11-16T08:35:00Z')).messages).toEqual([])
      expect(reminderRun(d, emptyState(), new Date('2026-11-17T08:05:00Z')).messages).toEqual([])
      const fri = reminderRun(d, emptyState(), new Date('2026-11-20T08:05:00Z'))
      expect(fri.messages[0].payload.body).toMatch(/^Fenster · noch 3 Tage \(bis .*22\.11\.\)$/)
    })

    it('erledigt oder nichts angekreuzt: keine Erinnerung', () => {
      const done = data({ tasks: [{ ...both, status: 'done' }], devices: me() })
      expect(reminderRun(done, emptyState(), new Date('2026-11-20T08:05:00Z')).messages).toEqual([])
      const none = data({ tasks: [week], devices: me() })
      expect(reminderRun(none, emptyState(), new Date('2026-11-20T08:05:00Z')).messages).toEqual([])
    })

    it('Serie mit Rotation: nur die Person des laufenden Zeitraums; erledigter Zeitraum still', () => {
      const series = task({
        ...both,
        id: 's',
        period: 'month',
        startAt: '2026-10-01',
        recurrenceRule: 'FREQ=MONTHLY',
        rotation: true,
        assigneeIds: [ME, LENA],
      })
      // Oktober ME, November LENA
      const d = data({ tasks: [series], devices: [...me(), device('d-lena', LENA, { dailySummary: false })] })
      const run = reminderRun(d, emptyState(), new Date('2026-11-24T08:05:00Z')) // 7 Tage vor Monatsende
      expect(run.messages.map((m) => m.device.personId)).toEqual([LENA])
      expect(run.messages[0].payload.body).toMatch(/^Fenster · noch 7 Tage/)
      expect(run.messages[0].payload.url).toBe('#/aufgaben/s?datum=2026-11-01')
      const done: Occurrence = {
        id: 's:2026-11-01',
        taskId: 's',
        originalDate: '2026-11-01',
        movedTo: null,
        status: 'done',
        completedAt: T1,
        completedBy: LENA,
        assigneeId: null,
        updatedAt: T1,
        deleted: false,
        createdBy: LENA,
        updatedBy: LENA,
      }
      expect(
        reminderRun({ ...d, occurrences: [done] }, emptyState(), new Date('2026-11-24T08:05:00Z')).messages,
      ).toEqual([])
    })
  })
})

describe('App-Badge', () => {
  const tasks = [
    task({ id: 'heute', startAt: '2026-11-19T10:00', assigneeIds: [ME] }),
    task({ id: 'alt', startAt: '2026-11-15', allDay: true, assigneeIds: [ME] }),
    task({ id: 'offen', startAt: '2026-11-19', allDay: true }),
    task({ id: 'lena', startAt: '2026-11-19', allDay: true, assigneeIds: [LENA] }),
    task({ id: 'erledigt', startAt: '2026-11-19', allDay: true, assigneeIds: [ME], status: 'done' }),
    task({ id: 'morgen', startAt: '2026-11-20', allDay: true, assigneeIds: [ME] }),
    task({ id: 'woche', startAt: '2026-11-16', allDay: true, assigneeIds: [ME], period: 'week' }),
  ]

  it('zählt meine und unzugeordnete offenen Aufgaben heute + überfällig, ohne Zeitraum', () => {
    expect(badgeCount(data({ tasks }), ME, TODAY)).toBe(3)
    expect(badgeCount(data({ tasks }), LENA, TODAY)).toBe(2)
  })

  it('jede Nachricht trägt die Zahl, abgeschaltet = 0', () => {
    const d = data({ tasks })
    const payload: PushPayload = { title: 'x', body: '', url: '#/' }
    const out = withBadges(
      [
        { device: device('1', ME), payload },
        { device: device('2', ME, { appBadge: false }), payload },
      ],
      d,
      NOON,
    )
    expect(out.map((m) => m.payload.badge)).toEqual([3, 0])
  })
})

describe('Tiefkühlfach-Wiedervorlage', () => {
  const at = (iso: string) => new Date(iso)
  const fz = (o: Partial<FreezerItem> = {}): FreezerItem => ({
    id: 'tk1',
    updatedAt: T0,
    deleted: false,
    createdBy: ME,
    updatedBy: ME,
    title: 'Gulasch',
    count: 2,
    frozenAt: '2026-09-19',
    note: '',
    ...o,
  })

  it('einmal an alle Geräte, ab 9 Uhr am Tag der Wiedervorlage', () => {
    const d = data({ freezer: [fz()] })
    expect(reminderRun(d, emptyState(), at('2026-11-19T07:30:00Z')).messages).toEqual([]) // 08:30
    const run = reminderRun(d, emptyState(), at('2026-11-19T08:07:00Z')) // 09:07
    expect(run.messages.map((m) => m.device.id).sort()).toEqual(['d-lena', 'd-me'])
    expect(run.messages[0].payload).toMatchObject({ title: '🧊 Tiefkühlfach', url: '#/essen?ansicht=tk' })
    expect(run.messages[0].payload.body).toContain('Gulasch')
    expect(reminderRun(d, run.state, at('2026-11-19T08:37:00Z')).messages).toEqual([])
    // Verpasst: am Tag danach noch, später nicht mehr
    expect(reminderRun(d, emptyState(), at('2026-11-20T08:07:00Z')).messages).toHaveLength(2)
    expect(reminderRun(d, emptyState(), at('2026-11-21T08:07:00Z')).messages).toEqual([])
  })

  it('nicht bei aufgebrauchten, verschobenen oder abgeschalteten', () => {
    const t = at('2026-11-19T08:07:00Z')
    expect(reminderRun(data({ freezer: [fz({ count: 0, deleted: true })] }), emptyState(), t).messages).toEqual([])
    expect(reminderRun(data({ freezer: [fz({ remindAt: '2026-12-19' })] }), emptyState(), t).messages).toEqual([])
    const off = data({ freezer: [fz()], devices: [device('d-me', ME, { freezerReminder: false })] })
    expect(reminderRun(off, emptyState(), t).messages).toEqual([])
  })

  it('mehrere werden gebündelt', () => {
    const d = data({ freezer: [fz(), fz({ id: 'tk2', title: 'Suppe' })], devices: [device('d-me', ME)] })
    const run = reminderRun(d, emptyState(), at('2026-11-19T08:07:00Z'))
    expect(run.messages).toHaveLength(1)
    expect(run.messages[0].payload.body).toBe('2 Sachen liegen schon länger im Tiefkühlfach: Gulasch, Suppe')
  })
})


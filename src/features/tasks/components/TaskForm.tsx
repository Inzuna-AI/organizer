import { useState, type FormEvent } from 'react'
import type { ChecklistItem, Priority, Task } from '@/types/data'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SelectField, TextareaField } from '@/components/ui/Field'
import { TextField } from '@/components/ui/TextField'
import { PersonBadge, usePersons } from '@/features/persons'
import { useRooms } from '@/features/rooms'
import { berlinDateString } from '@/lib/dates'
import { buildRule, parseRule } from '@/lib/recurrence'
import { ChecklistEditor } from '@/components/ui/ChecklistEditor'
import { RecurrenceEditor, type RecurrenceValue } from '@/components/ui/RecurrenceEditor'
import { ReminderField } from '@/components/ui/ReminderField'
import { normalizeFixedReminders } from '@/lib/reminders'
import {
  afterCompletionStart,
  DEFAULT_PERIOD_REMINDERS,
  isOngoing,
  isPeriodTask,
  normalizePeriodReminders,
  periodInterval,
  periodRule,
  periodStartOf,
} from '@/lib/periods'
import { useOccurrences } from '../store'
import { PeriodField, type PeriodValue } from './PeriodField'
import { PeriodReminderField } from './PeriodReminderField'
import {
  buildStartAt,
  DURATION_OPTIONS,
  formatDuration,
  PRIORITY_LABEL,
  taskDate,
  taskTime,
  type TaskInput,
} from '../utils'

interface Props {
  initial?: Task
  /** Vorbelegung für neue Aufgaben */
  defaults?: { date?: string; time?: string; assigneeIds?: string[]; period?: boolean }
  /**
   * Beim Bearbeiten eines einzelnen Termins: Datum/Uhrzeit im Formular sind die des Termins,
   * die Regel wird aber vom Serienstart aus gebaut.
   */
  seriesDate?: string
  submitLabel: string
  onSubmit: (input: TaskInput) => void
}

const PRIORITIES: Priority[] = ['low', 'medium', 'high']

/** Wann: festes Datum, Zeitraum („irgendwann diese Woche“), dauerhaft (ohne Frist) oder Inbox (noch ohne Datum) */
type Kind = 'day' | 'period' | 'ongoing' | 'inbox'

const KINDS: ReadonlyArray<{ key: Kind; label: string }> = [
  { key: 'day', label: '📅 Festes Datum' },
  { key: 'period', label: '🗓️ Zeitraum' },
  { key: 'ongoing', label: '∞ Dauerhaft' },
  { key: 'inbox', label: '📥 Inbox' },
]

function initialKind(initial: Task | undefined, defaults: Props['defaults']): Kind {
  if (initial) return isOngoing(initial) ? 'ongoing' : isPeriodTask(initial) ? 'period' : initial.startAt ? 'day' : 'inbox'
  return defaults?.period ? 'period' : defaults?.date ? 'day' : 'inbox'
}

export function TaskForm({ initial, defaults, seriesDate, submitLabel, onSubmit }: Props) {
  const rooms = useRooms()
  const persons = usePersons()

  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [roomId, setRoomId] = useState(initial?.roomId ?? '')
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? 'medium')
  const [date, setDate] = useState(initial ? (taskDate(initial) ?? '') : (defaults?.date ?? ''))
  const [time, setTime] = useState(initial ? (taskTime(initial) ?? '') : (defaults?.time ?? ''))
  const [duration, setDuration] = useState(initial?.durationMin ? String(initial.durationMin) : '')
  const [assigneeIds, setAssigneeIds] = useState<string[]>(initial?.assigneeIds ?? defaults?.assigneeIds ?? [])
  const [checklist, setChecklist] = useState<ChecklistItem[]>(initial?.checklist ?? [])
  const [recurrence, setRecurrence] = useState<RecurrenceValue>(() => ({
    spec:
      initial?.recurrenceRule && initial.startAt
        ? parseRule(initial.recurrenceRule, seriesDate ?? initial.startAt.slice(0, 10))
        : null,
    mode: initial?.recurrenceMode === 'after_completion' ? 'after_completion' : 'fixed',
    rotation: initial?.rotation ?? false,
  }))
  const [reminderTimes, setReminderTimes] = useState<string[]>(initial?.reminderTimes ?? [])
  // Zeitraum-Aufgaben: „zum Start“ / „kurz vor Ablauf“, bei neuen standardmäßig beide
  const [periodReminders, setPeriodReminders] = useState<string[]>(() =>
    initial && isPeriodTask(initial)
      ? (normalizePeriodReminders(initial.reminderTimes) ?? [])
      : DEFAULT_PERIOD_REMINDERS,
  )
  const [shopping, setShopping] = useState(!!initial?.shopping)
  const ruleDate = seriesDate ?? date
  const today = berlinDateString()
  const [kind, setKind] = useState<Kind>(() => initialKind(initial, defaults))
  const [period, setPeriod] = useState<PeriodValue>(() =>
    initial && isPeriodTask(initial)
      ? {
          unit: initial.period!,
          from: initial.startAt!.slice(0, 10),
          repeat: initial.recurrenceRule ? periodInterval(initial) : null,
          mode: initial.recurrenceRule && initial.recurrenceMode !== 'after_completion' ? 'calendar' : 'after_completion',
          rotation: initial.rotation,
        }
      : { unit: 'week', from: periodStartOf(today, 'week'), repeat: null, mode: 'after_completion', rotation: false },
  )

  // Kalender-Serie auf „ab Erledigung“ umstellen: ab der letzten Erledigung weiterrechnen
  const occurrences = useOccurrences()
  const afterFrom =
    initial && isPeriodTask(initial) && initial.recurrenceRule && initial.recurrenceMode !== 'after_completion'
      ? afterCompletionStart(initial, occurrences, today)
      : null

  function changeKind(k: Kind) {
    // „Festes Datum“ braucht eins: heute vorschlagen
    if (k === 'day' && !date) setDate(today)
    setKind(k)
  }

  function changeRecurrence(v: RecurrenceValue) {
    // Eine Serie braucht einen Starttermin
    if (v.spec && !date) setDate(berlinDateString())
    setRecurrence(v)
  }

  // Dauer-Optionen um einen eventuell abweichenden gespeicherten Wert ergänzen
  const durationOptions =
    DURATION_OPTIONS.includes(Number(duration)) || !duration
      ? DURATION_OPTIONS
      : [...DURATION_OPTIONS, Number(duration)].sort((a, b) => a - b)

  function toggleAssignee(id: string) {
    setAssigneeIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const common = {
      title: title.trim(),
      description: description.trim(),
      roomId: roomId || null,
      priority,
      durationMin: duration ? Number(duration) : null,
      assigneeIds,
      checklist: checklist.filter((i) => i.title.trim()).map((i) => ({ ...i, title: i.title.trim() })),
    }
    if (kind === 'ongoing') {
      onSubmit({
        ...common,
        startAt: null,
        allDay: false,
        period: null,
        ongoing: true,
        shopping: shopping || undefined,
        recurrenceRule: null,
        recurrenceMode: 'fixed',
        rotation: false,
        reminderTimes: undefined,
      })
      return
    }
    if (kind === 'period') {
      onSubmit({
        ...common,
        startAt: period.from,
        allDay: true,
        period: period.unit,
        ongoing: undefined,
        shopping: shopping || undefined,
        recurrenceRule: period.repeat ? periodRule(period.unit, period.repeat) : null,
        recurrenceMode: period.repeat ? period.mode : 'fixed',
        rotation: !!period.repeat && period.rotation && assigneeIds.length >= 2,
        reminderTimes: normalizePeriodReminders(periodReminders),
      })
      return
    }
    if (kind === 'inbox') {
      onSubmit({
        ...common,
        startAt: null,
        allDay: false,
        period: null,
        ongoing: undefined,
        shopping: undefined,
        recurrenceRule: null,
        recurrenceMode: 'fixed',
        rotation: false,
        // Bleiben gemerkt, bis die Aufgabe ein Datum bekommt
        reminderTimes: normalizeFixedReminders(reminderTimes),
      })
      return
    }
    const { startAt, allDay } = buildStartAt(date, time)
    onSubmit({
      ...common,
      period: null,
      ongoing: undefined,
      shopping: undefined,
      startAt,
      allDay,
      recurrenceRule: recurrence.spec && startAt ? buildRule(recurrence.spec, ruleDate || date, recurrence.mode) : null,
      recurrenceMode: recurrence.mode,
      rotation: recurrence.rotation && assigneeIds.length >= 2,
      reminderTimes: normalizeFixedReminders(reminderTimes),
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <div className="space-y-4">
          <TextField
            label="Titel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus={!initial}
            required
            placeholder="z. B. Bad putzen"
            enterKeyHint="done"
          />
          <TextareaField label="Beschreibung" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </Card>

      <Card>
        <div className="space-y-4">
          <div
            className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200 p-1 sm:grid-cols-4"
            role="group"
            aria-label="Wann"
          >
            {KINDS.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={kind === o.key}
                onClick={() => changeKind(o.key)}
                className={`min-h-10 rounded-lg text-sm font-medium ${kind === o.key ? 'bg-white shadow-sm' : 'text-slate-600'}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {kind === 'period' ? (
            <PeriodField
              value={period}
              onChange={setPeriod}
              today={today}
              canRotate={assigneeIds.length >= 2}
              afterFrom={afterFrom}
            />
          ) : kind === 'ongoing' ? (
            <p className="text-sm text-slate-500">
              Ohne Termin und ohne Frist. Steht immer ganz oben unter Aufgaben → Zeitraum und lässt sich dort für heute
              vornehmen. Abhaken gilt nur für den Tag, danach ist sie wieder offen.
            </p>
          ) : kind === 'inbox' ? (
            <p className="text-sm text-slate-500">
              Aufgabe ohne Datum. Sie wartet unter Aufgaben → Inbox, bis du ihr ein Datum gibst oder sie erledigst.
              {initial?.recurrenceRule && ' Die Wiederholung wird beim Speichern entfernt.'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
                <TextField
                  label="Datum"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
                <TextField
                  label="Uhrzeit"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  disabled={!date}
                />
              </div>
              <p className="-mt-2 text-xs text-slate-500">
                {date ? (time ? '' : 'Ohne Uhrzeit = ganztägig.') : 'Noch kein Datum? Dann oben „Inbox“ wählen.'}
              </p>
            </>
          )}
          <SelectField label="Dauer" value={duration} onChange={(e) => setDuration(e.target.value)}>
            <option value="">–</option>
            {durationOptions.map((m) => (
              <option key={m} value={m}>
                {formatDuration(m)}
              </option>
            ))}
          </SelectField>
          {kind === 'day' ? (
            <ReminderField value={reminderTimes} onChange={setReminderTimes} disabled={!date} />
          ) : kind === 'period' ? (
            <PeriodReminderField value={periodReminders} onChange={setPeriodReminders} />
          ) : null}
          {(kind === 'ongoing' || kind === 'period') && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={shopping}
                onChange={(e) => setShopping(e.target.checked)}
                className="mt-0.5 size-6 shrink-0 accent-brand-700"
              />
              <span>
                <span className="block text-sm font-medium text-slate-700">🛒 Das ist ein Einkauf</span>
                <span className="block text-xs text-slate-500">
                  Beim Vornehmen für heute wählst du aus, welche Einkaufslisten dran sind.
                </span>
              </span>
            </label>
          )}
        </div>
      </Card>

      {kind === 'day' && (
        <Card>
          <RecurrenceEditor
            value={recurrence}
            onChange={changeRecurrence}
            date={ruleDate || today}
            canRotate={assigneeIds.length >= 2}
          />
        </Card>
      )}

      <Card>
        <div className="space-y-4">
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">Raum</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRoomId('')}
                aria-pressed={!roomId}
                className={`min-h-10 rounded-full border px-3 text-sm ${!roomId ? 'border-brand-700 bg-brand-50' : 'border-slate-300'}`}
              >
                Kein Raum
              </button>
              {rooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoomId(r.id)}
                  aria-pressed={roomId === r.id}
                  className="min-h-10 rounded-full border-2 px-3 text-sm"
                  style={{
                    borderColor: r.color,
                    backgroundColor: roomId === r.id ? `${r.color}33` : undefined,
                    fontWeight: roomId === r.id ? 600 : undefined,
                  }}
                >
                  {r.icon} {r.name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">Zuständig</legend>
            <div className="flex flex-wrap gap-2">
              {persons.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleAssignee(p.id)}
                  aria-pressed={assigneeIds.includes(p.id)}
                  className={`flex min-h-10 items-center gap-2 rounded-full border-2 pr-3 pl-1 text-sm ${
                    assigneeIds.includes(p.id) ? 'border-brand-700 bg-brand-50' : 'border-slate-200'
                  }`}
                >
                  <PersonBadge person={p} />
                  {p.name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">Priorität</legend>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  aria-pressed={priority === p}
                  className={`min-h-10 rounded-xl border text-sm ${
                    priority === p
                      ? p === 'high'
                        ? 'border-red-600 bg-red-50 font-semibold text-red-700'
                        : 'border-brand-700 bg-brand-50 font-semibold'
                      : 'border-slate-300'
                  }`}
                >
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </Card>

      <Card>
        <ChecklistEditor items={checklist} onChange={setChecklist} />
      </Card>

      <Button type="submit" block disabled={!title.trim()}>
        {submitLabel}
      </Button>
    </form>
  )
}

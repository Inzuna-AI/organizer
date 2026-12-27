import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin, { type DateClickArg, type EventReceiveArg } from '@fullcalendar/interaction'
import deLocale from '@fullcalendar/core/locales/de'
import type { DatesSetArg, DayHeaderContentArg, EventClickArg, EventDropArg } from '@fullcalendar/core'
import type { EventResizeDoneArg } from '@fullcalendar/interaction'
import { loadPref, savePref } from '@/lib/storage'
import { addDays } from '@/lib/dates'
import { holidayOn, holidaysBetween } from '@/lib/holidays'
import { usePersonMap, usePersons } from '@/features/persons'
import { useRoomMap } from '@/features/rooms'
import { ChoiceDialog } from '@/components/ui/ChoiceDialog'
import { FabChoice } from '@/components/ui/FabChoice'
import { useMouse, useWide } from '@/components/layout/useWide'
import { isInbox, taskActions, useAllTasks, useOccurrences, type TaskInstance } from '@/features/tasks'
import { eventActions, useEventsBetween } from '@/features/events'
import { EventContent } from './components/EventContent'
import { InboxStrip } from './components/InboxStrip'
import {
  drillDown,
  eventColor,
  eventsToCalendar,
  holidaysToCalendar,
  moveChange,
  scrollTimeBefore,
  tasksToEvents,
  toLocalString,
  type CalendarEntry,
  type CalendarView,
  type ColorMode,
} from './utils'
import { useSwipe } from './useSwipe'
import './calendar.css'

const VIEWS: Array<{ key: CalendarView; label: string }> = [
  { key: 'dayGridMonth', label: 'Monat' },
  { key: 'timeGridWeek', label: 'Woche' },
  { key: 'timeGridDay', label: 'Tag' },
]

const COLOR_MODES: Array<{ key: ColorMode; label: string }> = [
  { key: 'room', label: 'Raum' },
  { key: 'person', label: 'Person' },
]

const CLICK_HINT: Record<CalendarView, string> = {
  dayGridMonth: 'auf einen Tag öffnet die Woche.',
  timeGridWeek: 'auf einen Tag öffnet die Tagesansicht.',
  timeGridDay: 'auf einen freien Platz legt einen Termin oder eine Aufgabe zu dieser Uhrzeit an.',
}

type Scope = 'one' | 'series'

interface PendingMove {
  kind: 'task' | 'event'
  id: string
  date: string
  startAt: string
  revert: () => void
}

type NewKind = 'event' | 'task'

const LONG_PRESS_MS = 350
// Woche/Tag öffnen bei 15 Uhr (der Nachmittag ist meist der relevante Teil)
const SCROLL_TIME = '15:00:00'

export function CalendarPage() {
  const navigate = useNavigate()
  // Angezeigtes Datum steht in der URL (?datum=), damit „Zurück“ aus einem Eintrag wieder dorthin führt
  const [params, setParams] = useSearchParams()
  const [initialDate] = useState(() => {
    const d = params.get('datum')
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined
  })
  const calRef = useRef<FullCalendar>(null)
  const tasks = useAllTasks()
  const occurrences = useOccurrences()
  const rooms = useRoomMap()
  const persons = usePersonMap()

  const [view, setViewState] = useState<CalendarView>(() => loadPref('calendarView', 'timeGridWeek'))
  const [mode, setModeState] = useState<ColorMode>(() => loadPref('calendarColor', 'room'))
  const [title, setTitle] = useState('')
  const [range, setRange] = useState<{ from: string; to: string } | null>(null)
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null)
  /** Angetippter freier Platz: Termin oder Aufgabe anlegen? */
  const [pendingNew, setPendingNew] = useState<URLSearchParams | null>(null)
  const personList = usePersons()
  // PC: Inbox als Spalte rechts, Kalender höher, Hinweise für die Maus
  const wide = useWide()
  const mouse = useMouse()

  const ctx = useMemo(() => ({ mode, rooms, persons }), [mode, rooms, persons])
  const calEvents = useEventsBetween(range?.from ?? '', range?.to ?? '')
  const events = useMemo<CalendarEntry[]>(
    () =>
      range
        ? [
            ...holidaysToCalendar(holidaysBetween(range.from, range.to)),
            ...eventsToCalendar(calEvents, personList),
            ...tasksToEvents(tasks, ctx, { occurrences, ...range }),
          ]
        : [],
    [tasks, ctx, occurrences, range, calEvents, personList],
  )
  const inbox = useMemo(() => tasks.filter((t) => !t.deleted && t.status === 'open' && isInbox(t)), [tasks])

  const api = () => calRef.current?.getApi()

  // Wischen blättert wie ‹ ›; der neue Zeitraum gleitet kurz aus der Wischrichtung herein
  const swipeRef = useRef<HTMLDivElement>(null)
  const swipe = useSwipe(swipeRef, (dir) => {
    if (dir === 1) api()?.next()
    else api()?.prev()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    swipeRef.current?.animate(
      [
        { transform: `translateX(${dir * 48}px)`, opacity: 0.3 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 200, easing: 'ease-out' },
    )
  })

  function setView(v: CalendarView, date?: Date, scrollTime = SCROLL_TIME) {
    setViewState(v)
    savePref('calendarView', v)
    api()?.changeView(v, date)
    // Nach dem Wechsel aus der Monatsansicht (Höhe „auto“) sonst bei 0 Uhr
    requestAnimationFrame(() => api()?.scrollToTime(scrollTime))
  }

  function setMode(m: ColorMode) {
    setModeState(m)
    savePref('calendarColor', m)
  }

  function onDatesSet(arg: DatesSetArg) {
    setTitle(arg.view.title)
    const from = toLocalString(arg.start, true)
    const to = toLocalString(new Date(arg.end.getTime() - 1), true)
    setRange((r) => (r?.from === from && r.to === to ? r : { from, to }))
    // Zeitraum mit heute: kein Datum in der URL; sonst das aktuelle Datum der Ansicht merken
    const now = Date.now()
    const showsToday = arg.start.getTime() <= now && now < arg.end.getTime()
    const date = showsToday ? null : toLocalString(arg.view.calendar.getDate(), true)
    if (date !== params.get('datum')) {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (date) next.set('datum', date)
          else next.delete('datum')
          return next
        },
        { replace: true },
      )
    }
  }

  /** Monat → Woche → Tag, erst in der Tagesansicht wird zur angeklickten Uhrzeit angelegt */
  function onDateClick(arg: DateClickArg) {
    const deeper = drillDown(view)
    if (deeper) return setView(deeper, arg.date, arg.allDay ? undefined : scrollTimeBefore(arg.date))
    const date = toLocalString(arg.date, true)
    const q = new URLSearchParams({ datum: date })
    if (!arg.allDay) q.set('uhrzeit', toLocalString(arg.date, false).slice(11))
    setPendingNew(q)
  }

  function onNewKind(kind: NewKind | null) {
    const q = pendingNew
    setPendingNew(null)
    if (kind && q) navigate(`/${kind === 'event' ? 'termine' : 'aufgaben'}/neu?${q}`)
  }

  function onEventClick(arg: EventClickArg) {
    arg.jsEvent.preventDefault()
    const p = arg.event.extendedProps as CalendarEntry['extendedProps']
    if (p.kind === 'holiday') return
    if (p.kind === 'event') {
      navigate(p.date ? `/termine/${p.eventId}?datum=${p.date}` : `/termine/${p.eventId}`)
      return
    }
    navigate(p.occurrenceDate ? `/aufgaben/${p.taskId}?datum=${p.occurrenceDate}` : `/aufgaben/${p.taskId}`)
  }

  /** Neues Ende eines Termins aus FullCalendar (ganztägig: Ende exklusiv → letzter Tag) */
  function eventEnd(end: Date | null, allDay: boolean): string | null {
    if (!end) return null
    return allDay ? addDays(toLocalString(end, true), -1) : toLocalString(end, false)
  }

  function onEventDrop(arg: EventDropArg) {
    if (!arg.event.start) return arg.revert()
    const p = arg.event.extendedProps as CalendarEntry['extendedProps']
    if (p.kind === 'holiday') return arg.revert()
    const change = moveChange(arg.event.start, arg.event.allDay, arg.event.end)
    if (p.kind === 'event') {
      if (p.date) {
        setPendingMove({
          kind: 'event',
          id: p.eventId,
          date: p.date,
          startAt: change.startAt,
          revert: arg.revert,
        })
        return
      }
      // Wechsel ganztägig ↔ Uhrzeit: Standardlänge; sonst Länge behalten
      eventActions.move(p.eventId, change.startAt)
      return
    }
    if (p.fixedSeries && p.occurrenceDate) {
      setPendingMove({
        kind: 'task',
        id: p.taskId,
        date: p.occurrenceDate,
        startAt: change.startAt,
        revert: arg.revert,
      })
      return
    }
    taskActions.save(p.taskId, change)
  }

  function onScope(scope: Scope | null) {
    const m = pendingMove
    setPendingMove(null)
    if (!m) return
    if (!scope) return m.revert()
    if (m.kind === 'event') {
      if (scope === 'one') eventActions.moveInstance(m.id, m.date, m.startAt)
      else eventActions.moveSeries(m.id, m.date, m.startAt)
      return
    }
    if (scope === 'one') taskActions.saveInstance(m.id, m.date, { startAt: m.startAt })
    else taskActions.moveSeries(m.id, m.date, m.startAt)
  }

  function onEventResize(arg: EventResizeDoneArg) {
    if (!arg.event.start) return arg.revert()
    const p = arg.event.extendedProps as CalendarEntry['extendedProps']
    if (p.kind === 'holiday') return arg.revert()
    if (p.kind === 'event') {
      const start = toLocalString(arg.event.start, arg.event.allDay)
      eventActions.move(p.eventId, start, eventEnd(arg.event.end, arg.event.allDay))
      return
    }
    taskActions.save(p.taskId, moveChange(arg.event.start, arg.event.allDay, arg.event.end, true))
  }

  /** Aus der Inbox in den Kalender gezogen */
  function onEventReceive(arg: EventReceiveArg) {
    const taskId = arg.event.extendedProps.taskId as string | undefined
    const start = arg.event.start
    // Der Platzhalter wird entfernt; der echte Eintrag kommt aus dem Store
    arg.event.remove()
    if (taskId && start) taskActions.save(taskId, moveChange(start, arg.event.allDay, null))
  }

  const colorOf = (t: TaskInstance) => eventColor(t, ctx)

  return (
    <div className="organizer-calendar p-4 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-4 lg:px-4">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex">
            <NavButton label="Zurück" onClick={() => api()?.prev()}>
              ‹
            </NavButton>
            <NavButton label="Weiter" onClick={() => api()?.next()}>
              ›
            </NavButton>
          </div>
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h2>
          <button
            type="button"
            onClick={() => api()?.today()}
            className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium active:bg-slate-100"
          >
            Heute
          </button>
        </div>

        <div className="flex gap-2">
          <Segmented options={VIEWS} value={view} onChange={(v) => setView(v)} label="Ansicht" className="flex-1" />
          <Segmented options={COLOR_MODES} value={mode} onChange={setMode} label="Farbe nach" />
        </div>

        {!wide && <InboxStrip tasks={inbox} colorOf={colorOf} />}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div ref={swipeRef} className="cal-swipe" {...swipe.handlers}>
            <FullCalendar
              ref={calRef}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView={view}
              initialDate={initialDate}
              locale={deLocale}
              timeZone="local"
              firstDay={1}
              headerToolbar={false}
              height={view === 'dayGridMonth' ? 'auto' : wide ? 'max(32rem, calc(100dvh - 19rem))' : 'calc(100dvh - 22.5rem)'}
              events={events}
              eventContent={EventContent}
              eventDisplay="block"
              editable
              droppable
              longPressDelay={LONG_PRESS_MS}
              eventLongPressDelay={LONG_PRESS_MS}
              selectLongPressDelay={LONG_PRESS_MS}
              dayMaxEvents={wide ? 6 : 3}
              slotEventOverlap={false}
              nowIndicator
              scrollTime={SCROLL_TIME}
              slotDuration="00:30:00"
              snapDuration="00:15:00"
              defaultTimedEventDuration="00:30:00"
              allDayText="ganzt."
              dayHeaderContent={DayHeader}
              slotLabelFormat={{
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }}
              eventTimeFormat={{
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }}
              datesSet={onDatesSet}
              dateClick={onDateClick}
              // Datum im Monatsfeld bzw. Spaltenkopf der Woche: wie ein Klick auf den Tag
              navLinks
              navLinkDayClick={(date) => setView(drillDown(view) ?? view, date)}
              eventClick={onEventClick}
              eventDrop={onEventDrop}
              eventResize={onEventResize}
              eventReceive={onEventReceive}
              eventDragStart={swipe.cancel}
              eventResizeStart={swipe.cancel}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 rounded-[3px] bg-brand-700" aria-hidden="true" /> Termin
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 rounded-[3px] border border-l-4 border-brand-700 bg-brand-50" aria-hidden="true" /> ☐
            Aufgabe
          </span>
        </div>
        <p className="text-center text-xs text-slate-400">
          {mouse ? 'Klick' : 'Tippen'} {CLICK_HINT[view]}{' '}
          {mouse
            ? 'Einträge mit der Maus verschieben, am unteren Rand in der Länge ziehen.'
            : 'Wischen nach links oder rechts blättert. Zum Verschieben einen Eintrag lange drücken und ziehen.'}
        </p>
      </div>

      {wide && (
        <aside className="sticky top-[4.5rem]">
          <InboxStrip tasks={inbox} colorOf={colorOf} vertical />
        </aside>
      )}

      <FabChoice
        label="Neuer Termin oder neue Aufgabe"
        options={[
          { label: '📅 Termin', to: '/termine/neu' },
          { label: '☐ Aufgabe', to: '/aufgaben/neu' },
        ]}
      />

      <ChoiceDialog<NewKind>
        open={!!pendingNew}
        title="Was möchtest du anlegen?"
        choices={[
          { value: 'event', label: '📅 Termin' },
          { value: 'task', label: '☐ Aufgabe' },
        ]}
        onChoose={onNewKind}
      />

      <ChoiceDialog<Scope>
        open={!!pendingMove}
        title="Wiederkehrenden Eintrag verschieben"
        message="Nur diesen Termin verschieben oder die ganze Serie?"
        choices={[
          { value: 'one', label: 'Nur diesen Termin' },
          { value: 'series', label: 'Ganze Serie' },
        ]}
        onChoose={onScope}
      />
    </div>
  )
}

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** Spaltenkopf: Monat nur Wochentag, Woche/Tag zweizeilig „Mo / 16“ (Feiertag: Zahl in Feiertagsfarbe). */
function DayHeader(arg: DayHeaderContentArg) {
  const wd = WEEKDAYS[arg.date.getDay()]
  if (arg.view.type === 'dayGridMonth') return <span className="text-xs">{wd}</span>
  const holiday = holidayOn(toLocalString(arg.date, true))
  return (
    <span className="flex flex-col items-center leading-tight" title={holiday ? `Feiertag: ${holiday.name}` : undefined}>
      <span className="text-[11px] font-normal text-slate-500">{wd}</span>
      <span className={arg.isToday ? 'font-bold text-brand-700' : holiday ? 'cal-holiday-num font-semibold' : ''}>
        {arg.date.getDate()}
      </span>
    </span>
  )
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-full text-2xl text-slate-700 active:bg-slate-200"
    >
      {children}
    </button>
  )
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: Array<{ key: T; label: string }>
  value: T
  onChange: (v: T) => void
  label: string
  className?: string
}) {
  return (
    <div className={`flex rounded-xl bg-slate-200 p-1 text-sm ${className}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`min-h-9 flex-1 rounded-lg px-2 font-medium ${value === o.key ? 'bg-white shadow-sm' : 'text-slate-600'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

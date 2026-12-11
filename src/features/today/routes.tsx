import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { addDays, berlinDateString, formatLongDate } from '@/lib/dates'
import { holidayOn } from '@/lib/holidays'
import { loadPref, savePref } from '@/lib/storage'
import { FabChoice } from '@/components/ui/FabChoice'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { involves } from '@/lib/events'
import { useAppStore, useMe } from '@/store'
import { instanceKey, TaskItem, TaskSortChips, todayBuckets, useTaskInstances, useTaskSort } from '@/features/tasks'
import { EventItem, useEventsBetween } from '@/features/events'
import { useSharedPersonIds } from '@/features/persons'
import { MealsTodaySection } from '@/features/meals'
import { OrderSheet } from '@/components/ui/OrderSheet'
import { DEFAULT_ORDER, normalizeOrder, TODAY_SECTIONS, type TodaySection } from './utils'

const SECTION_LABEL = new Map(TODAY_SECTIONS.map((s) => [s.key, s.label]))

export function TodayPage() {
  const me = useMe()
  const meId = useAppStore((s) => s.device?.personId ?? null)
  const tasks = useTaskInstances()
  const shared = useSharedPersonIds()
  const [mineOnly, setMineState] = useState<boolean>(() => loadPref('todayMineOnly', false))
  const setMineOnly = (v: boolean) => {
    setMineState(v)
    savePref('todayMineOnly', v)
  }

  // Eingeklappte Abschnitte merkt sich das Gerät
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => loadPref('todayCollapsed', {}))
  const section = (key: string) => ({
    open: !collapsed[key],
    onToggle: () => {
      const next = { ...collapsed, [key]: !collapsed[key] }
      setCollapsed(next)
      savePref('todayCollapsed', next)
    },
  })

  // Reihenfolge der Abschnitte, ebenfalls pro Gerät
  const [order, setOrderState] = useState<TodaySection[]>(() => normalizeOrder(loadPref('todayOrder', null)))
  const setOrder = (o: TodaySection[]) => {
    setOrderState(o)
    savePref('todayOrder', o)
  }
  const [sorting, setSorting] = useState(false)

  // Sortierung der Aufgaben-Abschnitte, eigene Wahl für Heute
  const { sort, setSort, sortList } = useTaskSort('todaySort')

  const today = berlinDateString()
  const buckets = useMemo(
    () => todayBuckets(tasks, today, { mineOnly, meId, shared }, (iso) => berlinDateString(new Date(iso))),
    [tasks, today, mineOnly, meId, shared],
  )
  const b = {
    ...buckets,
    overdue: sortList(buckets.overdue),
    today: sortList(buckets.today),
    period: sortList(buckets.period),
    doneToday: sortList(buckets.doneToday),
  }
  const nothing = b.overdue.length === 0 && b.today.length === 0
  const allEvents = useEventsBetween(today, today)
  const events = useMemo(
    () => (mineOnly ? allEvents.filter((i) => involves(i.event, meId, shared)) : allEvents),
    [allEvents, mineOnly, meId, shared],
  )

  // Feiertag oder besonderer Tag (Advent, Heiligabend, Silvester) heute oder morgen
  const holidayToday = holidayOn(today)
  const holidayTomorrow = holidayToday ? null : holidayOn(addDays(today, 1))

  const sections: Record<TodaySection, ReactNode> = {
    events: events.length > 0 && (
      <CollapsibleSection title={`Termine heute (${events.length})`} {...section('events')}>
        <ul className="space-y-2">
          {events.map((i) => (
            <EventItem key={i.date ? `${i.event.id}:${i.date}` : i.event.id} instance={i} day={today} />
          ))}
        </ul>
      </CollapsibleSection>
    ),
    meal: <MealsTodaySection today={today} {...section('meal')} />,
    overdue: b.overdue.length > 0 && (
      <CollapsibleSection title={`Überfällig (${b.overdue.length})`} tone="text-red-600" {...section('overdue')}>
        <ul className="space-y-2">
          {b.overdue.map((t) => (
            <TaskItem key={instanceKey(t)} task={t} showDate />
          ))}
        </ul>
      </CollapsibleSection>
    ),
    today: (
      <CollapsibleSection title={`Aufgaben heute (${b.today.length})`} {...section('today')}>
        {b.today.length > 0 ? (
          <ul className="space-y-2">
            {b.today.map((t) => (
              <TaskItem key={instanceKey(t)} task={t} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            {nothing && b.doneToday.length > 0
              ? 'Alles erledigt für heute. 🎉'
              : events.length
                ? 'Keine Aufgaben für heute.'
                : 'Für heute steht nichts an.'}
          </p>
        )}
      </CollapsibleSection>
    ),
    period: b.period.length > 0 && (
      <CollapsibleSection
        title={`Im Zeitraum (${b.period.length})`}
        extra={
          <Link to="/aufgaben?ansicht=zeitraum" className="text-xs text-brand-700">
            Alle anzeigen
          </Link>
        }
        {...section('period')}
      >
        <ul className="space-y-2">
          {b.period.map((t) => (
            <TaskItem key={instanceKey(t)} task={t} />
          ))}
        </ul>
      </CollapsibleSection>
    ),
    links: (
      <div className="grid grid-cols-2 gap-2 text-sm">
        <Link
          to="/aufgaben?ansicht=inbox"
          className="flex min-h-12 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4"
        >
          <span>📥 Inbox</span>
          <span className="font-semibold">{b.inboxCount}</span>
        </Link>
        <Link
          to="/aufgaben"
          className="flex min-h-12 items-center justify-between rounded-2xl border border-slate-200 bg-white px-4"
        >
          <span>Morgen</span>
          <span className="font-semibold">{b.tomorrowCount}</span>
        </Link>
      </div>
    ),
    done: b.doneToday.length > 0 && (
      <CollapsibleSection title={`Erledigt heute (${b.doneToday.length})`} {...section('done')}>
        <ul className="space-y-2">
          {b.doneToday.map((t) => (
            <TaskItem key={instanceKey(t)} task={t} />
          ))}
        </ul>
      </CollapsibleSection>
    ),
  }

  const visible = order.filter((k) => !!sections[k])
  const leftCount = Math.ceil(visible.length / 2)

  return (
    <div className="space-y-5 p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{formatLongDate(new Date())}</p>
          <h2 className="text-2xl font-semibold">Hallo{me ? ` ${me.name}` : ''}!</h2>
        </div>
        <div className="flex rounded-xl bg-slate-200 p-1 text-sm" role="group" aria-label="Aufgaben anzeigen">
          {[
            { v: true, label: 'Meine' },
            { v: false, label: 'Alle' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={mineOnly === o.v}
              onClick={() => setMineOnly(o.v)}
              className={`min-h-9 rounded-lg px-3 font-medium ${mineOnly === o.v ? 'bg-white shadow-sm' : 'text-slate-600'}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {(holidayToday || holidayTomorrow) && (
        <p
          role="note"
          className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <span aria-hidden="true">🎉</span>
          <span>
            {holidayToday ? 'Heute' : 'Morgen'}: <strong>{(holidayToday ?? holidayTomorrow)!.name}</strong>
          </span>
        </p>
      )}

      {/* Handy: alle untereinander. PC: zwei Spalten, die erste Hälfte der Reihenfolge links */}
      <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        {[visible.slice(0, leftCount), visible.slice(leftCount)].map((col, i) => (
          <div key={i} className="space-y-5">
            {col.map((k) => (
              <Fragment key={k}>{sections[k]}</Fragment>
            ))}
          </div>
        ))}
      </div>

      <TaskSortChips value={sort} onChange={setSort} />

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setSorting(true)}
          className="min-h-11 rounded-xl px-4 text-sm text-slate-500 active:bg-slate-100"
        >
          ⇅ Reihenfolge anpassen
        </button>
      </div>

      <OrderSheet
        open={sorting}
        title="Reihenfolge anpassen"
        hint="Gilt nur auf diesem Gerät. Leere Abschnitte werden in „Heute“ ausgeblendet."
        items={order.map((key) => ({ key, label: SECTION_LABEL.get(key)! }))}
        defaultOrder={DEFAULT_ORDER}
        onChange={setOrder}
        onClose={() => setSorting(false)}
      />

      <FabChoice
        label="Neuer Termin oder neue Aufgabe für heute"
        options={[
          { label: '📅 Termin', to: `/termine/neu?datum=${today}` },
          { label: '☐ Aufgabe', to: `/aufgaben/neu?datum=${today}` },
        ]}
      />
    </div>
  )
}

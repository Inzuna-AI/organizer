import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useMouse } from '@/components/layout/useWide'
import { useAppStore } from '@/store'
import { berlinDateString, formatDay } from '@/lib/dates'
import { PersonBadge, usePersonMap } from '@/features/persons'
import { useRoomMap } from '@/features/rooms'
import { TripListsDialog, useShoppingLists } from '@/features/shopping'
import { taskActions } from '../store'
import { describePeriodRepeat, isOngoing, periodInterval, periodLabel, untilLabel } from '@/lib/periods'
import {
  canPlanToday,
  checklistProgress,
  formatDuration,
  isOverdue,
  plannedToday,
  taskDate,
  taskLink,
  taskPeriod,
  taskTime,
  tripListIds,
  type TaskInstance,
} from '../utils'
import { TripRow } from './TripRow'
import { useTripCheck } from './useTripCheck'

/** So weit nach rechts wischen, um eine Zeitraum- oder Daueraufgabe für heute vorzunehmen (bzw. zurückzunehmen) */
const SWIPE_PX = 90

interface Props {
  task: TaskInstance
  /** Datum anzeigen (z. B. in der Heute-Ansicht bei überfälligen) */
  showDate?: boolean
}

export function TaskItem({ task, showDate = false }: Props) {
  const rooms = useRoomMap()
  const persons = usePersonMap()
  const room = task.roomId ? rooms.get(task.roomId) : undefined
  const done = task.status === 'done'
  const today = berlinDateString()
  const overdue = isOverdue(task, today)
  const date = taskDate(task)
  const time = taskTime(task)
  const progress = checklistProgress(task.checklist)
  const period = taskPeriod(task)

  const meId = useAppStore((s) => s.device?.personId ?? null)
  const mouse = useMouse()
  const canPlan = canPlanToday(task, today)
  const planned = plannedToday(task, today)
  const plannedBy = planned && task.plannedFor?.personId !== meId ? persons.get(task.plannedFor?.personId ?? '') : undefined
  // Einkauf: beim Vornehmen erst fragen, welche Einkaufslisten heute dran sind
  const hasLists = useShoppingLists().length > 0
  const trip = hasLists ? tripListIds(task, today) : null
  const [choosingLists, setChoosingLists] = useState(false)
  const tripCheck = useTripCheck(trip ?? [])
  const togglePlanned = () => {
    if (!planned && task.shopping && hasLists) setChoosingLists(true)
    else taskActions.setPlannedToday(task, !planned)
  }
  function chooseLists(listIds: string[]) {
    setChoosingLists(false)
    if (planned) taskActions.setTripLists(task.id, listIds)
    else taskActions.setPlannedToday(task, true, listIds)
  }

  // Wischen nach rechts (nur Zeitraum- und Daueraufgaben, nicht mit der Maus): für heute vornehmen bzw. zurücknehmen
  const swipe = canPlan && !mouse
  const x = useMotionValue(0)
  const bgOpacity = useTransform(x, [0, 20, SWIPE_PX], [0, 0.4, 1])
  const swiped = useRef(false)
  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x > SWIPE_PX || info.velocity.x > 600) togglePlanned()
    setTimeout(() => (swiped.current = false), 50)
  }

  return (
    <li className="@container relative overflow-hidden rounded-2xl">
      {swipe && (
        <motion.div
          aria-hidden="true"
          style={{ opacity: bgOpacity }}
          className="absolute inset-0 flex items-center bg-brand-700 pl-5 text-sm font-medium text-white"
        >
          {planned ? 'Nicht mehr heute' : '📌 Heute vornehmen'}
        </motion.div>
      )}
      <motion.div
        drag={swipe ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.8 }}
        dragSnapToOrigin
        onDragStart={() => (swiped.current = true)}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          if (swiped.current) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
        className={`relative flex items-stretch overflow-hidden rounded-2xl border bg-white ${
          overdue ? 'border-red-200' : 'border-slate-200'
        }`}
        style={{ x, touchAction: 'pan-y', ...(room ? { borderLeft: `5px solid ${room.color}` } : {}) }}
      >
        <button
          type="button"
          onClick={() => tripCheck.confirm(() => taskActions.toggle(task))}
          aria-label={done ? `„${task.title}“ wieder öffnen` : `„${task.title}“ erledigen`}
          aria-pressed={done}
          className="flex w-14 shrink-0 items-center justify-center active:bg-slate-50"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${
              done ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-400'
            }`}
          >
            {done && (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true">
                <path d="M5 12l5 5 9-10" />
              </svg>
            )}
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <Link to={taskLink(task)} className="block py-3 pr-3">
            <div className="flex items-start gap-2">
              <p className={`min-w-0 flex-1 font-medium ${done ? 'text-slate-400 line-through' : ''}`}>
                {task.priority === 'high' && !done && (
                  <span className="mr-1 font-bold text-red-600" aria-label="Hohe Priorität">
                    !
                  </span>
                )}
                {task.title}
              </p>
              {room && (
                // Raum rechts neben den Personen: breite Zeilen mit Namen, schmale (Handy, Kacheln in Heute) nur das
                // Symbol (Name steht dort in der Zeile darunter)
                <span className="flex h-7 shrink-0 items-center gap-1.5 text-xs text-slate-600" title={room.name}>
                  <span className="hidden max-w-40 truncate @xl:inline">{room.name}</span>
                  <span aria-hidden="true" className="text-base leading-none">
                    {room.icon}
                  </span>
                </span>
              )}
              {task.assigneeIds.length > 0 && (
                <span className="flex shrink-0 -space-x-1">
                  {task.assigneeIds.map((id) => {
                    const p = persons.get(id)
                    return p ? <PersonBadge key={id} person={p} /> : null
                  })}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              {period ? (
                <span className={overdue ? 'font-medium text-red-600' : ''}>
                  {showDate ? `${periodLabel(period, task.period ?? 'week', today)} · ` : ''}
                  {period.from > today ? `ab ${formatDay(period.from, today)}` : untilLabel(period.to, today)}
                </span>
              ) : (
                (showDate || overdue) &&
                date && <span className={overdue ? 'font-medium text-red-600' : ''}>{formatDay(date, today)}</span>
              )}
              {isOngoing(task) && (
                <span>
                  ∞ Dauerhaft
                  {done && task.occurrenceDate ? ` · ${formatDay(task.occurrenceDate, today)}` : ''}
                </span>
              )}
              {planned && (
                <span className="font-medium text-brand-700">📌 {plannedBy ? `${plannedBy.name}: heute` : 'Heute vorgenommen'}</span>
              )}
              {time && <span>{time} Uhr</span>}
              {task.recurrenceRule && (
                <span title="Wiederkehrend">
                  <span aria-label="Wiederkehrend">↻</span>
                  {period ? ` ${describePeriodRepeat(task.period ?? 'week', periodInterval(task), task.recurrenceMode)}` : ''}
                  {task.moved ? ' verschoben' : ''}
                </span>
              )}
              {task.durationMin ? <span>{formatDuration(task.durationMin)}</span> : null}
              {room && <span className="text-slate-600 @xl:hidden">{room.name}</span>}
              {progress.total > 0 && (
                <span>
                  ☑ {progress.done}/{progress.total}
                </span>
              )}
            </div>
          </Link>
          {trip && <TripRow listIds={trip} onEdit={() => setChoosingLists(true)} />}
        </div>
        {canPlan && mouse && (
          <button
            type="button"
            onClick={togglePlanned}
            aria-pressed={planned}
            aria-label={planned ? `„${task.title}“ nicht mehr für heute vornehmen` : `„${task.title}“ für heute vornehmen`}
            title={planned ? 'Nicht mehr heute' : 'Für heute vornehmen'}
            className={`flex w-12 shrink-0 items-center justify-center text-base active:bg-slate-50 ${
              planned ? '' : 'opacity-40 grayscale'
            }`}
          >
            📌
          </button>
        )}
      </motion.div>
      {choosingLists && (
        <TripListsDialog
          selected={trip ?? []}
          submitLabel={planned ? 'Übernehmen' : 'Heute vornehmen'}
          onSubmit={chooseLists}
          onClose={() => setChoosingLists(false)}
        />
      )}
      {tripCheck.dialog}
    </li>
  )
}

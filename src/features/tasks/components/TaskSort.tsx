import { useMemo, useState } from 'react'
import { loadPref, savePref } from '@/lib/storage'
import { Chip } from '@/components/ui/Chip'
import { usePersons } from '@/features/persons'
import { useRooms } from '@/features/rooms'
import { applySort, TASK_SORTS, type TaskSort } from '../utils'

/**
 * Gewählte Sortierung (pro Gerät unter `prefKey`) und eine Funktion, die eine Liste danach ordnet.
 * Genutzt von der Aufgabenliste (`taskSort`) und Heute (`todaySort`).
 */
export function useTaskSort(prefKey: string) {
  const rooms = useRooms()
  const persons = usePersons()
  const [sort, setSortState] = useState<TaskSort>(() => loadPref(prefKey, 'standard'))
  const setSort = (s: TaskSort) => {
    setSortState(s)
    savePref(prefKey, s)
  }
  const ctx = useMemo(
    () => ({
      roomOrder: new Map(rooms.map((r, i) => [r.id, i])),
      personOrder: new Map(persons.map((p, i) => [p.id, i])),
    }),
    [rooms, persons],
  )
  const sortList = <T extends Parameters<typeof applySort>[0][number]>(list: T[]): T[] => applySort(list, sort, ctx)
  return { sort, setSort, sortList }
}

export function TaskSortChips({ value, onChange }: { value: TaskSort; onChange: (s: TaskSort) => void }) {
  return (
    <div
      className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
      role="group"
      aria-label="Sortierung"
    >
      <span className="shrink-0 text-xs font-medium text-slate-500">Sortieren</span>
      {TASK_SORTS.map((s) => (
        <Chip key={s.key} active={value === s.key} onClick={() => onChange(s.key)}>
          {s.label}
        </Chip>
      ))}
    </div>
  )
}

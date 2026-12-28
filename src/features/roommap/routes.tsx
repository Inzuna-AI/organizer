import { useMemo, useState } from 'react'
import { Tabs } from '@/components/ui/Tabs'
import { berlinDateString } from '@/lib/dates'
import { loadPref, savePref } from '@/lib/storage'
import { useRooms } from '@/features/rooms'
import { useTaskInstances } from '@/features/tasks'
import { MindMap } from './components/MindMap'
import { buildBranches, currentTasks, isActive, type MapView } from './utils'

/** Wohnungsübersicht: Mindmap Wohnung → Räume → Aufgaben, nur zum Ansehen */
export function RoomMapPage() {
  const rooms = useRooms()
  const instances = useTaskInstances()
  const today = berlinDateString()
  const [view, setView] = useState<MapView>(() => loadPref<MapView>('wohnungAnsicht', 'active'))
  const [showDue, setShowDue] = useState(() => loadPref('wohnungFaelligkeit', true))

  const branches = useMemo(
    () =>
      buildBranches(rooms, currentTasks(instances)).map((b) => ({
        ...b,
        // Anzahl aller Aufgaben: Danach richtet sich die Anordnung, damit beim Umschalten jeder Raum an seinem Platz bleibt
        count: b.tasks.length,
        tasks: view === 'all' ? b.tasks : b.tasks.filter((t) => isActive(t, today)),
      })),
    [rooms, instances, view, today],
  )

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-6">
        <div className="lg:w-96">
          <Tabs
            value={view}
            options={[
              { value: 'active', label: 'Aktive Aufgaben' },
              { value: 'all', label: 'Alle Aufgaben' },
            ]}
            onChange={(v) => {
              setView(v)
              savePref('wohnungAnsicht', v)
            }}
            label="Welche Aufgaben anzeigen"
          />
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={showDue}
            onChange={(e) => {
              setShowDue(e.target.checked)
              savePref('wohnungFaelligkeit', e.target.checked)
            }}
            className="h-5 w-5 accent-brand-700"
          />
          Fälligkeiten und Intervalle anzeigen
        </label>
      </div>
      <MindMap branches={branches} showDue={showDue} today={today} />
    </div>
  )
}

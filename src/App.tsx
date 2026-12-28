import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router'
import { BottomNav, SideNav } from '@/components/layout/BottomNav'
import { Header } from '@/components/layout/Header'
import { useGoBack } from '@/components/layout/useGoBack'
import { useScrollPosition } from '@/components/layout/useScrollPosition'
import { Tabs } from '@/components/ui/Tabs'
import { useAppStore } from '@/store'
import { SetupPage } from '@/features/setup'
import { SettingsPage } from '@/features/settings'
import { TodayPage } from '@/features/today'
import { EditTaskPage, NewTaskPage, TasksPage, TaskUndo } from '@/features/tasks'
import { EditEventPage, NewEventPage } from '@/features/events'
// Kalender (FullCalendar) erst beim Öffnen laden, damit der Start schnell bleibt
const CalendarPage = lazy(() => import('@/features/calendar').then((m) => ({ default: m.CalendarPage })))
import { ShoppingPage } from '@/features/shopping'
import { NoteEditPage, NotesPage } from '@/features/notes'
import { FreezerEditPage, MealDayPage, MealShoppingPage, MealsPage, RecipeEditPage } from '@/features/meals'
import { TimetableView } from '@/features/timetable'
import { RoomsPage } from '@/features/rooms'
import { RoomMapPage } from '@/features/roommap'
import { PersonsPage } from '@/features/persons'
import { SearchPage } from '@/features/search'
import { NotificationsPage, notificationActions, useAppBadge } from '@/features/notifications'
import { listenForNavigation } from '@/lib/push'

// Tipp auf eine Benachrichtigung, während die App offen ist
listenForNavigation()

const TITLES: Record<string, string> = {
  '/': 'Heute',
  '/kalender': 'Kalender',
  '/aufgaben': 'Aufgaben',
  '/aufgaben/neu': 'Neue Aufgabe',
  '/termine/neu': 'Neuer Termin',
  '/einkauf': 'Einkauf',
  '/notizen': 'Notizen',
  '/notizen/neu': 'Neue Notiz',
  '/essen': 'Essen',
  '/essen/gerichte/neu': 'Neues Gericht',
  '/essen/einkaufen': 'Zutaten einkaufen',
  '/essen/tk/neu': 'Tiefkühlfach',
  '/suche': 'Suche',
  '/einstellungen': 'Einstellungen',
  '/einstellungen/raeume': 'Räume',
  '/einstellungen/wohnung': 'Wohnung',
  '/einstellungen/personen': 'Personen',
  '/einstellungen/benachrichtigungen': 'Benachrichtigungen',
}

/** Übergeordnete Seite einer Unterseite, z. B. /aufgaben/123 → /aufgaben */
function parentOf(pathname: string): string | null {
  if (pathname === '/suche') return '/'
  // Termine haben keine eigene Liste, sie stehen im Kalender
  if (pathname.startsWith('/termine/')) return '/kalender'
  if (pathname.startsWith('/essen/tk/')) return '/essen?ansicht=tk'
  if (pathname.startsWith('/essen/')) return '/essen'
  const parts = pathname.split('/').filter(Boolean)
  return parts.length > 1 ? `/${parts.slice(0, -1).join('/')}` : null
}

/**
 * Breite des Inhalts: auf dem Handy immer schmal (max-w-xl), am PC je nach Seite.
 * Kalender, Heute (Kacheln) und Wohnungsübersicht nutzen die volle Breite, Übersichten mit Kacheln/Spalten viel, Formulare wenig.
 */
function pageWidth(pathname: string): string {
  if (pathname === '/kalender' || pathname === '/' || pathname === '/einstellungen/wohnung') return 'lg:max-w-none'
  if (pathname === '/notizen' || pathname === '/essen') return 'lg:max-w-6xl'
  if (pathname === '/aufgaben' || pathname === '/einkauf' || pathname === '/suche' || pathname.startsWith('/essen/tag/'))
    return 'lg:max-w-3xl'
  return 'lg:max-w-2xl'
}

/** Kalender mit zwei Reitern: Kalender (FullCalendar, erst bei Bedarf geladen) und Stundenplan */
function CalendarSection() {
  const [params, setParams] = useSearchParams()
  const view = params.get('ansicht') === 'stundenplan' ? 'timetable' : 'calendar'
  return (
    <>
      <div className="px-4 pt-4">
        <Tabs
          value={view}
          options={[
            { value: 'calendar', label: '📅 Kalender' },
            { value: 'timetable', label: '🕗 Stundenplan' },
          ]}
          onChange={(v) => setParams(v === 'timetable' ? { ansicht: 'stundenplan' } : {}, { replace: true })}
        />
      </div>
      {view === 'calendar' ? (
        <Suspense fallback={<p className="p-8 text-center text-sm text-slate-500">Kalender wird geladen …</p>}>
          <CalendarPage />
        </Suspense>
      ) : (
        <div className="p-4">
          <TimetableView />
        </div>
      )}
    </>
  )
}

function Shell() {
  const sync = useAppStore((s) => s.sync)
  const syncNow = useAppStore((s) => s.syncNow)
  const { pathname } = useLocation()
  const parent = parentOf(pathname)
  const goBack = useGoBack(parent ?? '/')
  const navigate = useNavigate()
  const device = useAppStore((s) => s.device)
  const hasData = useAppStore((s) => !!s.data)
  // Push-Eintrag dieses Geräts aktuell halten (Person, Name, erneuerte Anmeldung)
  useEffect(() => {
    if (hasData) void notificationActions.refresh()
  }, [device, hasData])
  useAppBadge()
  useScrollPosition()
  const title = TITLES[pathname] ?? (pathname.startsWith('/aufgaben/') ? 'Aufgabe' : pathname.startsWith('/termine/') ? 'Termin' : pathname.startsWith('/notizen/') ? 'Notiz' : pathname.startsWith('/essen/gerichte/') ? 'Rezept' : pathname.startsWith('/essen/tag/') ? 'Mittagessen' : pathname.startsWith('/essen/tk/') ? 'Tiefkühlfach' : 'Organizer')
  // Lupe auf den Hauptseiten, die Aufgaben, Termine oder Notizen zeigen
  const searchable = pathname === '/' || pathname === '/aufgaben' || pathname === '/kalender' || pathname === '/notizen' || pathname === '/essen'

  return (
    <div className="flex min-h-full flex-col lg:pl-56">
      <SideNav />
      <Header
        title={title}
        sync={sync}
        onRefresh={() => void syncNow()}
        onBack={parent ? goBack : undefined}
        onSearch={searchable ? () => navigate('/suche') : undefined}
        onSettings={() => navigate('/einstellungen')}
        settingsActive={pathname.startsWith('/einstellungen')}
      />
      {sync.status === 'readonly' && sync.error && (
        <div role="alert" className="bg-amber-100 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {sync.error}
        </div>
      )}
      <main className={`mx-auto w-full max-w-xl flex-1 pb-24 lg:px-4 lg:pb-12 ${pageWidth(pathname)}`}>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route
            path="/kalender"
            element={<CalendarSection />}
          />
          <Route path="/aufgaben" element={<TasksPage />} />
          <Route path="/aufgaben/neu" element={<NewTaskPage />} />
          <Route path="/aufgaben/:id" element={<EditTaskPage />} />
          <Route path="/termine/neu" element={<NewEventPage />} />
          <Route path="/termine/:id" element={<EditEventPage />} />
          <Route path="/einkauf" element={<ShoppingPage />} />
          <Route path="/notizen" element={<NotesPage />} />
          {/* „neu“ läuft über dieselbe Route, damit die Seite beim Anlegen nicht neu startet */}
          <Route path="/notizen/:id" element={<NoteEditPage />} />
          <Route path="/essen" element={<MealsPage />} />
          <Route path="/essen/tag/:date" element={<MealDayPage />} />
          <Route path="/essen/gerichte/:id" element={<RecipeEditPage />} />
          <Route path="/essen/einkaufen" element={<MealShoppingPage />} />
          <Route path="/essen/tk/:id" element={<FreezerEditPage />} />
          <Route path="/suche" element={<SearchPage />} />
          <Route path="/einstellungen" element={<SettingsPage />} />
          <Route path="/einstellungen/raeume" element={<RoomsPage />} />
          <Route path="/einstellungen/wohnung" element={<RoomMapPage />} />
          <Route path="/einstellungen/personen" element={<PersonsPage />} />
          <Route path="/einstellungen/benachrichtigungen" element={<NotificationsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TaskUndo />
      <BottomNav />
    </div>
  )
}

export default function App() {
  const phase = useAppStore((s) => s.phase)

  useEffect(() => {
    useAppStore.getState().init()
  }, [])

  if (phase === 'loading') return null
  if (phase === 'setup') return <SetupPage />
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}

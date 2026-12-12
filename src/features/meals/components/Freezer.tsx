// Tiefkühlfach: Übersicht (Reiter im Essensplaner), Eintrag bearbeiten, Bausteine für die Tagesplanung.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useNavigate, useParams } from 'react-router'
import type { FreezerItem, Meal } from '@/types/data'
import { berlinDateString, formatYmd } from '@/lib/dates'
import { freezerRemindDate } from '@/lib/freezer'
import { loadPref, savePref } from '@/lib/storage'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Fab } from '@/components/ui/Fab'
import { TextareaField } from '@/components/ui/Field'
import { TextField } from '@/components/ui/TextField'
import { useGoBack } from '@/components/layout/useGoBack'
import { freezerActions, mealActions, useFreezer, useFreezerItem, useRecipes, type FreezerDraft } from '../store'
import { ageLabel, countMeals, mealsVerb, dueFreezer, freezeId, freezerContents, mealsLabel, plannedFreezes } from '../freezer'

const FREEZER_PATH = '/essen?ansicht=tk'

/** − Zahl + für ganze Essen */
export function Stepper({
  value,
  onChange,
  min = 0,
  label,
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  label: string
}) {
  const btn =
    'flex size-11 items-center justify-center rounded-full border border-slate-300 bg-white text-xl text-slate-700 active:bg-slate-100 disabled:opacity-40'
  return (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label={label}>
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="Ein Essen weniger">
        −
      </button>
      <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} aria-label="Ein Essen mehr">
        +
      </button>
    </div>
  )
}

/** Hinweis mit „Rückgängig“, schwebt über der Navigation */
function UndoToast({ text, onUndo }: { text: string | null; onUndo: () => void }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="bottom-above-nav fixed right-4 left-4 z-30 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-slate-800 py-2 pr-2 pl-4 text-sm text-white shadow-lg lg:left-60 dark:bg-slate-200"
        >
          <span className="min-w-0 flex-1 truncate">{text}</span>
          <button
            type="button"
            onClick={onUndo}
            className="min-h-10 rounded-lg px-3 font-semibold text-brand-100 active:bg-slate-700 dark:text-teal-300 dark:active:bg-slate-300"
          >
            Rückgängig
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Reiter „🧊 Tiefkühlfach“ */
export function FreezerView() {
  const all = useFreezer()
  const today = berlinDateString()
  const contents = useMemo(() => freezerContents(all, today), [all, today])
  const due = useMemo(() => new Set(dueFreezer(all, today).map((f) => f.id)), [all, today])
  const planned = useMemo(() => plannedFreezes(all, today), [all, today])
  const [undo, setUndo] = useState<FreezerItem | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  function change(item: FreezerItem, delta: number) {
    freezerActions.change(item.id, delta)
    if (item.count + delta > 0) return
    // Letztes Essen genommen: Eintrag verschwindet, mit „Rückgängig“
    setUndo(item)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setUndo(null), 5000)
  }

  const dueItems = contents.filter((f) => due.has(f.id))
  const rest = contents.filter((f) => !due.has(f.id))

  return (
    <div className="space-y-4">
      {contents.length === 0 && planned.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Das Tiefkühlfach ist leer. Mit „+“ tragt ihr ein, was drin liegt. Beim Planen eines Mittagessens könnt ihr außerdem
          angeben, wie viele Essen ihr davon einfriert.
        </p>
      ) : (
        <p className="text-xs text-slate-500">
          {mealsLabel(countMeals(contents))} im Fach{contents.length > 1 ? ` · ${contents.length} Sorten` : ''}
        </p>
      )}

      {dueItems.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-300">⏰ Liegt schon länger drin</h3>
          <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0 xl:grid-cols-3">
            {dueItems.map((f) => (
              <FreezerRow key={f.id} item={f} today={today} due onChange={(d) => change(f, d)} />
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section className="space-y-2">
          {dueItems.length > 0 && <h3 className="text-sm font-semibold text-slate-500">Im Fach</h3>}
          <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0 xl:grid-cols-3">
            {rest.map((f) => (
              <FreezerRow key={f.id} item={f} today={today} onChange={(d) => change(f, d)} />
            ))}
          </ul>
        </section>
      )}

      {planned.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-500">Wird eingefroren</h3>
          <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0 xl:grid-cols-3">
            {planned.map((f) => (
              <li key={f.id}>
                <Link
                  to={`/essen/tag/${f.frozenAt}`}
                  className="flex min-h-14 items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-3 py-2 active:opacity-80"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words">{f.title}</span>
                    <span className="block text-xs text-slate-500">am {formatYmd(f.frozenAt)} aus dem Essensplan</span>
                  </span>
                  <span className="shrink-0 text-sm text-slate-500">{mealsLabel(f.count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Fab to="/essen/tk/neu" label="Ins Tiefkühlfach legen" />
      <UndoToast
        text={undo ? `„${undo.title}“ ist aufgebraucht` : null}
        onUndo={() => {
          if (undo) freezerActions.restore(undo)
          setUndo(null)
        }}
      />
    </div>
  )
}

function FreezerRow({ item, today, due = false, onChange }: { item: FreezerItem; today: string; due?: boolean; onChange: (delta: number) => void }) {
  return (
    <li
      className={`flex items-center gap-2 rounded-2xl border bg-white py-2 pr-2 pl-3 ${
        due ? 'border-amber-400 dark:border-amber-600' : 'border-slate-200'
      }`}
    >
      <Link to={`/essen/tk/${encodeURIComponent(item.id)}`} className="min-w-0 flex-1 py-1 active:opacity-70">
        <p className="font-medium break-words">🧊 {item.title}</p>
        <p className="text-xs text-slate-500">
          {formatYmd(item.frozenAt)} · {ageLabel(item.frozenAt, today)}
        </p>
        {item.note && <p className="text-xs whitespace-pre-line text-slate-500">{item.note}</p>}
        {due && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              freezerActions.snooze(item.id, today)
            }}
            className="mt-1 min-h-9 rounded-lg px-0 text-xs font-medium text-amber-700 underline dark:text-amber-300"
          >
            In einem Monat wieder erinnern
          </button>
        )}
      </Link>
      <Stepper value={item.count} onChange={(n) => onChange(n - item.count)} label={`Essen ${item.title}`} />
    </li>
  )
}

/** Hinweis im Wochenplan, wenn etwas lange im Tiefkühlfach liegt */
export function FreezerDueHint() {
  const all = useFreezer()
  const today = berlinDateString()
  const due = useMemo(() => dueFreezer(all, today), [all, today])
  if (due.length === 0) return null
  return (
    <Link
      to={FREEZER_PATH}
      className="block rounded-2xl border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-900 active:opacity-80 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-100"
    >
      ⏰ {due.length === 1 ? `„${due[0].title}“ liegt` : `${due.length} Sachen liegen`} schon länger im Tiefkühlfach ›
    </Link>
  )
}

/** Anzahl fälliger Wiedervorlagen (für den Reiter) */
export function useFreezerDueCount(): number {
  const all = useFreezer()
  const today = berlinDateString()
  return useMemo(() => dueFreezer(all, today).length, [all, today])
}

// ---------- Tag planen ----------

/** „Davon einfrieren“ im geplanten Mittagessen; bei aufgetautem Essen nur der Hinweis */
export function FreezeControl({ meal }: { meal: Meal }) {
  const today = berlinDateString()
  if (meal.thawId) return <p className="text-sm text-slate-600">🧊 Aus dem Tiefkühlfach aufgetaut</p>
  const n = meal.freeze ?? 0
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">🧊 Davon einfrieren</p>
        <p className="text-xs text-slate-500">
          {n === 0
            ? 'Ganze Essen, die ins Tiefkühlfach kommen'
            : meal.date > today
              ? `${mealsVerb(n, 'kommt', 'kommen')} am ${formatYmd(meal.date)} ins Tiefkühlfach`
              : `${mealsLabel(n)} im Tiefkühlfach`}
        </p>
      </div>
      <Stepper value={n} onChange={(c) => mealActions.setFreeze(meal.date, c)} label="Essen einfrieren" />
    </div>
  )
}

/** Auswahl „Aus dem Tiefkühlfach“ beim Planen eines Tages */
export function ThawList({ date, current, onChosen }: { date: string; current: Meal | null; onChosen: () => void }) {
  const all = useFreezer()
  // Was bis zu diesem Tag eingefroren ist, ohne das, was an diesem Tag selbst eingefroren wird
  const list = useMemo(() => freezerContents(all, date).filter((f) => f.id !== freezeId(date)), [all, date])
  const [open, setOpen] = useState(() => loadPref<boolean>('mealsThawOpen', true))
  if (list.length === 0) return null
  return (
    <CollapsibleSection
      title={`🧊 Aus dem Tiefkühlfach (${list.length})`}
      open={open}
      onToggle={() => {
        setOpen(!open)
        savePref('mealsThawOpen', !open)
      }}
    >
      <div className="flex flex-wrap gap-1.5">
        {list.map((f) => {
          const selected = current?.thawId === f.id
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (!selected) mealActions.thaw(date, f)
                onChosen()
              }}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-left text-sm active:bg-slate-100 ${
                selected ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-300 bg-white'
              }`}
            >
              <span className="break-words">{f.title}</span>
              <span className="text-xs text-slate-500">
                {f.count}× · {formatYmd(f.frozenAt).slice(0, 6)}
              </span>
            </button>
          )
        })}
      </div>
    </CollapsibleSection>
  )
}

// ---------- Eintrag anlegen/bearbeiten ----------

/** /essen/tk/neu und /essen/tk/:id */
export function FreezerEditPage() {
  const { id } = useParams()
  return <FreezerEditor key={id} />
}

function FreezerEditor() {
  const { id: param } = useParams()
  const isNew = param === 'neu'
  const item = useFreezerItem(isNew ? null : (param ?? null))
  const navigate = useNavigate()
  const goBack = useGoBack(FREEZER_PATH)
  const recipes = useRecipes()
  const today = berlinDateString()
  const [draft, setDraft] = useState<FreezerDraft>(() =>
    item
      ? { title: item.title, count: item.count, frozenAt: item.frozenAt, note: item.note, recipeId: item.recipeId ?? null }
      : { title: '', count: 1, frozenAt: today, note: '', recipeId: null },
  )
  const set = (changes: Partial<FreezerDraft>) => setDraft((d) => ({ ...d, ...changes }))

  if (!isNew && !item) return <p className="p-8 text-center text-sm text-slate-500">Dieser Eintrag ist nicht mehr im Tiefkühlfach.</p>

  const valid = !!draft.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(draft.frozenAt)
  const fromPlan = item?.id.startsWith('einfrieren:')

  function save() {
    if (!valid) return
    if (item) freezerActions.save(item.id, draft)
    else freezerActions.create(draft)
    goBack()
  }

  return (
    <form
      className="space-y-5 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <TextField
        label="Was ist es?"
        value={draft.title}
        onChange={(e) => {
          const title = e.target.value
          // Passt der Name zu einem Gericht, wird es verknüpft (beim Auftauen wird dann das Gericht geplant)
          const match = recipes.find((r) => r.title.trim().toLowerCase() === title.trim().toLowerCase())
          set({ title, recipeId: match?.id ?? null })
        }}
        placeholder="z. B. Gulasch, Gemüsesuppe"
        autoFocus={isNew}
        list="tk-gerichte"
        enterKeyHint="next"
      />
      <datalist id="tk-gerichte">
        {recipes.map((r) => (
          <option key={r.id} value={r.title} />
        ))}
      </datalist>
      {draft.recipeId && <p className="-mt-3 text-xs text-slate-500">📖 Mit dem Gericht aus der Datenbank verknüpft</p>}

      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-700">Anzahl Essen</p>
          <p className="text-xs text-slate-500">Wie oft reicht es für ein Mittagessen?</p>
        </div>
        <Stepper value={draft.count} min={1} onChange={(count) => set({ count })} label="Anzahl Essen" />
      </div>

      <TextField
        label="Eingefroren am"
        type="date"
        value={draft.frozenAt}
        max={fromPlan ? undefined : today}
        onChange={(e) => set({ frozenAt: e.target.value })}
      />
      {valid && (
        <p className="-mt-3 text-xs text-slate-500">
          ⏰ Erinnerung am {formatYmd(freezerRemindDate({ frozenAt: draft.frozenAt, remindAt: item?.frozenAt === draft.frozenAt ? item?.remindAt : undefined }))}
        </p>
      )}

      <TextareaField
        label="Notiz"
        rows={2}
        value={draft.note}
        onChange={(e) => set({ note: e.target.value })}
        placeholder="z. B. ohne Beilage, scharf"
      />

      {fromPlan && item && (
        <p className="text-xs text-slate-500">
          Aus dem Essensplan vom{' '}
          <Link to={`/essen/tag/${item.frozenAt}`} className="text-brand-700 underline">
            {formatYmd(item.frozenAt)}
          </Link>
        </p>
      )}

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={goBack}>
          Abbrechen
        </Button>
        <Button type="submit" className="flex-1" disabled={!valid}>
          Speichern
        </Button>
      </div>

      {item && (
        <Button
          variant="danger"
          block
          onClick={() => {
            if (!window.confirm(`„${item.title}“ aus dem Tiefkühlfach entfernen?`)) return
            freezerActions.remove(item.id)
            navigate(FREEZER_PATH, { replace: true })
          }}
        >
          Aus dem Tiefkühlfach entfernen
        </Button>
      )}
    </form>
  )
}

import { SelectField } from '@/components/ui/Field'
import { TextField } from '@/components/ui/TextField'
import { formatDay } from '@/lib/dates'
import {
  describePeriodRepeat,
  PERIOD_UNITS,
  periodLabel,
  periodRange,
  periodRule,
  periodStartOf,
  type PeriodUnit,
} from '@/lib/periods'
import { periodChoices } from '../utils'

export interface PeriodValue {
  unit: PeriodUnit
  /** erster Tag des (ersten) Zeitraums; ab Erledigung: erster Tag des offenen Zeitraums (beliebiger Tag) */
  from: string
  /** alle n Wochen/Monate/Quartale …; null = einmalig */
  repeat: number | null
  /** Serie: ab Erledigung neu zählen oder feste Kalenderzeiträume */
  mode: 'after_completion' | 'calendar'
  rotation: boolean
}

interface Props {
  value: PeriodValue
  onChange: (v: PeriodValue) => void
  today: string
  canRotate: boolean
  /** Bestehende Kalender-Serie: Beginn, wenn sie auf „ab Erledigung“ umgestellt wird */
  afterFrom?: string | null
}

const MODES: ReadonlyArray<{ mode: PeriodValue['mode']; label: string }> = [
  { mode: 'after_completion', label: 'Ab Erledigung' },
  { mode: 'calendar', label: 'Fester Kalender' },
]

const REPEATS: Record<PeriodUnit, number[]> = {
  week: [1, 2, 3, 4],
  month: [1, 2],
  quarter: [1, 2],
  half: [1],
  year: [1, 2],
}

/** So viele Zeiträume stehen zur Auswahl */
const CHOICES: Record<PeriodUnit, number> = { week: 8, month: 12, quarter: 6, half: 4, year: 3 }

const WHICH: Record<PeriodUnit, string> = {
  week: 'Welche Woche',
  month: 'Welcher Monat',
  quarter: 'Welches Quartal',
  half: 'Welches Halbjahr',
  year: 'Welches Jahr',
}

const chip = (active: boolean) =>
  `min-h-10 rounded-xl border text-sm ${active ? 'border-brand-700 bg-brand-50 font-semibold' : 'border-slate-300'}`

/** „1 Monat“, „2 Wochen“ */
const describeGap = (unit: PeriodUnit, n: number) =>
  describePeriodRepeat(unit, n, 'after_completion').replace(' nach Erledigung', '')

/** Zeitraum einer Aufgabe: Woche oder Monat, welcher, ob wiederkehrend */
export function PeriodField({ value, onChange, today, canRotate, afterFrom }: Props) {
  const { unit, from, repeat, mode, rotation } = value
  const after = !!repeat && mode === 'after_completion'
  const choices = periodChoices(unit, today, CHOICES[unit])
  // Gespeicherter Beginn, der nicht (mehr) in der Auswahl steht, z. B. Serienstart in der Vergangenheit
  if (!choices.some((c) => c.from === from)) {
    const range = periodRange({ period: unit, recurrenceRule: null, startAt: from }, from)
    choices.unshift({ from, label: periodLabel(range, unit, today) })
  }
  const options = REPEATS[unit].includes(repeat ?? 1) ? REPEATS[unit] : [...REPEATS[unit], repeat!].sort((a, b) => a - b)

  function setUnit(u: PeriodUnit) {
    if (u === unit) return
    // Ab Erledigung bleibt der Beginn stehen, Kalenderzeiträume beginnen am Monatsersten, Montag usw.
    onChange({ ...value, unit: u, from: after ? from : periodStartOf(today, u), repeat: repeat ? 1 : null })
  }

  function setRepeat(n: number | null) {
    const calendar = !n || mode === 'calendar'
    onChange({ ...value, repeat: n, from: calendar ? periodStartOf(from, unit) : from })
  }

  function setMode(m: PeriodValue['mode']) {
    if (m === mode) return
    onChange({ ...value, mode: m, from: m === 'calendar' ? periodStartOf(from, unit) : (afterFrom ?? from) })
  }

  const range = after
    ? periodRange({ period: unit, recurrenceRule: periodRule(unit, repeat), startAt: from }, from)
    : null

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1" role="group" aria-label="Zeitraum">
        {PERIOD_UNITS.map((u) => (
          <button
            key={u.unit}
            type="button"
            aria-pressed={unit === u.unit}
            onClick={() => setUnit(u.unit)}
            className={`${chip(unit === u.unit)} px-0.5`}
          >
            {u.label}
          </button>
        ))}
      </div>
      <SelectField
        label="Wiederholen"
        value={repeat ? String(repeat) : ''}
        onChange={(e) => setRepeat(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">Einmalig</option>
        {options.map((n) => (
          <option key={n} value={n}>
            {describePeriodRepeat(unit, n)}
          </option>
        ))}
      </SelectField>
      {repeat && (
        <div className="grid grid-cols-2 gap-1" role="group" aria-label="Rhythmus">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              aria-pressed={mode === m.mode}
              onClick={() => setMode(m.mode)}
              className={chip(mode === m.mode)}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
      {range ? (
        <TextField
          label="Offen ab"
          type="date"
          value={from}
          required
          onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
          hint={`Zu erledigen bis ${formatDay(range.to, today)}`}
        />
      ) : (
        <SelectField
          label={repeat ? 'Erster Zeitraum' : WHICH[unit]}
          value={from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        >
          {choices.map((c) => (
            <option key={c.from} value={c.from}>
              {c.label}
            </option>
          ))}
        </SelectField>
      )}
      {repeat && (
        <label className={`flex min-h-10 items-center gap-3 text-sm ${canRotate ? '' : 'text-slate-400'}`}>
          <input
            type="checkbox"
            className="h-5 w-5 accent-brand-700"
            checked={rotation && canRotate}
            disabled={!canRotate}
            onChange={(e) => onChange({ ...value, rotation: e.target.checked })}
          />
          <span>
            Reihum zuständig ({after ? 'nach jedem Erledigen' : 'jeder Zeitraum'} die nächste Person)
            {!canRotate && <span className="block text-xs">Dafür mindestens zwei Personen auswählen.</span>}
          </span>
        </label>
      )}
      <p className="text-xs text-slate-500">
        {after
          ? `Nach dem Abhaken erscheint die Aufgabe ${describeGap(unit, repeat)} später wieder. Bis dahin steht sie unter „Kommt später“. Nicht Erledigtes wird überfällig.`
          : repeat
          ? `Einmal pro Zeitraum erledigen, an welchem Tag ist egal. Nicht Erledigtes verfällt, wenn der nächste Zeitraum beginnt.`
          : 'Irgendwann in diesem Zeitraum erledigen, an welchem Tag ist egal.'}
      </p>
    </div>
  )
}

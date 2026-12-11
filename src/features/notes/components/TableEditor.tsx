import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChoiceDialog, type Choice } from '@/components/ui/ChoiceDialog'
import {
  insertColumn,
  insertRow,
  moveColumn,
  moveRow,
  removeColumn,
  removeRow,
  setCell,
  type Rows,
} from '../table'

interface Props {
  rows: Rows
  onChange: (rows: Rows) => void
  onRemove: () => void
}

type Axis = 'row' | 'column'
type Action = 'before' | 'after' | 'back' | 'forward' | 'remove'

const smallButton = 'min-h-10 rounded-lg px-2 text-sm text-brand-700 active:bg-slate-100'
const menuButton = 'flex items-center justify-center rounded-lg text-slate-400 active:bg-slate-100'

/**
 * Tabelle zum direkten Ausfüllen. Enter springt in die nächste Zelle, am Ende entsteht eine neue Zeile.
 * „⋯“ an Zeile bzw. Spalte: einfügen, verschieben, löschen. Breite Tabellen lassen sich seitlich schieben.
 */
export function TableEditor({ rows, onChange, onRemove }: Props) {
  const [menu, setMenu] = useState<{ axis: Axis; index: number } | null>(null)
  const ref = useRef<HTMLTableElement>(null)
  // Zelle, die nach der nächsten Änderung den Fokus bekommt (neue Zeile/Spalte)
  const focusNext = useRef<[number, number] | null>(null)
  const cols = rows[0]?.length ?? 0

  function focusCell(r: number, c: number) {
    ref.current?.querySelector<HTMLTextAreaElement>(`[data-cell="${r}:${c}"]`)?.focus()
  }

  useEffect(() => {
    if (!focusNext.current) return
    const [r, c] = focusNext.current
    focusNext.current = null
    focusCell(r, c)
  }, [rows])

  function addRow(at: number) {
    focusNext.current = [at, 0]
    onChange(insertRow(rows, at))
  }

  function addColumn(at: number) {
    focusNext.current = [0, at]
    onChange(insertColumn(rows, at))
  }

  function onKey(e: KeyboardEvent, r: number, c: number) {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    if (c < cols - 1) focusCell(r, c + 1)
    else if (r < rows.length - 1) focusCell(r + 1, 0)
    else addRow(rows.length)
  }

  function onChoose(action: Action | null) {
    if (menu && action) {
      const { axis, index: i } = menu
      const row = axis === 'row'
      if (action === 'before') (row ? addRow : addColumn)(i)
      if (action === 'after') (row ? addRow : addColumn)(i + 1)
      if (action === 'back') onChange((row ? moveRow : moveColumn)(rows, i, -1))
      if (action === 'forward') onChange((row ? moveRow : moveColumn)(rows, i, 1))
      if (action === 'remove') onChange((row ? removeRow : removeColumn)(rows, i))
    }
    setMenu(null)
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table ref={ref} className="w-full border-collapse text-base">
          <thead>
            <tr>
              <td className="w-8" />
              {rows[0]?.map((_, c) => (
                <td key={c}>
                  <button
                    type="button"
                    onClick={() => setMenu({ axis: 'column', index: c })}
                    aria-label={`Spalte ${c + 1} bearbeiten`}
                    className={`${menuButton} h-8 w-full`}
                  >
                    ⋯
                  </button>
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                <td className="w-8 align-top">
                  <button
                    type="button"
                    onClick={() => setMenu({ axis: 'row', index: r })}
                    aria-label={`Zeile ${r + 1} bearbeiten`}
                    className={`${menuButton} h-10 w-8`}
                  >
                    ⋮
                  </button>
                </td>
                {row.map((value, c) => (
                  <td
                    key={c}
                    className={`min-w-24 border border-slate-300 p-0 align-top ${r === 0 ? 'bg-slate-500/10 font-semibold' : ''}`}
                  >
                    {/* Das unsichtbare Textfeld dahinter gibt die Höhe vor, so wächst die Zelle mit dem Inhalt */}
                    <div className="grid min-h-10">
                      <span
                        aria-hidden="true"
                        className="invisible col-start-1 row-start-1 px-2 py-2 wrap-anywhere whitespace-pre-wrap"
                      >
                        {value + ' '}
                      </span>
                      <textarea
                        data-cell={`${r}:${c}`}
                        rows={1}
                        value={value}
                        // Eingefügte Zeilenumbrüche werden zu Leerzeichen
                        onChange={(e) => onChange(setCell(rows, r, c, e.target.value.replace(/\r?\n/g, ' ')))}
                        onKeyDown={(e) => onKey(e, r, c)}
                        enterKeyHint="next"
                        placeholder={r === 0 ? `Spalte ${c + 1}` : undefined}
                        aria-label={
                          r === 0 ? `Überschrift Spalte ${c + 1}` : `${row[0] && c > 0 ? row[0] : `Zeile ${r + 1}`}, ${rows[0][c] || `Spalte ${c + 1}`}`
                        }
                        className="col-start-1 row-start-1 block w-full min-w-0 resize-none overflow-hidden bg-transparent px-2 py-2 wrap-anywhere outline-none placeholder:font-normal placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600 focus:ring-inset"
                      />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-2">
        <button type="button" onClick={() => addRow(rows.length)} className={smallButton}>
          + Zeile
        </button>
        <button type="button" onClick={() => addColumn(cols)} className={smallButton}>
          + Spalte
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="ml-auto min-h-10 rounded-lg px-2 text-sm text-red-700 active:bg-slate-100"
        >
          Tabelle löschen
        </button>
      </div>

      <ChoiceDialog<Action>
        open={menu !== null}
        title={menu ? `${menu.axis === 'row' ? 'Zeile' : 'Spalte'} ${menu.index + 1}` : ''}
        choices={menu ? menuChoices(menu.axis, menu.index, menu.axis === 'row' ? rows.length : cols) : []}
        onChoose={onChoose}
      />
    </div>
  )
}

function menuChoices(axis: Axis, i: number, count: number): Array<Choice<Action>> {
  const row = axis === 'row'
  const all: Array<Choice<Action> & { show: boolean }> = [
    { value: 'before', label: row ? '+ Zeile darüber' : '+ Spalte links', show: true },
    { value: 'after', label: row ? '+ Zeile darunter' : '+ Spalte rechts', show: true },
    { value: 'back', label: row ? '↑ Nach oben' : '← Nach links', show: i > 0 },
    { value: 'forward', label: row ? '↓ Nach unten' : '→ Nach rechts', show: i < count - 1 },
    { value: 'remove', label: row ? 'Zeile löschen' : 'Spalte löschen', variant: 'danger', show: count > 1 },
  ]
  return all.filter((c) => c.show).map(({ value, label, variant }) => ({ value, label, variant: variant ?? 'secondary' }))
}

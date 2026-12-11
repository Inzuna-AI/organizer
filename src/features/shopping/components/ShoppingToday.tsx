import { useState } from 'react'
import { Link } from 'react-router'
import { savePref } from '@/lib/storage'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { shoppingActions, useAllShoppingItems, useShoppingLists } from '../store'
import { previewLists } from '../utils'

interface Props {
  open: boolean
  onToggle: () => void
}

/**
 * Kachel in „Heute“ am PC: die ersten offenen Artikel jeder Liste, direkt abhakbar.
 * Hier Abgehaktes bleibt durchgestrichen stehen, solange die Seite offen ist (Haken lässt sich zurücknehmen).
 */
export function ShoppingTodaySection({ open, onToggle }: Props) {
  const lists = useShoppingLists()
  const items = useAllShoppingItems()
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  const preview = previewLists(lists, items, ticked)
  const count = preview.reduce((n, p) => n + p.openCount, 0)

  function toggle(id: string, checked: boolean) {
    if (checked) setTicked((s) => new Set(s).add(id))
    shoppingActions.setChecked(id, checked)
  }

  return (
    <CollapsibleSection
      title={`Einkauf (${count})`}
      icon="🛒"
      open={open}
      onToggle={onToggle}
      extra={
        <Link to="/einkauf" className="text-xs text-brand-700">
          Einkaufszettel
        </Link>
      }
    >
      {preview.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
          Nichts einzukaufen.
        </p>
      ) : (
        <div className="space-y-2">
          {preview.map(({ list, items: shown, openCount, more }) => (
            <div key={list.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white py-1">
              {lists.length > 1 && (
                <p className="px-3 pt-1 text-xs font-semibold text-slate-500">
                  {list.name} ({openCount})
                </p>
              )}
              <ul>
                {shown.map((i) => (
                  <li key={i.id}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-3 px-3 text-sm active:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={i.checked}
                        onChange={(e) => toggle(i.id, e.target.checked)}
                        className="size-5 shrink-0 accent-brand-700"
                      />
                      <span className={`min-w-0 flex-1 truncate ${i.checked ? 'text-slate-400 line-through' : ''}`}>
                        {i.name}
                      </span>
                      {i.quantity && <span className="max-w-24 shrink-0 truncate text-xs text-slate-500">{i.quantity}</span>}
                    </label>
                  </li>
                ))}
              </ul>
              {more > 0 && (
                <Link
                  to="/einkauf"
                  onClick={() => savePref('shoppingList', list.id)}
                  className="flex min-h-9 items-center px-3 text-xs text-brand-700 active:bg-slate-50"
                >
                  + {more} weitere
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </CollapsibleSection>
  )
}

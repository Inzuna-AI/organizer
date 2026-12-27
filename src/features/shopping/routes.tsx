import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, LayoutGroup, motion, Reorder, useDragControls } from 'motion/react'
import type { ShoppingItem, ShoppingList } from '@/types/data'
import { loadPref, savePref } from '@/lib/storage'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { useEdgeScroll } from '@/components/layout/useEdgeScroll'
import { OrderSheet } from '@/components/ui/OrderSheet'
import { DEFAULT_POLL_MS, setSyncInterval } from '@/store'
import { shoppingActions, useAllShoppingItems, useListItems, useShoppingLists, useTodaysTripLists } from './store'
import { AddItemInput } from './components/AddItemInput'
import { ItemRow } from './components/ItemRow'

/** Solange der Einkaufszettel offen ist, häufiger synchronisieren (oft zu zweit gleichzeitig). */
const SHOPPING_POLL_MS = 10_000
const UNDO_MS = 5000

/** Hinweis mit „Rückgängig“ */
type Undo =
  | { kind: 'deleted' | 'later'; id: string; name: string }
  | { kind: 'moved'; name: string; to: string; before: ShoppingItem[] }
  | { kind: 'forgotten'; name: string; before: ShoppingItem[] }

type MoveHandler = (item: ShoppingItem, target: ShoppingList, input: { name: string; quantity: string; note: string }) => void

const spring = { type: 'spring', stiffness: 500, damping: 40 } as const

export function ShoppingPage() {
  const lists = useShoppingLists()
  const allItems = useAllShoppingItems()
  const [selected, setSelectedState] = useState<string | null>(() => loadPref<string | null>('shoppingList', null))
  const listId = lists.find((l) => l.id === selected)?.id ?? lists[0]?.id ?? null
  const list = lists.find((l) => l.id === listId) ?? null
  const otherLists = lists.filter((l) => l.id !== listId)
  const { open, later, checked } = useListItems(listId)
  // Heutiger Einkauf: Ist diese Liste fertig, auf die übrigen gewählten hinweisen
  const trip = useTodaysTripLists()
  const tripRest =
    open.length === 0 && trip.some((l) => l.id === listId) ? trip.filter((l) => l.id !== listId && l.open > 0) : []

  const [doneOpen, setDoneOpenState] = useState<boolean>(() => loadPref('shoppingDoneOpen', true))
  const [laterOpen, setLaterOpenState] = useState<boolean>(() => loadPref('shoppingLaterOpen', true))
  const [addLater, setAddLaterState] = useState<boolean>(() => loadPref('shoppingAddLater', false))
  const [undo, setUndo] = useState<Undo | null>(null)
  const [sortingLists, setSortingLists] = useState(false)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setSyncInterval(SHOPPING_POLL_MS)
    return () => {
      setSyncInterval(DEFAULT_POLL_MS)
      if (undoTimer.current) clearTimeout(undoTimer.current)
    }
  }, [])

  function select(id: string) {
    setSelectedState(id)
    savePref('shoppingList', id)
  }

  function setDoneOpen(v: boolean) {
    setDoneOpenState(v)
    savePref('shoppingDoneOpen', v)
  }

  function setLaterOpen(v: boolean) {
    setLaterOpenState(v)
    savePref('shoppingLaterOpen', v)
  }

  function setAddLater(v: boolean) {
    setAddLaterState(v)
    savePref('shoppingAddLater', v)
  }

  function showUndo(u: Undo) {
    setUndo(u)
    if (undoTimer.current) clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS)
  }

  function remove(item: ShoppingItem) {
    shoppingActions.remove(item.id)
    showUndo({ id: item.id, name: item.name, kind: 'deleted' })
  }

  /** Offenen Artikel für den nächsten Einkauf zurückstellen */
  function defer(item: ShoppingItem) {
    shoppingActions.setLater(item.id, true)
    showUndo({ id: item.id, name: item.name, kind: 'later' })
  }

  const move: MoveHandler = (item, target, input) => {
    const before = shoppingActions.move(item.id, target.id, input)
    if (before.length > 0) showUndo({ kind: 'moved', name: input.name.trim() || item.name, to: target.name, before })
  }

  /** Vorschlag löschen, z. B. einen Schreibfehler */
  function forget(name: string) {
    const before = shoppingActions.forget(name)
    if (before.length > 0) showUndo({ kind: 'forgotten', name, before })
  }

  function onUndo() {
    if (!undo) return
    if (undo.kind === 'moved' || undo.kind === 'forgotten') shoppingActions.revert(undo.before)
    else if (undo.kind === 'deleted') shoppingActions.restore(undo.id)
    else shoppingActions.setLater(undo.id, false)
    setUndo(null)
  }

  function openSorting() {
    // Angezeigte Liste festhalten, sonst springt die Ansicht auf die neue erste Liste
    if (listId) select(listId)
    setSortingLists(true)
  }

  function newList() {
    const name = window.prompt('Name der neuen Liste, z. B. „Drogerie“')
    const id = name ? shoppingActions.addList(name) : null
    if (id) select(id)
  }

  function renameList() {
    if (!list) return
    const name = window.prompt('Liste umbenennen', list.name)
    if (name) shoppingActions.renameList(list.id, name)
  }

  function deleteList() {
    if (!list) return
    if (window.confirm(`Liste „${list.name}“ mit allen Artikeln löschen?`)) {
      shoppingActions.removeList(list.id)
      setSelectedState(null)
    }
  }

  function clearChecked() {
    if (listId && window.confirm(`${checked.length} erledigte Artikel entfernen?`)) shoppingActions.clearChecked(listId)
  }

  return (
    <div className="space-y-4 p-4">
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0" role="group" aria-label="Listen">
        {lists.map((l) => (
          <Chip key={l.id} active={l.id === listId} onClick={() => select(l.id)}>
            {l.name}
          </Chip>
        ))}
        <Chip active={false} onClick={newList}>
          + Liste
        </Chip>
      </div>

      <AddItemInput
        listId={listId}
        items={allItems}
        later={addLater}
        onLaterChange={setAddLater}
        onAdd={(input, reopenId, now) => shoppingActions.add(listId, input, reopenId, addLater && !now)}
        onForget={forget}
      />

      <LayoutGroup>
        {tripRest.length > 0 ? (
          <div role="status" className="space-y-3 rounded-2xl border-2 border-brand-700 bg-brand-50 p-4">
            <p className="font-medium">✓ {list?.name} ist fertig. Heute noch:</p>
            <div className="flex flex-wrap gap-2">
              {tripRest.map((l) => (
                <Button key={l.id} onClick={() => select(l.id)}>
                  {l.name} ({l.open}) ›
                </Button>
              ))}
            </div>
          </div>
        ) : open.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            {checked.length > 0 ? 'Alles eingekauft. 🎉' : 'Die Liste ist leer.'}
          </p>
        ) : (
          listId && (
            <OpenItems
              listId={listId}
              items={open}
              moveTargets={otherLists}
              onMove={move}
              onDelete={remove}
              onLater={defer}
            />
          )
        )}

        {later.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setLaterOpen(!laterOpen)}
                aria-expanded={laterOpen}
                className="flex min-h-11 items-center gap-1 text-sm font-semibold text-amber-700"
              >
                <span
                  className={`inline-block transition-transform ${laterOpen ? 'rotate-90' : ''}`}
                  aria-hidden="true"
                >
                  ›
                </span>
                Nächster Einkauf ({later.length})
              </button>
              <button
                type="button"
                onClick={() => listId && shoppingActions.allNow(listId)}
                className="min-h-11 px-2 text-sm text-brand-700"
              >
                ↑ Alle in die Liste holen
              </button>
            </div>
            {laterOpen && (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {later.map((item) => (
                    <motion.li
                      key={item.id}
                      layoutId={item.id}
                      layout="position"
                      transition={spring}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <ItemRow
                        item={item}
                        onToggle={() => shoppingActions.setLater(item.id, false)}
                        onLater={() => shoppingActions.setLater(item.id, false)}
                        moveTargets={otherLists}
                        onMove={(target, v) => move(item, target, v)}
                        onDelete={() => remove(item)}
                        onSave={(v) => shoppingActions.save(item.id, v)}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>
        )}

        {checked.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDoneOpen(!doneOpen)}
                aria-expanded={doneOpen}
                className="flex min-h-11 items-center gap-1 text-sm font-semibold text-slate-500"
              >
                <span className={`inline-block transition-transform ${doneOpen ? 'rotate-90' : ''}`} aria-hidden="true">
                  ›
                </span>
                Erledigt ({checked.length})
              </button>
              <button type="button" onClick={clearChecked} className="min-h-11 px-2 text-sm text-red-700">
                Erledigte entfernen
              </button>
            </div>
            {doneOpen && (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {checked.map((item) => (
                    <motion.li
                      key={item.id}
                      layoutId={item.id}
                      layout="position"
                      transition={spring}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <ItemRow
                        item={item}
                        onToggle={() => shoppingActions.setChecked(item.id, false)}
                        onDelete={() => remove(item)}
                        onSave={(v) => shoppingActions.save(item.id, v)}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>
        )}
      </LayoutGroup>

      {list && (
        <div className="flex flex-wrap justify-center gap-x-4 pt-4 text-sm">
          {lists.length > 1 && (
            <button type="button" onClick={openSorting} className="min-h-11 px-2 text-slate-500">
              ⇅ Listen sortieren
            </button>
          )}
          <button type="button" onClick={renameList} className="min-h-11 px-2 text-slate-500">
            Liste umbenennen
          </button>
          <button type="button" onClick={deleteList} className="min-h-11 px-2 text-red-700">
            Liste löschen
          </button>
        </div>
      )}

      <OrderSheet
        open={sortingLists}
        title="Listen sortieren"
        hint="Gilt für alle Geräte. Die oberste Liste steht ganz links."
        items={lists.map((l) => ({ key: l.id, label: l.name }))}
        onChange={shoppingActions.reorderLists}
        onClose={() => setSortingLists(false)}
      />

      <AnimatePresence>
        {undo && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="bottom-above-nav fixed right-4 left-4 z-30 mx-auto lg:left-60 flex max-w-md items-center gap-3 rounded-xl bg-slate-800 py-2 pr-2 pl-4 text-sm text-white shadow-lg dark:bg-slate-200"
          >
            <span className="min-w-0 flex-1 truncate">
              {undo.kind === 'forgotten' && 'Vorschlag '}„{undo.name}“{' '}
              {undo.kind === 'deleted' || undo.kind === 'forgotten' ? 'gelöscht' : undo.kind === 'moved' ? `→ ${undo.to}` : '→ Nächster Einkauf'}
            </span>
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
    </div>
  )
}

// ---------- Offene Artikel (sortierbar) ----------

function OpenItems({
  listId,
  items,
  moveTargets,
  onMove,
  onDelete,
  onLater,
}: {
  listId: string
  items: ShoppingItem[]
  moveTargets: ShoppingList[]
  onMove: MoveHandler
  onDelete: (item: ShoppingItem) => void
  onLater: (item: ShoppingItem) => void
}) {
  // Während des Ziehens eigene Reihenfolge, danach wieder die gespeicherte
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  const byId = new Map(items.map((i) => [i.id, i]))
  const ids = items.map((i) => i.id)
  const order = dragOrder
    ? [...dragOrder.filter((id) => byId.has(id)), ...ids.filter((id) => !dragOrder.includes(id))]
    : ids

  const listRef = useRef<HTMLUListElement>(null)
  const edgeScroll = useEdgeScroll(listRef)

  function onDragEnd() {
    edgeScroll.stop()
    if (dragOrder) shoppingActions.reorder(listId, order)
    setDragOrder(null)
  }

  return (
    <Reorder.Group ref={listRef} as="ul" axis="y" values={order} onReorder={setDragOrder} className="space-y-2">
      <AnimatePresence initial={false}>
        {order.map((id) => {
          const item = byId.get(id)!
          return (
            <OpenItem
              key={id}
              item={item}
              moveTargets={moveTargets}
              onMove={(target, v) => onMove(item, target, v)}
              onDragStart={(e) => edgeScroll.start(e)}
              onDrag={edgeScroll.onDrag}
              onDragEnd={onDragEnd}
              onDelete={() => onDelete(item)}
              onLater={() => onLater(item)}
            />
          )
        })}
      </AnimatePresence>
    </Reorder.Group>
  )
}

function OpenItem({
  item,
  moveTargets,
  onMove,
  onDragStart,
  onDrag,
  onDragEnd,
  onDelete,
  onLater,
}: {
  item: ShoppingItem
  moveTargets: ShoppingList[]
  onMove: (target: ShoppingList, input: { name: string; quantity: string; note: string }) => void
  onDragStart: (event: Event) => void
  onDrag: () => void
  onDragEnd: () => void
  onDelete: () => void
  onLater: () => void
}) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={item.id}
      layoutId={item.id}
      dragListener={false}
      dragControls={controls}
      onDragStart={(e) => onDragStart(e)}
      onDrag={onDrag}
      onDragEnd={onDragEnd}
      transition={spring}
      exit={{ opacity: 0, height: 0 }}
      whileDrag={{ scale: 1.03, boxShadow: '0 8px 24px rgba(15,23,42,0.18)', zIndex: 10 }}
      className="relative rounded-2xl"
    >
      <ItemRow
        item={item}
        onToggle={() => shoppingActions.setChecked(item.id, true)}
        onDelete={onDelete}
        onLater={onLater}
        moveTargets={moveTargets}
        onMove={onMove}
        onSave={(v) => shoppingActions.save(item.id, v)}
        onHandleDown={(e: PointerEvent) => controls.start(e)}
      />
    </Reorder.Item>
  )
}

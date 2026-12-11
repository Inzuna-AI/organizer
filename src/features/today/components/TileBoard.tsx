import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { locateTile, type TodaySection } from '../utils'

interface Props {
  /** Sichtbare Kacheln je Spalte */
  columns: TodaySection[][]
  tiles: Record<TodaySection, ReactNode>
  label: (key: TodaySection) => string
  /** `index` zählt die sichtbaren Kacheln der Zielspalte ohne die bewegte */
  onMove: (key: TodaySection, column: number, index: number) => void
}

interface Drag {
  key: TodaySection
  dx: number
  dy: number
  column: number
  index: number
  /** Einfügemarke, relativ zum Kachel-Bereich */
  mark: { left: number; top: number; width: number }
}

/** Erst ab so vielen Pixeln wird gezogen, darunter ist es ein Klick (Ein-/Ausklappen) */
const THRESHOLD = 6
/** Am oberen/unteren Fensterrand scrollt die Seite beim Ziehen mit */
const EDGE = 80
const GAP = 20

/**
 * Kacheln in „Heute“ am PC, frei in Spalten anzuordnen: mit der Maus an Kopfzeile oder Griff,
 * per Finger am Griff, per Tastatur mit den Pfeiltasten auf dem Griff.
 * Beim Ziehen bleibt alles an seinem Platz, eine Linie zeigt das Ziel; umsortiert wird beim Loslassen.
 */
export function TileBoard({ columns, tiles, label, onMove }: Props) {
  const board = useRef<HTMLDivElement>(null)
  const stopDrag = useRef<(() => void) | null>(null)
  const refocus = useRef<TodaySection | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  useEffect(() => () => stopDrag.current?.(), [])

  // Nach dem Verschieben per Tastatur den Griff wieder fokussieren (die Kachel kann die Spalte gewechselt haben)
  useEffect(() => {
    if (!refocus.current) return
    board.current?.querySelector<HTMLElement>(`[data-tile="${refocus.current}"] [data-tile-handle]`)?.focus()
    refocus.current = null
  }, [columns])

  /** Ziel unter dem Zeiger: nächste Spalte, dort vor der ersten Kachel, deren Mitte tiefer liegt */
  function targetAt(key: TodaySection, x: number, y: number): Pick<Drag, 'column' | 'index' | 'mark'> | null {
    const root = board.current
    if (!root) return null
    const origin = root.getBoundingClientRect()
    const cols = [...root.querySelectorAll<HTMLElement>('[data-tile-column]')]
    const rects = cols.map((c) => c.getBoundingClientRect())
    let column = 0
    rects.forEach((r, i) => {
      const distance = (c: DOMRect) => Math.abs(x - (c.left + c.width / 2))
      if (distance(r) < distance(rects[column])) column = i
    })
    const others = [...cols[column].querySelectorAll<HTMLElement>('[data-tile]')]
      .filter((t) => t.dataset.tile !== key)
      .map((t) => t.getBoundingClientRect())
    const index = others.filter((r) => r.top + r.height / 2 < y).length
    const top =
      index > 0 ? others[index - 1].bottom + GAP / 2 : others.length > 0 ? others[0].top - GAP / 2 : rects[column].top
    return {
      column,
      index,
      mark: { left: rects[column].left - origin.left, top: top - origin.top, width: rects[column].width },
    }
  }

  function onPointerDown(e: PointerEvent<HTMLElement>, key: TodaySection) {
    const from = e.target as HTMLElement
    const onHandle = !!from.closest('[data-tile-handle]')
    const onHead = e.pointerType === 'mouse' && !!from.closest('[data-tile-head]') && !from.closest('a')
    if (e.button !== 0 || stopDrag.current || !(onHandle || onHead)) return

    const start = { x: e.clientX, y: e.clientY, scroll: window.scrollY }
    const pointer = { x: e.clientX, y: e.clientY }
    const pointerId = e.pointerId
    let current: Drag | null = null
    let frame = 0

    const update = () => {
      const target = targetAt(key, pointer.x, pointer.y)
      if (!target) return
      current = { key, dx: pointer.x - start.x, dy: pointer.y - start.y + window.scrollY - start.scroll, ...target }
      setDrag(current)
    }
    const autoScroll = () => {
      const speed =
        pointer.y < EDGE ? pointer.y - EDGE : pointer.y > window.innerHeight - EDGE ? pointer.y - window.innerHeight + EDGE : 0
      if (speed !== 0) {
        const before = window.scrollY
        window.scrollBy(0, speed / 5)
        if (window.scrollY !== before) update()
      }
      frame = requestAnimationFrame(autoScroll)
    }
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      pointer.x = ev.clientX
      pointer.y = ev.clientY
      if (!current) {
        if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < THRESHOLD) return
        document.body.classList.add('cursor-grabbing', 'select-none')
        frame = requestAnimationFrame(autoScroll)
      }
      update()
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', escape)
      document.body.classList.remove('cursor-grabbing', 'select-none')
      stopDrag.current = null
      setDrag(null)
    }
    /** Der Klick direkt nach dem Ziehen soll die Kachel nicht einklappen */
    const swallowClick = () => {
      const block = (ev: MouseEvent) => {
        ev.preventDefault()
        ev.stopPropagation()
      }
      window.addEventListener('click', block, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', block, { capture: true }), 0)
    }
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const result = current
      stop()
      if (!result) return
      swallowClick()
      onMove(key, result.column, result.index)
    }
    const cancel = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId === pointerId) stop()
    }
    const escape = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === 'Escape') stop()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', escape)
    stopDrag.current = stop
  }

  function onKeyDown(e: KeyboardEvent, key: TodaySection) {
    const at = locateTile(columns, key)
    if (!at) return
    let { column, index } = at
    if (e.key === 'ArrowUp') index--
    else if (e.key === 'ArrowDown') index++
    else if (e.key === 'ArrowLeft') column--
    else if (e.key === 'ArrowRight') column++
    else return
    e.preventDefault()
    if (column < 0 || column >= columns.length || index < 0) return
    if (column === at.column && index >= columns[column].length) return
    refocus.current = key
    onMove(key, column, Math.min(index, columns[column].length))
  }

  return (
    <div ref={board} className="relative flex items-stretch gap-5">
      {columns.map((keys, i) => (
        <div key={i} data-tile-column className="min-w-0 flex-1 space-y-5">
          {keys.map((k) => {
            const moving = drag?.key === k
            return (
              <div
                key={k}
                data-tile={k}
                onPointerDown={(e) => onPointerDown(e, k)}
                style={moving ? { transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(1deg)` } : undefined}
                className={`group relative [&_[data-tile-head]]:cursor-grab ${
                  moving ? 'pointer-events-none z-20 rounded-3xl opacity-80 shadow-xl' : ''
                }`}
              >
                <button
                  type="button"
                  data-tile-handle
                  aria-label={`„${label(k)}“ verschieben (ziehen oder Pfeiltasten)`}
                  title="Ziehen zum Verschieben"
                  onKeyDown={(e) => onKeyDown(e, k)}
                  className="absolute top-0 left-1/2 z-10 flex h-5 w-16 -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded-full"
                >
                  <span aria-hidden className="h-1 w-8 rounded-full bg-slate-300 transition-colors group-hover:bg-slate-400" />
                </button>
                {tiles[k]}
              </div>
            )
          })}
        </div>
      ))}
      {drag && (
        <div
          aria-hidden
          data-tile-mark
          className="pointer-events-none absolute z-10 h-1 -translate-y-1/2 rounded-full bg-brand-600"
          style={drag.mark}
        />
      )}
    </div>
  )
}

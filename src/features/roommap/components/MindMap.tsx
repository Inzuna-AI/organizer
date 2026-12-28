import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { loadPref, savePref } from '@/lib/storage'
import { taskLink, useAllTasks } from '@/features/tasks'
import { arrange, CENTER, fitView, layoutMap, roomKey, sunSize, taskKey, zoomAt, type Size, type Viewport } from '../layout'
import { dueLabel, type Branch } from '../utils'
import './mindmap.css'

/** Beim Öffnen nicht kleiner als so: Am PC passt meist alles, am Handy bleibt es lesbar (Rest per Schieben) */
const startScale = (frame: Size) => (frame.w > frame.h ? 0.38 : 0.64)
/** Ab so vielen Pixeln ist es Schieben, kein Tippen */
const MOVE_PX = 6

/** Platz für die Zoom-Knöpfe unten */
const TOOLS_PX = 56

/** Selbst gewählten Ausschnitt merken, damit man nach dem Öffnen einer Aufgabe wieder an derselben Stelle landet */
let lastView: Viewport | null = null

interface Props {
  branches: Array<Branch & { count: number }>
  showDue: boolean
  today: string
}

export function MindMap({ branches, showDue, today }: Props) {
  const tasks = useAllTasks()
  const seriesStart = useMemo(() => new Map(tasks.map((t) => [t.id, t.startAt])), [tasks])
  const [collapsed, setCollapsed] = useState<string[]>(() => loadPref<string[]>('wohnungEingeklappt', []))
  const total = branches.reduce((n, b) => n + b.tasks.length, 0)

  // Größen der Aufgabenfelder messen (richten sich nach Titel und Fälligkeit), daraus die Anordnung berechnen
  const stage = useRef<HTMLDivElement>(null)
  const [sizes, setSizes] = useState<ReadonlyMap<string, Size> | null>(null)
  useLayoutEffect(() => {
    const next = new Map<string, Size>()
    stage.current
      ?.querySelectorAll<HTMLElement>('[data-node]')
      .forEach((el) => next.set(el.dataset.node!, { w: el.offsetWidth, h: el.offsetHeight }))
    const same = (old: ReadonlyMap<string, Size>) =>
      old.size === next.size && [...next].every(([k, s]) => old.get(k)?.w === s.w && old.get(k)?.h === s.h)
    setSizes((old) => (old && same(old) ? old : next))
  }, [branches, showDue, collapsed])

  // Größe des Fensters: Am PC wird die Karte breit, am Handy hoch
  const frame = useRef<HTMLDivElement>(null)
  const [frameSize, setFrameSize] = useState<Size | null>(null)
  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const measure = () => setFrameSize({ w: el.clientWidth, h: Math.max(1, el.clientHeight - TOOLS_PX) })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  // Auf Zehntel gerundet, damit nicht jeder Pixel beim Ändern der Fenstergröße neu anordnet
  const aspect = frameSize ? Math.min(2.6, Math.max(0.5, Math.round((frameSize.w / frameSize.h) * 10) / 10)) : null

  const counts = JSON.stringify(branches.map((b) => ({ id: b.id, count: b.count })))
  const arrangement = useMemo(
    () => (aspect ? arrange(JSON.parse(counts) as Array<{ id: string; count: number }>, aspect) : null),
    [counts, aspect],
  )
  const layout = useMemo(
    () =>
      arrangement && sizes
        ? layoutMap(
            branches.map((b) => ({
              id: b.id,
              color: b.color,
              tasks: collapsed.includes(b.id) ? [] : b.tasks.map((t) => t.id),
            })),
            sizes,
            arrangement,
          )
        : null,
    [branches, collapsed, sizes, arrangement],
  )

  // ---------- Schieben und Zoomen ----------
  const [view, setViewState] = useState<Viewport | null>(lastView)
  /** Hat jemand selbst geschoben oder gezoomt? Sonst passt sich der Ausschnitt laufend an. */
  const touched = useRef(lastView !== null)
  const setView = useCallback((change: (v: Viewport) => Viewport) => {
    touched.current = true
    setViewState((v) => (v ? change(v) : v))
  }, [])
  useEffect(() => {
    if (view && touched.current) lastView = view
  }, [view])

  // Neue Anordnung (Umschalten, Einklappen, Fenstergröße): neu einpassen bzw. die Wohnung an ihrer Stelle halten
  const oldCenter = useRef<{ x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    if (!layout || !frameSize) return
    const before = oldCenter.current
    oldCenter.current = layout.center
    if (!touched.current) {
      setViewState(fitView(frameSize, layout, startScale(frameSize)))
    } else if (before) {
      setViewState(
        (v) =>
          v && {
            ...v,
            x: v.x + (before.x - layout.center.x) * v.scale,
            y: v.y + (before.y - layout.center.y) * v.scale,
          },
      )
    }
  }, [layout, frameSize])

  function showAll() {
    if (layout && frameSize) setView(() => fitView(frameSize, layout))
  }

  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef({ x: 0, y: 0 })
  const moved = useRef(false)

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (pointers.current.size === 0) {
      moved.current = false
      start.current = { x: e.clientX, y: e.clientY }
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }

  function onPointerMove(e: PointerEvent) {
    const last = pointers.current.get(e.pointerId)
    if (!last || !frame.current) return
    const now = { x: e.clientX, y: e.clientY }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1]
    if (!other && !moved.current && Math.hypot(now.x - start.current.x, now.y - start.current.y) < MOVE_PX) return
    if (!moved.current) {
      moved.current = true
      // Erst beim Schieben festhalten, sonst käme der Tipp nicht beim Feld an
      frame.current.setPointerCapture(e.pointerId)
    }
    pointers.current.set(e.pointerId, now)
    const box = frame.current.getBoundingClientRect()
    setView((v) => {
      if (!other) return { ...v, x: v.x + now.x - last.x, y: v.y + now.y - last.y }
      // Zwei Finger: um die Mitte zoomen und mit ihr verschieben
      const dist = Math.hypot(last.x - other.x, last.y - other.y) || 1
      const factor = Math.hypot(now.x - other.x, now.y - other.y) / dist
      const midX = (now.x + other.x) / 2 - box.left
      const midY = (now.y + other.y) / 2 - box.top
      const shifted = { ...v, x: v.x + (now.x - last.x) / 2, y: v.y + (now.y - last.y) / 2 }
      return zoomAt(shifted, factor, midX, midY)
    })
  }

  function onPointerEnd(e: PointerEvent) {
    pointers.current.delete(e.pointerId)
  }

  // Trackpad und Mausrad: schieben, mit Strg/⌘ bzw. zwei Fingern auseinander zoomen (nicht passiv, daher von Hand)
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const unit = e.deltaMode === 1 ? 16 : 1
      setView((v) =>
        e.ctrlKey || e.metaKey
          ? zoomAt(v, Math.exp(-e.deltaY * unit * 0.01), e.clientX - box.left, e.clientY - box.top)
          : { ...v, x: v.x - e.deltaX * unit, y: v.y - e.deltaY * unit },
      )
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [setView])

  /** Tastatur: Der Browser scrollt zum fokussierten Feld, daraus wird ein Verschieben der Karte */
  function onScroll() {
    const el = frame.current
    if (!el || (!el.scrollLeft && !el.scrollTop)) return
    const { scrollLeft, scrollTop } = el
    el.scrollLeft = 0
    el.scrollTop = 0
    setView((v) => ({ ...v, x: v.x - scrollLeft, y: v.y - scrollTop }))
  }

  function zoomButton(factor: number) {
    const el = frame.current
    if (el) setView((v) => zoomAt(v, factor, el.clientWidth / 2, el.clientHeight / 2))
  }

  function toggle(id: string) {
    const next = collapsed.includes(id) ? collapsed.filter((x) => x !== id) : [...collapsed, id]
    setCollapsed(next)
    savePref('wohnungEingeklappt', next)
  }

  return (
    <div className="mindmap">
      <div
        ref={frame}
        className="mindmap-frame"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onScroll={onScroll}
        onClickCapture={(e) => {
          if (!moved.current) return
          moved.current = false
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        <div
          ref={stage}
          className="mindmap-stage"
          style={{
            width: layout?.w,
            height: layout?.h,
            transform: view ? `translate(${view.x}px, ${view.y}px) scale(${view.scale})` : undefined,
            visibility: view && layout ? 'visible' : 'hidden',
          }}
        >
          <svg width={layout?.w} height={layout?.h} aria-hidden="true">
            {/* Äste zuerst: Sie liegen blass hinter Strahlen und Feldern */}
            {[true, false].map((trunk) =>
              layout?.lines
                .filter((l) => l.trunk === trunk)
                .map((l) => (
                  <line
                    key={l.key}
                    x1={l.a.x}
                    y1={l.a.y}
                    x2={l.b.x}
                    y2={l.b.y}
                    stroke={l.color}
                    strokeLinecap="round"
                    className={trunk ? 'mindmap-trunk' : 'mindmap-ray'}
                  />
                )),
            )}
          </svg>
          <div
            className="mindmap-node mindmap-center"
            style={{
              left: (layout?.center.x ?? 0) - CENTER / 2,
              top: (layout?.center.y ?? 0) - CENTER / 2,
              width: CENTER,
              height: CENTER,
            }}
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              🏠
            </span>
            <span className="text-sm font-semibold">Wohnung</span>
            <span className="mindmap-sub">{total === 1 ? '1 Aufgabe' : `${total} Aufgaben`}</span>
          </div>
          {branches.map((b) => {
            const open = !collapsed.includes(b.id)
            const size = sunSize(open ? b.tasks.length : 0)
            return (
              <div key={b.id} role="group" aria-label={b.name} style={{ '--raum': b.color } as CSSProperties}>
                <button
                  type="button"
                  onClick={() => toggle(b.id)}
                  disabled={b.tasks.length === 0}
                  aria-expanded={open && b.tasks.length > 0}
                  aria-label={`${b.name}, ${b.tasks.length === 1 ? '1 Aufgabe' : `${b.tasks.length} Aufgaben`}`}
                  className={`mindmap-node mindmap-sun ${open ? '' : 'mindmap-closed'}`}
                  style={{ ...layout?.boxes.get(roomKey(b.id)), width: size, height: size }}
                >
                  <span aria-hidden="true" className="text-2xl leading-none">
                    {b.icon}
                  </span>
                  <span className="max-w-full leading-tight break-words">{b.name}</span>
                  <span className="mindmap-count">{b.tasks.length}</span>
                </button>
                {open &&
                  b.tasks.map((t) => (
                    <Link
                      key={t.id}
                      to={taskLink(t)}
                      draggable={false}
                      data-node={taskKey(t.id)}
                      className="mindmap-node mindmap-task"
                      style={layout?.boxes.get(taskKey(t.id))}
                    >
                      <span className="block leading-snug break-words">{t.title}</span>
                      {showDue && (
                        <span className="mindmap-sub block">{dueLabel(t, today, seriesStart.get(t.id) ?? null)}</span>
                      )}
                    </Link>
                  ))}
              </div>
            )
          })}
        </div>
      </div>
      <div className="mindmap-tools">
        <button type="button" onClick={() => zoomButton(1 / 1.3)} aria-label="Verkleinern">
          −
        </button>
        <button type="button" onClick={showAll}>
          Alles zeigen
        </button>
        <button type="button" onClick={() => zoomButton(1.3)} aria-label="Vergrößern">
          +
        </button>
      </div>
    </div>
  )
}

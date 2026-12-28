// Anordnung der Mindmap: Wohnung in der Mitte, Räume als Sonnen darum herum, Aufgaben als Strahlen um ihren Raum.
// Jeder Ast wird nur so lang, dass sich nichts überdeckt. Reine Geometrie, ohne DOM.

import { clip, crosses, intersects, type Rect, type Segment } from './geometry'

export interface Size {
  w: number
  h: number
}
export interface Point {
  x: number
  y: number
}
export interface LayoutBranch {
  id: string
  color: string
  /** Schlüssel der sichtbaren Aufgaben (eingeklappt = leer) */
  tasks: string[]
}
export interface Line {
  key: string
  a: Point
  b: Point
  color: string
  trunk: boolean
}
export interface MapLayout extends Size {
  center: Point
  /** linke obere Ecke der Felder */
  boxes: Map<string, { left: number; top: number }>
  lines: Line[]
}
/** Anordnung der Räume: Reihenfolge beim Platzieren, bevorzugte Richtungen, Breite/Höhe des Fensters */
export interface Arrangement {
  aspect: number
  order: string[]
  angles: Map<string, number>
}

export const CENTER = 116
const MARGIN = 20
const RAY_MIN = 20
/** so viel länger als der kürzeste darf ein Strahl höchstens werden */
const RAY_RANGE = 320
const TASK_GAP = 8
const SUN_GAP = 34
/** angenommene Größe eines Aufgabenfelds, solange es nicht gemessen ist */
const TASK_GUESS: Size = { w: 170, h: 54 }

export const roomKey = (id: string) => `raum:${id}`
export const taskKey = (id: string) => `aufgabe:${id}`

/** Durchmesser der Sonne: je mehr Aufgaben, desto größer */
export const sunSize = (count: number) => 104 + Math.min(count, 8) * 4

// ---------- Geometrie ----------

export function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w + 2 * gap && Math.abs(a.y - b.y) * 2 < a.h + b.h + 2 * gap
}

const along = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

function hitsCircle(r: Rect, radius: number): boolean {
  const dx = Math.max(0, Math.abs(r.x) - r.w / 2)
  const dy = Math.max(0, Math.abs(r.y) - r.h / 2)
  return dx * dx + dy * dy < radius * radius
}

const ORIGIN: Point = { x: 0, y: 0 }

/** Winkel zwischen zwei Richtungen (0 bis π) */
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

// ---------- Eine Sonne ----------

/**
 * Aufgaben rund um die Sonne (Mitte 0,0), gleichmäßig verteilt; zur Wohnung hin bleibt Platz für den Ast.
 * Erst jede zweite, dann rücken die übrigen so weit hinaus wie nötig: So entstehen kurze und lange Strahlen.
 */
function placeTasks(sizes: Size[], radius: number, outward: number): Rect[] {
  // Ist es zu eng, beginnt der ganze Kranz weiter außen: Dort sind die Lücken zwischen den Strahlen größer
  for (let ray = RAY_MIN; ; ray += 30) {
    const placed = tryTasks(sizes, radius, outward, ray)
    if (placed) return placed
  }
}

function tryTasks(sizes: Size[], radius: number, outward: number, minRay: number): Rect[] | null {
  const n = sizes.length
  const placed: Rect[] = []
  const trunk: Segment = { a: ORIGIN, b: { x: -Math.cos(outward) * 5000, y: -Math.sin(outward) * 5000 } }
  const free = Math.PI - 0.35
  const order = [...sizes.keys()].sort((a, b) => (a % 2) - (b % 2) || a - b)
  const result: Rect[] = new Array(n)
  for (const i of order) {
    const angle = outward + ((2 * i + 1) / n - 1) * free
    const dir = { x: Math.cos(angle), y: Math.sin(angle) }
    let found: Rect | null = null
    for (let d = radius + minRay; d < radius + minRay + RAY_RANGE && !found; d += 8) {
      const r: Rect = { x: dir.x * d, y: dir.y * d, ...sizes[i] }
      const ray = { a: ORIGIN, b: r }
      // Der Strahl wird nur länger: Ist er schon verstellt, hilft auch mehr Abstand nicht
      if (placed.some((p) => crosses(ray, p, 4))) return null
      if (hitsCircle(r, radius + minRay) || crosses(trunk, r, 10)) continue
      if (placed.some((p) => overlaps(p, r, TASK_GAP) || crosses({ a: ORIGIN, b: p }, r, 4))) continue
      found = r
    }
    if (!found) return null
    placed.push(found)
    result[i] = found
  }
  return result
}

// ---------- Ganze Karte ----------

interface Sun {
  id: string
  size: number
  /** Aufgaben um die Sonne, je nach Richtung zur Wohnung (wird erst bei Bedarf berechnet) */
  tasksFor: (angle: number) => Rect[]
}
interface PlacedSun {
  at: Point
  angle: number
  tasks: Rect[]
}

const ANGLES = 40
/** Aufschlag für jedes Feld und jeden Strahl, hinter dem der Ast durchlaufen müsste */
const BEHIND = 45
/** … und für jede fremde Sonne im Weg */
const BEHIND_SUN = 250
/** Aufschlag, wenn schon ein anderer Ast fast in dieselbe Richtung läuft (Bogenmaß) */
const SAME_WAY = 300
const SAME_ANGLE = 0.12
/** freier Raum rund um die Wohnung, damit sich die Äste verteilen können */
const CENTER_GAP = 64
const MIDDLE: Rect = { ...ORIGIN, w: CENTER, h: CENTER }

function makeSun(id: string, sizes: Size[]): Sun {
  const size = sunSize(sizes.length)
  const cache = new Map<number, Rect[]>()
  return {
    id,
    size,
    tasksFor: (angle) => {
      let tasks = cache.get(angle)
      if (!tasks) cache.set(angle, (tasks = placeTasks(sizes, size / 2, angle)))
      return tasks
    },
  }
}

/**
 * Sonnen nacheinander platzieren: jede dort, wo sie die Karte am wenigsten vergrößert (im Seitenverhältnis des
 * Fensters), möglichst mit freiem Weg zur Wohnung (der Ast ist gerade).
 */
function placeSuns(suns: Sun[], arrangement: Arrangement, step: number): Map<string, PlacedSun> {
  const { aspect, order, angles } = arrangement
  const byId = new Map(suns.map((s) => [s.id, s]))
  const rects: Rect[] = []
  const rays: Segment[] = []
  const others: Rect[] = [] // nur die Sonnen
  const out = new Map<string, PlacedSun>()

  for (const id of order) {
    const s = byId.get(id)
    if (!s) continue
    const wanted = angles.get(id)
    let best: PlacedSun | null = null
    let bestCost = Infinity
    for (let i = 0; i < ANGLES; i++) {
      const angle = (i / ANGLES) * 2 * Math.PI
      // Bevorzugte Richtung: nur ausweichen, wenn es dort nicht oder viel schlechter geht
      const off = wanted === undefined ? 0 : turn(angle, wanted)
      const taken = [...out.values()].some((o) => turn(angle, o.angle) < SAME_ANGLE)
      const penalty = off * 400 + (taken ? SAME_WAY : 0)
      if (penalty >= bestCost) continue
      const dir = { x: Math.cos(angle), y: Math.sin(angle) }
      const tasks = s.tasksFor(angle)
      const own: Rect[] = [{ ...ORIGIN, w: s.size, h: s.size }, ...tasks]
      const start = CENTER / 2 + s.size / 2 + 32
      for (let d = start; ; d += step) {
        const at = { x: dir.x * d, y: dir.y * d }
        const reach = own.reduce(
          (m, r) => Math.max(m, (Math.abs(r.x + at.x) + r.w / 2) / aspect, Math.abs(r.y + at.y) + r.h / 2),
          0,
        )
        let cost = reach + 0.25 * Math.hypot(at.x / aspect, at.y) + penalty
        if (cost >= bestCost ) break
        const moved = own.map((r) => ({ ...r, x: r.x + at.x, y: r.y + at.y }))
        if (moved.some((r) => overlaps(r, MIDDLE, CENTER_GAP) || rects.some((o) => overlaps(r, o, SUN_GAP)))) continue
        // Keine Blase auf dem Strahl eines anderen Raums
        if (moved.some((r) => rays.some((l) => crosses(l, r, 6)))) continue
        if (moved.some((r) => rects.some((o) => crosses({ a: at, b: r }, o, 6)))) continue
        const trunk = { a: ORIGIN, b: at }
        cost += BEHIND_SUN * others.filter((o) => crosses(trunk, o)).length
        cost += BEHIND * (rects.filter((o) => crosses(trunk, o)).length + rays.filter((r) => intersects(trunk, r)).length)
        if (cost >= bestCost) break
        bestCost = cost
        best = { at, angle, tasks }
        break
      }
    }
    const { at, tasks } = best!
    out.set(id, best!)
    const moved = tasks.map((r) => ({ ...r, x: r.x + at.x, y: r.y + at.y }))
    const sun = { ...at, w: s.size, h: s.size }
    others.push(sun)
    rects.push(sun, ...moved)
    rays.push(...moved.map((r) => ({ a: at, b: r })))
  }
  return out
}

function rectsOf(suns: Sun[], placed: Map<string, PlacedSun>): Rect[] {
  const all = [MIDDLE]
  for (const s of suns) {
    const p = placed.get(s.id)!
    all.push({ ...p.at, w: s.size, h: s.size }, ...p.tasks.map((r) => ({ ...r, x: r.x + p.at.x, y: r.y + p.at.y })))
  }
  return all
}

function bounds(all: Rect[]) {
  return {
    minX: Math.min(...all.map((r) => r.x - r.w / 2)),
    minY: Math.min(...all.map((r) => r.y - r.h / 2)),
    maxX: Math.max(...all.map((r) => r.x + r.w / 2)),
    maxY: Math.max(...all.map((r) => r.y + r.h / 2)),
  }
}

/** Positionen aller Felder und Linien; sizes = gemessene Größen der Aufgabenfelder */
export function layoutMap(branches: LayoutBranch[], sizes: ReadonlyMap<string, Size>, arrangement: Arrangement): MapLayout {
  const suns = branches.map((b) => makeSun(b.id, b.tasks.map((k) => sizes.get(taskKey(k)) ?? TASK_GUESS)))
  const placed = placeSuns(suns, arrangement, 10)
  const all = rectsOf(suns, placed)
  const box = bounds(all)
  const minX = box.minX - MARGIN
  const minY = box.minY - MARGIN
  const shift = (p: Point): Point => ({ x: p.x - minX, y: p.y - minY })
  const center = shift(ORIGIN)

  const boxes: MapLayout['boxes'] = new Map()
  const lines: Line[] = []
  suns.forEach((s, index) => {
    const { id, color, tasks: keys } = branches[index]
    const own = placed.get(id)!
    const at = shift(own.at)
    boxes.set(roomKey(id), { left: at.x - s.size / 2, top: at.y - s.size / 2 })
    const far = Math.hypot(at.x - center.x, at.y - center.y)
    lines.push({
      key: roomKey(id),
      a: along(center, at, CENTER / 2 / far),
      b: along(center, at, 1 - s.size / 2 / far),
      color,
      trunk: true,
    })
    own.tasks.forEach((r, i) => {
      const key = taskKey(keys[i])
      const p = { x: at.x + r.x, y: at.y + r.y }
      boxes.set(key, { left: p.x - r.w / 2, top: p.y - r.h / 2 })
      // Endet am Rand des Felds: Das ist durchscheinend, sonst liefe die Linie durch die Schrift
      const edge = clip({ a: at, b: p }, { ...r, ...p })?.[0] ?? 1
      lines.push({ key, a: along(at, p, s.size / 2 / Math.hypot(r.x, r.y)), b: along(at, p, edge), color, trunk: false })
    })
  })
  return {
    w: box.maxX + MARGIN - minX,
    h: box.maxY + MARGIN - minY,
    center,
    boxes,
    lines,
  }
}

/**
 * Gute Anordnung für das Fenster (aspect = Breite / Höhe) suchen: verschiedene Reihenfolgen probieren,
 * die kompakteste gewinnt. Rechnet mit geschätzten Größen und allen Aufgaben; layoutMap hält sich an die gefundenen
 * Richtungen, damit die Räume beim Umschalten der Ansicht möglichst an ihrem Platz bleiben.
 */
export function arrange(branches: Array<{ id: string; count: number }>, aspect: number): Arrangement {
  const suns = branches.map((b) => makeSun(b.id, Array.from({ length: b.count }, () => TASK_GUESS)))
  const small = [...branches].sort((a, b) => a.count - b.count).map((b) => b.id)
  const large = [...small].reverse()
  // Abwechselnd klein und groß, dazu weitere gemischte Reihenfolgen (fest, damit es immer gleich aussieht)
  const mixed = small.map((_, i) => (i % 2 ? large[(i - 1) / 2] : small[i / 2]))
  const orders = [small, large, mixed, [...mixed].reverse()]
  for (let k = 1; k <= 8; k++) {
    const key = (id: string) => (small.indexOf(id) * (k * 7 + 3) + k) % (small.length + 0.5)
    orders.push([...small].sort((a, b) => key(a) - key(b)))
  }

  let best: Arrangement = { aspect, order: small, angles: new Map() }
  let bestScale = 0
  for (const order of orders) {
    const placed = placeSuns(suns, { aspect, order, angles: new Map() }, 30)
    const b = bounds(rectsOf(suns, placed))
    const scale = Math.min(aspect / (b.maxX - b.minX), 1 / (b.maxY - b.minY))
    if (scale <= bestScale) continue
    bestScale = scale
    best = { aspect, order, angles: new Map([...placed].map(([id, p]) => [id, p.angle])) }
  }
  return best
}

// ---------- Ausschnitt ----------

export interface Viewport {
  x: number
  y: number
  scale: number
}

export const MIN_SCALE = 0.15
export const MAX_SCALE = 2

/** Zoomen, der Punkt (px, py) im Fenster bleibt dabei stehen */
export function zoomAt(v: Viewport, factor: number, px: number, py: number): Viewport {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor))
  const q = scale / v.scale
  return { x: px - (px - v.x) * q, y: py - (py - v.y) * q, scale }
}

/** Karte so groß wie möglich zeigen; passt sie mit der Mindestgröße min nicht ganz hinein, steht die Wohnung in der Mitte */
export function fitView(frame: Size, map: Size & { center: Point }, min = MIN_SCALE): Viewport {
  const fit = Math.min(1.15, frame.w / map.w, frame.h / map.h)
  const scale = Math.max(min, fit)
  const mid = scale > fit ? map.center : { x: map.w / 2, y: map.h / 2 }
  return { x: frame.w / 2 - mid.x * scale, y: frame.h / 2 - mid.y * scale, scale }
}

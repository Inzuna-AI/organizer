// Geometrie der Mindmap: Rechtecke und Strecken.
import type { Point, Size } from './layout'

export interface Rect extends Point, Size {} // x, y = Mitte
export interface Segment {
  a: Point
  b: Point
}

/** Anteile [t0, t1] der Strecke, die im Rechteck liegen; null = berührt es nicht */
export function clip(s: Segment, r: Rect, gap = 0): [number, number] | null {
  let t0 = 0
  let t1 = 1
  for (const [from, delta, mid, half] of [
    [s.a.x, s.b.x - s.a.x, r.x, r.w / 2 + gap],
    [s.a.y, s.b.y - s.a.y, r.y, r.h / 2 + gap],
  ]) {
    if (delta === 0) {
      if (Math.abs(from - mid) >= half) return null
      continue
    }
    const p = (mid - half - from) / delta
    const q = (mid + half - from) / delta
    t0 = Math.max(t0, Math.min(p, q))
    t1 = Math.min(t1, Math.max(p, q))
    if (t0 >= t1) return null
  }
  return [t0, t1]
}

/** Kreuzen sich zwei Strecken? */
export function intersects(s: Segment, t: Segment): boolean {
  const side = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
  return (
    side(s.a, s.b, t.a) * side(s.a, s.b, t.b) < 0 && side(t.a, t.b, s.a) * side(t.a, t.b, s.b) < 0
  )
}

export const crosses = (s: Segment, r: Rect, gap = 0) => clip(s, r, gap) !== null

import { describe, expect, it } from 'vitest'
import { crosses } from './geometry'
import { arrange, CENTER, fitView, layoutMap, overlaps, roomKey, sunSize, taskKey, zoomAt, type Size } from './layout'

function build(counts: number[], aspect: number) {
  const list = counts.map((count, i) => ({ id: `r${i}`, count }))
  const branches = list.map((b) => ({
    id: b.id,
    color: '#111',
    tasks: Array.from({ length: b.count }, (_, i) => `${b.id}-${i}`),
  }))
  // Unterschiedlich große Felder wie bei echten Titeln
  const sizes = new Map<string, Size>()
  branches.forEach((b) => b.tasks.forEach((t, i) => sizes.set(taskKey(t), { w: 90 + ((i * 37) % 90), h: 38 + ((i * 23) % 50) })))
  const map = layoutMap(branches, sizes, arrange(list, aspect))
  const rects = branches.flatMap((b) => {
    const room = { key: roomKey(b.id), w: sunSize(b.tasks.length), h: sunSize(b.tasks.length) }
    return [room, ...b.tasks.map((t) => ({ key: taskKey(t), ...sizes.get(taskKey(t))! }))].map((r) => {
      const box = map.boxes.get(r.key)!
      return { ...r, x: box.left + r.w / 2, y: box.top + r.h / 2 }
    })
  })
  rects.push({ key: 'mitte', w: CENTER, h: CENTER, ...map.center })
  return { map, rects }
}

describe('layoutMap', () => {
  for (const counts of [[5, 3, 3, 2, 0, 1, 1, 2], [0, 0, 0], [1], [18, 0, 9, 4, 12, 1], [9, 8, 7, 6, 6, 5, 4, 4, 3, 3, 2, 2, 1, 0]]) {
    for (const aspect of [0.6, 1.8]) {
      it(`${counts.join('/')} bei ${aspect}: nichts überdeckt sich, kein Strahl läuft durch ein Feld`, () => {
        const { map, rects } = build(counts, aspect)
        rects.forEach((a, i) => {
          // Sonne und eigene Aufgaben: Die Sonne ist rund, ihre Ecken zählen nicht
          const own = (r: { key: string }) => a.key.startsWith('raum') && r.key.startsWith(`aufgabe:${a.key.slice(5)}-`)
          rects.slice(i + 1).forEach((b) => {
            const dx = Math.max(0, Math.abs(a.x - b.x) - b.w / 2)
            const dy = Math.max(0, Math.abs(a.y - b.y) - b.h / 2)
            const hit = own(b) ? Math.hypot(dx, dy) < a.w / 2 : overlaps(a, b)
            expect(hit, `${a.key} / ${b.key}`).toBe(false)
          })
          expect(a.x - a.w / 2).toBeGreaterThanOrEqual(0)
          expect(a.y - a.h / 2).toBeGreaterThanOrEqual(0)
          expect(a.x + a.w / 2).toBeLessThanOrEqual(map.w)
          expect(a.y + a.h / 2).toBeLessThanOrEqual(map.h)
        })
        // Nur die Äste zu den Räumen dürfen hinter Feldern durchlaufen
        for (const l of map.lines.filter((x) => !x.trunk)) {
          for (const r of rects) {
            // Sonnen und Wohnung sind Kreise: Ihre Ecken darf eine Linie berühren
            if (r.key === l.key || r.key.startsWith('raum') || r.key === 'mitte') continue
            expect(crosses(l, r), `${l.key} durch ${r.key}`).toBe(false)
          }
        }
      })
    }
  }

  it('keine zwei Äste liegen aufeinander', () => {
    for (const aspect of [0.6, 1.8]) {
      const { map } = build([9, 8, 7, 6, 6, 5, 4, 4, 3, 3, 2, 2, 1, 0], aspect)
      const angles = map.lines
        .filter((l) => l.trunk)
        .map((l) => Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x))
        .sort((a, b) => a - b)
      angles.slice(1).forEach((a, i) => expect(a - angles[i]).toBeGreaterThan(0.1))
    }
  })

  it('nutzt am PC die Breite und am Handy die Höhe', () => {
    const wide = build([5, 3, 3, 2, 0, 1, 1, 2], 1.8).map
    const tall = build([5, 3, 3, 2, 0, 1, 1, 2], 0.6).map
    expect(wide.w / wide.h).toBeGreaterThan(1.2)
    expect(tall.w / tall.h).toBeLessThan(1)
  })

  it('bleibt auch mit 14 Räumen und 60 Aufgaben kompakt', () => {
    const { map } = build([9, 8, 7, 6, 6, 5, 4, 4, 3, 3, 2, 2, 1, 0], 1.8)
    expect(fitView({ w: 1150, h: 620 }, map).scale).toBeGreaterThan(0.4)
  })

  it('kommt ohne Räume zurecht', () => {
    const { map } = build([], 1.5)
    expect(map.lines).toEqual([])
    expect(map.w).toBeGreaterThan(CENTER)
  })
})

describe('Ausschnitt', () => {
  it('Zoomen hält den Punkt fest', () => {
    const v = zoomAt({ x: 10, y: 20, scale: 1 }, 1.5, 100, 100)
    expect((100 - v.x) / v.scale).toBeCloseTo(90)
    expect(zoomAt(v, 100, 0, 0).scale).toBe(2)
  })

  it('zeigt alles, sonst die Wohnung in der Mitte', () => {
    const map = { w: 800, h: 1000, center: { x: 300, y: 400 } }
    const all = fitView({ w: 400, h: 600 }, map)
    expect(all.scale).toBe(0.5)
    expect(all.x + 400 * all.scale).toBeCloseTo(200)
    const start = fitView({ w: 400, h: 600 }, map, 0.75)
    expect(start.x + 300 * start.scale).toBeCloseTo(200)
    expect(start.y + 400 * start.scale).toBeCloseTo(300)
  })
})

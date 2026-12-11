// Reihenfolge der Abschnitte in „Heute“ (pro Gerät gespeichert, Pref `todayOrder`)

export type TodaySection = 'events' | 'meal' | 'overdue' | 'today' | 'period' | 'shopping' | 'notes' | 'links' | 'done'

/** pcOnly: Kacheln, die es nur am PC gibt (auf dem Handy liegen sie eine Leiste weiter) */
export const TODAY_SECTIONS: Array<{ key: TodaySection; label: string; pcOnly?: boolean }> = [
  { key: 'events', label: '📅 Termine heute' },
  { key: 'meal', label: '🍽️ Mittagessen' },
  { key: 'overdue', label: '⚠️ Überfällig' },
  { key: 'today', label: '☐ Aufgaben heute' },
  { key: 'period', label: '🗓️ Im Zeitraum' },
  { key: 'shopping', label: '🛒 Einkauf', pcOnly: true },
  { key: 'notes', label: '📝 Notizen', pcOnly: true },
  { key: 'links', label: '📥 Inbox & Morgen' },
  { key: 'done', label: '✓ Erledigt heute' },
]

export const DEFAULT_ORDER: TodaySection[] = TODAY_SECTIONS.map((s) => s.key)

/**
 * Gespeicherte Reihenfolge bereinigen: unbekannte/doppelte Einträge fallen weg,
 * fehlende (z. B. neue Abschnitte späterer Versionen) kommen an ihrer Standardposition dazu.
 */
export function normalizeOrder(saved: unknown): TodaySection[] {
  const known = new Set<string>(DEFAULT_ORDER)
  const out: TodaySection[] = []
  if (Array.isArray(saved)) {
    for (const k of saved) if (typeof k === 'string' && known.has(k) && !out.includes(k as TodaySection)) out.push(k as TodaySection)
  }
  DEFAULT_ORDER.forEach((k, i) => {
    if (out.includes(k)) return
    // hinter den Vorgänger aus der Standardreihenfolge einsortieren
    const prev = DEFAULT_ORDER.slice(0, i).reverse().find((p) => out.includes(p))
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, k)
  })
  return out
}

/**
 * Kacheln am PC auf Spalten verteilen: der Reihe nach immer in die bisher kürzeste (bei Gleichstand die linke).
 * `height` ist eine geschätzte Höhe pro Abschnitt. Nie mehr Spalten als Kacheln.
 */
export function toColumns(keys: TodaySection[], count: number, height: (k: TodaySection) => number): TodaySection[][] {
  const cols = Array.from({ length: Math.max(1, Math.min(count, keys.length)) }, () => ({
    keys: [] as TodaySection[],
    height: 0,
  }))
  for (const k of keys) {
    const target = cols.reduce((min, c) => (c.height < min.height ? c : min))
    target.keys.push(k)
    target.height += height(k)
  }
  return cols.map((c) => c.keys)
}

// ---------- Eigene Anordnung der Kacheln am PC (Pref `todayTiles`, je Spaltenzahl) ----------

/** Spaltenzahl → Spalten mit allen Abschnitten, auch gerade ausgeblendeten (z. B. „Überfällig“) */
export type TileLayouts = Partial<Record<number, TodaySection[][]>>

export function locateTile(columns: TodaySection[][], key: TodaySection): { column: number; index: number } | null {
  const column = columns.findIndex((c) => c.includes(key))
  return column < 0 ? null : { column, index: columns[column].indexOf(key) }
}

/**
 * Anordnung bereinigen: genau `count` Spalten, Unbekanntes und Doppeltes fällt weg,
 * fehlende Abschnitte kommen hinter ihren Standard-Vorgänger.
 */
export function completeLayout(saved: unknown, count: number): TodaySection[][] {
  const known = new Set<unknown>(DEFAULT_ORDER)
  const seen = new Set<unknown>()
  const source: unknown[] = Array.isArray(saved) ? saved : []
  const columns = Array.from({ length: count }, (_, i) => {
    const col: unknown = source[i]
    return (Array.isArray(col) ? col : []).filter((k): k is TodaySection => {
      if (!known.has(k) || seen.has(k)) return false
      seen.add(k)
      return true
    })
  })
  DEFAULT_ORDER.forEach((k, i) => {
    if (seen.has(k)) return
    seen.add(k)
    const prev = i > 0 ? locateTile(columns, DEFAULT_ORDER[i - 1]) : null
    if (prev) columns[prev.column].splice(prev.index + 1, 0, k)
    else columns[0].unshift(k)
  })
  return columns
}

/** Gespeicherte Anordnungen lesen, Unbrauchbares weglassen */
export function parseLayouts(saved: unknown): TileLayouts {
  const out: TileLayouts = {}
  if (!saved || typeof saved !== 'object') return out
  for (const [count, columns] of Object.entries(saved)) {
    const n = Number(count)
    if (Number.isInteger(n) && n >= 2 && n <= 4 && Array.isArray(columns)) out[n] = completeLayout(columns, n)
  }
  return out
}

/**
 * Kachel verschieben. `index` zählt nur die sichtbaren Kacheln der Zielspalte ohne die bewegte;
 * ausgeblendete behalten ihren Platz.
 */
export function moveTile(
  layout: TodaySection[][],
  visible: ReadonlySet<TodaySection>,
  key: TodaySection,
  column: number,
  index: number,
): TodaySection[][] {
  const next = layout.map((c) => c.filter((k) => k !== key))
  const target = next[column]
  const shown = target.filter((k) => visible.has(k))
  const at = index < shown.length ? target.indexOf(shown[index]) : shown.length > 0 ? target.indexOf(shown[shown.length - 1]) + 1 : 0
  target.splice(at, 0, key)
  return next
}

/** Zeilenweise Reihenfolge einer Anordnung, Ausgangspunkt für eine andere Spaltenzahl (Fenster größer/kleiner) */
export function readingOrder(layout: TodaySection[][]): TodaySection[] {
  const rows = Math.max(0, ...layout.map((c) => c.length))
  return Array.from({ length: rows }, (_, r) => layout.flatMap((c) => c.slice(r, r + 1))).flat()
}

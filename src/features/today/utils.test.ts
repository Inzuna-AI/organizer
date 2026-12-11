import { describe, expect, it } from 'vitest'
import { moveEntry } from '@/lib/order'
import {
  completeLayout,
  DEFAULT_ORDER,
  moveTile,
  normalizeOrder,
  parseLayouts,
  readingOrder,
  toColumns,
  type TodaySection,
} from './utils'

describe('Reihenfolge der Abschnitte', () => {
  it('ohne Speicherstand: Standard', () => {
    expect(normalizeOrder(null)).toEqual(DEFAULT_ORDER)
    expect(normalizeOrder('kaputt')).toEqual(DEFAULT_ORDER)
  })

  it('übernimmt gespeicherte Reihenfolge, entfernt Unbekanntes und Doppeltes', () => {
    const saved = ['done', 'today', 'x', 'today', 'events', 'overdue', 'period', 'links']
    expect(normalizeOrder(saved)).toEqual(['done', 'today', 'events', 'meal', 'overdue', 'period', 'shopping', 'notes', 'links'])
  })

  it('fehlende Abschnitte kommen hinter ihren Standard-Vorgänger', () => {
    expect(normalizeOrder(['done', 'today', 'events'])).toEqual(['done', 'today', 'period', 'shopping', 'notes', 'links', 'events', 'meal', 'overdue'])
  })

  it('verschieben', () => {
    expect(moveEntry(['events', 'overdue', 'today'] as never, 2, -1)).toEqual(['events', 'today', 'overdue'])
    const o = DEFAULT_ORDER
    expect(moveEntry(o, 0, -1)).toBe(o)
    expect(moveEntry(o, o.length - 1, 1)).toBe(o)
  })
})

describe('Kacheln auf Spalten verteilen', () => {
  const height = (k: string) => ({ events: 2, meal: 1, today: 6, period: 3 })[k] ?? 1

  it('der Reihe nach in die kürzeste Spalte', () => {
    expect(toColumns(['events', 'meal', 'today', 'period', 'links'], 3, height)).toEqual([
      ['events', 'links'],
      ['meal', 'period'],
      ['today'],
    ])
  })

  it('nie mehr Spalten als Kacheln, mindestens eine', () => {
    expect(toColumns(['today', 'links'], 4, height)).toEqual([['today'], ['links']])
    expect(toColumns([], 3, height)).toEqual([[]])
  })
})

describe('Eigene Anordnung der Kacheln', () => {
  const layout: TodaySection[][] = [['events', 'overdue', 'today'], ['meal', 'period'], []]
  const visible = new Set<TodaySection>(['events', 'today', 'meal', 'period'])

  it('verschieben: Ziel zählt nur sichtbare Kacheln, ausgeblendete behalten ihren Platz', () => {
    expect(moveTile(layout, visible, 'period', 0, 1)).toEqual([['events', 'overdue', 'period', 'today'], ['meal'], []])
    expect(moveTile(layout, visible, 'events', 0, 1)).toEqual([['overdue', 'today', 'events'], ['meal', 'period'], []])
    expect(moveTile(layout, visible, 'meal', 1, 1)).toEqual([['events', 'overdue', 'today'], ['period', 'meal'], []])
  })

  it('in eine leere Spalte, ohne das Original zu verändern', () => {
    expect(moveTile(layout, visible, 'today', 2, 0)).toEqual([['events', 'overdue'], ['meal', 'period'], ['today']])
    expect(layout[0]).toEqual(['events', 'overdue', 'today'])
  })

  it('vervollständigen: genau so viele Spalten, jeder Abschnitt genau einmal', () => {
    const full = completeLayout([['today', 'x', 'today'], ['events', 'today'], null, ['notes']], 3)
    expect(full).toHaveLength(3)
    expect(full.flat().sort()).toEqual([...DEFAULT_ORDER].sort())
    expect(full[0][0]).toBe('today')
    expect(full[1].slice(0, 3)).toEqual(['events', 'meal', 'overdue'])
    expect(completeLayout(null, 2).flat()).toEqual(DEFAULT_ORDER)
  })

  it('Speicherstand lesen: Unbrauchbares fällt weg', () => {
    expect(parseLayouts(null)).toEqual({})
    expect(parseLayouts({ 1: [[]], 9: [[]], x: [[]], 2: 'kaputt' })).toEqual({})
    expect(parseLayouts({ 3: layout })[3]?.[1]).toEqual(['meal', 'period', 'shopping', 'notes', 'links', 'done'])
  })

  it('zeilenweise Reihenfolge für eine andere Spaltenzahl', () => {
    expect(readingOrder(layout)).toEqual(['events', 'meal', 'overdue', 'period', 'today'])
  })
})

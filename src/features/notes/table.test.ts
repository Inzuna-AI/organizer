import { describe, expect, it } from 'vitest'
import {
  cleanTables,
  firstCell,
  insertColumn,
  insertRow,
  moveColumn,
  moveRow,
  newTable,
  removeColumn,
  removeRow,
  setCell,
} from './table'

const rows = [
  ['Was', 'Preis'],
  ['Zelt', '120 €'],
  ['Lampe', '15 €'],
]

describe('Tabellen', () => {
  it('neue Tabelle: Kopfzeile und zwei Zeilen mit zwei Spalten', () => {
    expect(newTable().rows).toEqual([['', ''], ['', ''], ['', '']])
  })

  it('ändert nur die eine Zelle', () => {
    expect(setCell(rows, 1, 1, '99 €')).toEqual([rows[0], ['Zelt', '99 €'], rows[2]])
    expect(rows[1][1]).toBe('120 €')
  })

  it('fügt Zeilen und Spalten ein', () => {
    expect(insertRow(rows, 1)[1]).toEqual(['', ''])
    expect(insertRow(rows, 3)).toHaveLength(4)
    expect(insertColumn(rows, 1)[0]).toEqual(['Was', '', 'Preis'])
    expect(insertColumn(rows, 2)[2]).toEqual(['Lampe', '15 €', ''])
  })

  it('löscht Zeilen und Spalten, aber nie die letzte', () => {
    expect(removeRow(rows, 1)).toEqual([rows[0], rows[2]])
    expect(removeColumn(rows, 0)).toEqual([['Preis'], ['120 €'], ['15 €']])
    expect(removeRow([['a']], 0)).toEqual([['a']])
    expect(removeColumn([['a'], ['b']], 0)).toEqual([['a'], ['b']])
  })

  it('verschiebt Zeilen und Spalten', () => {
    expect(moveRow(rows, 2, -1).map((r) => r[0])).toEqual(['Was', 'Lampe', 'Zelt'])
    expect(moveColumn(rows, 0, 1)[1]).toEqual(['120 €', 'Zelt'])
    expect(moveColumn(rows, 1, 1)).toEqual(rows)
  })

  it('verwirft leere Tabellen', () => {
    expect(cleanTables(undefined)).toBeUndefined()
    expect(cleanTables([newTable()])).toBeUndefined()
    const t = { id: 't', rows }
    expect(cleanTables([newTable(), t])).toEqual([t])
  })

  it('findet die erste ausgefüllte Zelle', () => {
    expect(firstCell(undefined)).toBe('')
    expect(firstCell([newTable(), { id: 't', rows: [['', ' Preis ']] }])).toBe('Preis')
  })
})

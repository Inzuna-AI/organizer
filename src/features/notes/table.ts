// Tabellen in Notizen: reine Logik. Alle Funktionen liefern neue Zeilen, `rows[0]` ist die Kopfzeile.
import type { NoteTable } from '@/types/data'
import { uuid } from '@/lib/records'
import { moveEntry } from '@/lib/order'

export type Rows = string[][]

/** Neue Tabelle: Kopfzeile und zwei leere Zeilen mit zwei Spalten */
export function newTable(): NoteTable {
  return { id: uuid(), rows: Array.from({ length: 3 }, () => ['', '']) }
}

export function setCell(rows: Rows, r: number, c: number, value: string): Rows {
  return rows.map((row, i) => (i === r ? row.map((v, j) => (j === c ? value : v)) : row))
}

/** Leere Zeile vor Position `at` einfügen */
export function insertRow(rows: Rows, at: number): Rows {
  return [...rows.slice(0, at), (rows[0] ?? ['']).map(() => ''), ...rows.slice(at)]
}

/** Leere Spalte vor Position `at` einfügen */
export function insertColumn(rows: Rows, at: number): Rows {
  return rows.map((row) => [...row.slice(0, at), '', ...row.slice(at)])
}

/** Die letzte verbliebene Zeile bzw. Spalte bleibt stehen. */
export function removeRow(rows: Rows, r: number): Rows {
  return rows.length > 1 ? rows.filter((_, i) => i !== r) : rows
}

export function removeColumn(rows: Rows, c: number): Rows {
  return (rows[0]?.length ?? 0) > 1 ? rows.map((row) => row.filter((_, j) => j !== c)) : rows
}

export function moveRow(rows: Rows, r: number, delta: number): Rows {
  return moveEntry(rows, r, delta)
}

export function moveColumn(rows: Rows, c: number, delta: number): Rows {
  return rows.map((row) => moveEntry(row, c, delta))
}

export function isEmptyTable(t: NoteTable): boolean {
  return t.rows.every((row) => row.every((v) => !v.trim()))
}

/** Leere Tabellen nicht speichern; keine übrig = Feld entfällt */
export function cleanTables(tables: NoteTable[] | undefined): NoteTable[] | undefined {
  const real = (tables ?? []).filter((t) => !isEmptyTable(t))
  return real.length > 0 ? real : undefined
}

/** Erste ausgefüllte Zelle (Überschrift für Zettel ohne Titel und Text) */
export function firstCell(tables: NoteTable[] | undefined): string {
  for (const t of tables ?? []) {
    for (const row of t.rows) for (const v of row) if (v.trim()) return v.trim()
  }
  return ''
}

// Einkaufszettel: reine Logik (Sortierung, Vorschläge, Reihenfolge).
import type { ShoppingItem, ShoppingList } from '@/types/data'

/** Vergleichsschlüssel für Artikelnamen: „ Milch “ = „milch“ */
export function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase('de-DE').replace(/\s+/g, ' ')
}

export function sortLists(lists: ShoppingList[]): ShoppingList[] {
  return [...lists].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'de'))
}

/** Offene Artikel (aktuelle Liste) in manueller Reihenfolge. */
export function sortOpen(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((i) => !i.checked && !i.later).sort((a, b) => a.sortOrder - b.sortOrder)
}

/** „Nächster Einkauf“: zurückgestellte Artikel in der Reihenfolge, in der sie dazukamen. */
export function sortLater(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((i) => !i.checked && i.later).sort((a, b) => a.sortOrder - b.sortOrder)
}

/** Erledigte Artikel, zuletzt abgehakter zuerst. */
export function sortChecked(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((i) => i.checked).sort((a, b) => (b.checkedAt ?? '').localeCompare(a.checkedAt ?? ''))
}

export interface ListItems {
  open: ShoppingItem[]
  later: ShoppingItem[]
  checked: ShoppingItem[]
}

/** Nicht gelöschte Artikel einer Liste, aufgeteilt in offen, „Nächster Einkauf“ und erledigt. */
export function splitItems(items: ShoppingItem[], listId: string): ListItems {
  const inList = items.filter((i) => !i.deleted && i.listId === listId)
  return { open: sortOpen(inList), later: sortLater(inList), checked: sortChecked(inList) }
}

/** sortOrder für einen Artikel am Ende der offenen Artikel (bzw. von „Nächster Einkauf“). */
export function nextOpenSortOrder(items: ShoppingItem[], listId: string, later = false): number {
  let max = 0
  for (const i of items) {
    if (!i.deleted && !i.checked && !!i.later === later && i.listId === listId) max = Math.max(max, i.sortOrder)
  }
  return max + 1
}

export interface TripList {
  id: string
  name: string
  /** offene Artikel (ohne „Nächster Einkauf“) */
  open: number
}

/** Listen mit Zahl der offenen Artikel, in der Reihenfolge von `lists` */
export function listCounts(lists: ShoppingList[], items: ShoppingItem[]): TripList[] {
  const open = new Map<string, number>()
  for (const i of items) {
    if (!i.deleted && !i.checked && !i.later) open.set(i.listId, (open.get(i.listId) ?? 0) + 1)
  }
  return lists.map((l) => ({ id: l.id, name: l.name, open: open.get(l.id) ?? 0 }))
}

/** Für die Auswahl „Wohin geht es heute?“: Listen mit offenen Artikeln zuerst, sonst bisherige Reihenfolge */
export function tripChoices(counts: TripList[]): TripList[] {
  return [...counts.filter((l) => l.open > 0), ...counts.filter((l) => l.open === 0)]
}

export type AddPlan = { kind: 'exists'; id: string } | { kind: 'reopen'; id: string } | { kind: 'create' }

/**
 * Was beim Hinzufügen passiert: Steht der Artikel schon offen auf der Liste, nichts.
 * Liegt er unter „Nächster Einkauf“, wird er auf die aktuelle Liste geholt (bzw. bleibt dort, wenn er
 * ebenfalls für später gedacht ist). Ist er abgehakt, wird er wieder geöffnet statt doppelt angelegt.
 * Sonst neu anlegen.
 */
export function planAdd(items: ShoppingItem[], listId: string, name: string, later = false): AddPlan {
  const key = nameKey(name)
  const same = items.filter((i) => !i.deleted && i.listId === listId && nameKey(i.name) === key)
  const open = same.find((i) => !i.checked && !i.later)
  if (open) return { kind: 'exists', id: open.id }
  const waiting = same.find((i) => !i.checked && i.later)
  if (waiting) return later ? { kind: 'exists', id: waiting.id } : { kind: 'reopen', id: waiting.id }
  const checked = sortChecked(same)[0]
  if (checked) return { kind: 'reopen', id: checked.id }
  return { kind: 'create' }
}

export interface Suggestion {
  name: string
  quantity: string
  note: string
  /** Abgehakter Artikel dieser Liste, der wieder geöffnet wird (bzw. aus „Nächster Einkauf“ geholt) */
  reopenId: string | null
  /** Liegt unter „Nächster Einkauf“ */
  later: boolean
}

/**
 * Vorschläge beim Tippen: aus früheren Artikeln (abgehakt, auch bereits entfernte),
 * ohne die, die gerade offen auf der Liste stehen. Treffer am Wortanfang zuerst.
 */
export function suggest(items: ShoppingItem[], listId: string, query: string, limit = 5): Suggestion[] {
  const q = nameKey(query)
  if (!q) return []
  const openKeys = new Set(
    items.filter((i) => !i.deleted && !i.checked && !i.later && i.listId === listId).map((i) => nameKey(i.name)),
  )
  const byKey = new Map<string, { s: Suggestion; score: number; when: string }>()
  for (const i of items) {
    const key = nameKey(i.name)
    if (!key || openKeys.has(key) || key === q) continue
    if (!i.deleted && !i.checked && !i.later) continue
    if (i.noSuggest) continue
    const pos = key.indexOf(q)
    if (pos < 0) continue
    const wordStart = pos === 0 || key[pos - 1] === ' ' || key[pos - 1] === '-'
    const score = pos === 0 ? 0 : wordStart ? 1 : 2
    const reopen = !i.deleted && i.listId === listId ? i.id : null
    const later = !!reopen && !i.checked && !!i.later
    const when = i.checkedAt ?? i.updatedAt
    const prev = byKey.get(key)
    // „Nächster Einkauf“ vor Wiederöffnen, das vor neuem Eintrag, sonst der zuletzt verwendete
    const rank = (x: { reopenId: string | null; later: boolean }) => (x.later ? 2 : x.reopenId ? 1 : 0)
    const mine = rank({ reopenId: reopen, later })
    if (!prev || mine > rank(prev.s) || (mine === rank(prev.s) && when > prev.when)) {
      byKey.set(key, {
        s: { name: i.name.trim(), quantity: i.quantity, note: i.note, reopenId: reopen, later },
        score,
        when,
      })
    }
  }
  return [...byKey.values()]
    .sort((a, b) => a.score - b.score || b.when.localeCompare(a.when))
    .slice(0, limit)
    .map((x) => x.s)
}

/**
 * Vorschlag löschen: betrifft alle früheren Artikel dieses Namens, egal auf welcher Liste. Abgehakte verschwinden
 * dabei auch aus „Erledigt“. Was noch gebraucht wird (offen, „Nächster Einkauf“), bleibt stehen.
 * Ergebnis: Änderungen je Datensatz.
 */
export function planForget(items: ShoppingItem[], name: string): Map<string, Partial<ShoppingItem>> {
  const key = nameKey(name)
  const changes = new Map<string, Partial<ShoppingItem>>()
  for (const i of items) {
    if (nameKey(i.name) !== key || i.noSuggest) continue
    if (i.deleted || i.checked) changes.set(i.id, { deleted: true, noSuggest: true })
    else if (i.later) changes.set(i.id, { noSuggest: true })
  }
  return changes
}

/**
 * Artikel auf eine andere Liste verschieben (ans Ende, „Nächster Einkauf“ bleibt „Nächster Einkauf“).
 * Steht er dort schon offen, werden beide zusammengefasst: Mengen mit „ + “, der verschobene entfällt.
 * Ergebnis: Änderungen je Datensatz; leer = nichts zu tun.
 */
export function planMove(items: ShoppingItem[], id: string, targetListId: string): Map<string, Partial<ShoppingItem>> {
  const changes = new Map<string, Partial<ShoppingItem>>()
  const item = items.find((i) => i.id === id && !i.deleted)
  if (!item || item.listId === targetListId) return changes
  const later = !item.checked && !!item.later
  const key = nameKey(item.name)
  const { open, later: waiting } = splitItems(items, targetListId)
  const twin = item.checked ? undefined : [...open, ...waiting].find((i) => nameKey(i.name) === key)
  if (!twin) {
    changes.set(id, { listId: targetListId, sortOrder: nextOpenSortOrder(items, targetListId, later) })
    return changes
  }
  const merged: Partial<ShoppingItem> = {
    quantity: [twin.quantity, item.quantity].filter(Boolean).join(' + '),
    note: [...new Set([twin.note, item.note].filter(Boolean))].join(', '),
  }
  // Einer der beiden wird jetzt gebraucht → auf die aktuelle Liste
  if (twin.later && !later) {
    merged.later = false
    merged.sortOrder = nextOpenSortOrder(items, targetListId)
  }
  changes.set(twin.id, merged)
  changes.set(id, { deleted: true })
  return changes
}

/** Neue Reihenfolge (offene Artikel oder Listen) → nur geänderte sortOrder-Werte (1..n). */
export function reorderChanges(open: Array<{ id: string; sortOrder: number }>, orderedIds: string[]): Map<string, number> {
  const current = new Map(open.map((i) => [i.id, i.sortOrder]))
  const changes = new Map<string, number>()
  orderedIds.forEach((id, idx) => {
    if (current.has(id) && current.get(id) !== idx + 1) changes.set(id, idx + 1)
  })
  return changes
}

export interface ListPreview {
  list: ShoppingList
  items: ShoppingItem[]
  /** offene Artikel insgesamt */
  openCount: number
  /** offene Artikel, die nicht gezeigt werden */
  more: number
}

/**
 * Vorschau für „Heute“: pro Liste die ersten offenen Artikel in ihrer Reihenfolge, Listen ohne Artikel entfallen.
 * `ticked` = in der Vorschau abgehakte Artikel, die an ihrem Platz stehen bleiben (und nicht als offen zählen).
 */
export function previewLists(
  lists: ShoppingList[],
  items: ShoppingItem[],
  ticked: ReadonlySet<string>,
  max = 8,
): ListPreview[] {
  return lists
    .map((list) => {
      const all = items
        .filter((i) => !i.deleted && i.listId === list.id && (i.checked ? ticked.has(i.id) : !i.later))
        .sort((a, b) => a.sortOrder - b.sortOrder)
      const shown = all.slice(0, max)
      return {
        list,
        items: shown,
        openCount: all.filter((i) => !i.checked).length,
        more: all.slice(max).filter((i) => !i.checked).length,
      }
    })
    .filter((p) => p.items.length > 0)
}

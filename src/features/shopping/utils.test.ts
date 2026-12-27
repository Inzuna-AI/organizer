import { describe, expect, it } from 'vitest'
import type { ShoppingItem, ShoppingList } from '@/types/data'
import { listCounts, tripChoices, nameKey, nextOpenSortOrder, planAdd, planForget, planMove, previewLists, reorderChanges, splitItems, suggest } from './utils'

let n = 0
function item(p: Partial<ShoppingItem>): ShoppingItem {
  n++
  return {
    id: `i${n}`,
    updatedAt: '2026-11-19T10:00:00.000Z',
    deleted: false,
    createdBy: null,
    updatedBy: null,
    listId: 'L',
    name: `Artikel ${n}`,
    quantity: '',
    note: '',
    checked: false,
    checkedAt: null,
    sortOrder: n,
    ...p,
  }
}

describe('nameKey', () => {
  it('ignoriert Groß-/Kleinschreibung und Leerzeichen', () => {
    expect(nameKey('  Milch  ')).toBe('milch')
    expect(nameKey('Äpfel  rot')).toBe('äpfel rot')
  })
})

describe('splitItems', () => {
  it('offene nach sortOrder, erledigte nach checkedAt absteigend, nur diese Liste', () => {
    const items = [
      item({ id: 'a', sortOrder: 2 }),
      item({ id: 'b', sortOrder: 1 }),
      item({ id: 'c', checked: true, checkedAt: '2026-11-19T09:00:00Z' }),
      item({ id: 'd', checked: true, checkedAt: '2026-11-19T11:00:00Z' }),
      item({ id: 'e', listId: 'X' }),
      item({ id: 'f', deleted: true }),
    ]
    const { open, checked } = splitItems(items, 'L')
    expect(open.map((i) => i.id)).toEqual(['b', 'a'])
    expect(checked.map((i) => i.id)).toEqual(['d', 'c'])
  })
})

describe('previewLists', () => {
  const list = (id: string): ShoppingList => ({ ...item({}), id, name: id, sortOrder: 1 })
  const none = new Set<string>()

  it('erste offene Artikel je Liste, ohne „Nächster Einkauf“, leere Listen entfallen', () => {
    const items = [
      item({ id: 'a', sortOrder: 2 }),
      item({ id: 'b', sortOrder: 1 }),
      item({ id: 'c', sortOrder: 3 }),
      item({ later: true }),
      item({ checked: true }),
      item({ deleted: true }),
      item({ listId: 'X', checked: true }),
    ]
    const [p, ...rest] = previewLists([list('L'), list('X')], items, none, 2)
    expect(rest).toEqual([])
    expect([p.items.map((i) => i.id), p.openCount, p.more]).toEqual([['b', 'a'], 3, 1])
  })

  it('hier Abgehaktes bleibt an seinem Platz, zählt aber nicht als offen', () => {
    const items = [item({ id: 'a', sortOrder: 1, checked: true }), item({ id: 'b', sortOrder: 2 })]
    const [p] = previewLists([list('L')], items, new Set(['a']))
    expect([p.items.map((i) => i.id), p.openCount, p.more]).toEqual([['a', 'b'], 1, 0])
  })
})

describe('nextOpenSortOrder', () => {
  it('hängt hinter den höchsten offenen Artikel an', () => {
    const items = [item({ sortOrder: 3 }), item({ sortOrder: 9, checked: true }), item({ sortOrder: 12, listId: 'X' })]
    expect(nextOpenSortOrder(items, 'L')).toBe(4)
    expect(nextOpenSortOrder([], 'L')).toBe(1)
  })
})

describe('planAdd', () => {
  it('erkennt offene, öffnet abgehakte wieder und legt sonst neu an', () => {
    const items = [
      item({ id: 'm', name: 'Milch' }),
      item({ id: 'b', name: 'Brot', checked: true, checkedAt: '2026-11-18T10:00:00Z' }),
      item({ id: 'k', name: 'Käse', deleted: true, checked: true }),
    ]
    expect(planAdd(items, 'L', ' milch ')).toEqual({ kind: 'exists', id: 'm' })
    expect(planAdd(items, 'L', 'BROT')).toEqual({ kind: 'reopen', id: 'b' })
    expect(planAdd(items, 'L', 'Käse')).toEqual({ kind: 'create' })
    expect(planAdd(items, 'X', 'Milch')).toEqual({ kind: 'create' })
  })
})

describe('suggest', () => {
  const items = [
    item({ id: 'o', name: 'Milch' }), // offen → kein Vorschlag
    item({ id: 'h', name: 'Hafermilch', checked: true, checkedAt: '2026-11-18T10:00:00Z' }),
    item({ id: 'mz', name: 'Mozzarella', checked: true, checkedAt: '2026-11-17T10:00:00Z', quantity: '2' }),
    item({ id: 'mo', name: 'Möhren', deleted: true, checked: true, checkedAt: '2026-11-10T10:00:00Z' }),
    item({ id: 'x', name: 'Mehl', checked: true, listId: 'X', checkedAt: '2026-11-16T10:00:00Z' }),
  ]

  it('Treffer am Anfang zuerst, offene ausgeschlossen', () => {
    const s = suggest(items, 'L', 'm')
    expect(s.map((x) => x.name)).toEqual(['Mozzarella', 'Mehl', 'Möhren', 'Hafermilch'])
  })

  it('abgehakte dieser Liste werden wieder geöffnet, andere neu angelegt', () => {
    const s = suggest(items, 'L', 'm')
    expect(s.find((x) => x.name === 'Mozzarella')?.reopenId).toBe('mz')
    expect(s.find((x) => x.name === 'Möhren')?.reopenId).toBeNull()
    expect(s.find((x) => x.name === 'Mozzarella')?.quantity).toBe('2')
  })

  it('leere Eingabe → keine Vorschläge, exakter Treffer wird nicht vorgeschlagen', () => {
    expect(suggest(items, 'L', '  ')).toEqual([])
    expect(suggest(items, 'L', 'mehl')).toEqual([])
  })

  it('gleicher Name nur einmal, Wiederöffnen bevorzugt', () => {
    const dup = [
      item({ id: 'a', name: 'Eier', deleted: true, checked: true, checkedAt: '2026-11-19T10:00:00Z' }),
      item({ id: 'b', name: 'eier', checked: true, checkedAt: '2026-11-01T10:00:00Z' }),
    ]
    const s = suggest(dup, 'L', 'ei')
    expect(s).toHaveLength(1)
    expect(s[0].reopenId).toBe('b')
  })
})

describe('planForget', () => {
  const items = [
    item({ id: 'a', name: 'Mlich', checked: true, checkedAt: '2026-11-18T10:00:00Z' }),
    item({ id: 'b', name: 'mlich ', deleted: true, listId: 'X' }),
    item({ id: 'c', name: 'Mlich', later: true, listId: 'X' }),
    item({ id: 'd', name: 'Mlich', listId: 'Y' }),
    item({ id: 'e', name: 'Milch', checked: true, checkedAt: '2026-11-18T10:00:00Z' }),
  ]
  const changes = planForget(items, 'Mlich')
  const after = items.map((i) => ({ ...i, ...changes.get(i.id) }))

  it('Vorschlag verschwindet, andere Namen bleiben', () => {
    expect(suggest(items, 'L', 'm').map((s) => s.name)).toContain('Mlich')
    expect(suggest(after, 'L', 'm').map((s) => s.name)).toEqual(['Milch'])
  })

  it('offene und zurückgestellte Artikel bleiben auf ihrer Liste', () => {
    expect(changes.has('d')).toBe(false)
    expect(after.filter((i) => !i.deleted).map((i) => i.id)).toEqual(['c', 'd', 'e'])
  })

  it('neu eingetippt und abgehakt wird der Name wieder vorgeschlagen', () => {
    const again = [...after, item({ id: 'n', name: 'Mlich', checked: true, checkedAt: '2026-11-20T10:00:00Z' })]
    expect(suggest(again, 'L', 'ml').map((s) => s.reopenId)).toEqual(['n'])
  })
})

describe('reorderChanges', () => {
  it('liefert nur geänderte Positionen', () => {
    const open = [item({ id: 'a', sortOrder: 1 }), item({ id: 'b', sortOrder: 2 }), item({ id: 'c', sortOrder: 3 })]
    expect([...reorderChanges(open, ['a', 'c', 'b'])]).toEqual([
      ['c', 2],
      ['b', 3],
    ])
    expect(reorderChanges(open, ['a', 'b', 'c']).size).toBe(0)
  })
})

describe('„Nächster Einkauf“', () => {
  it('eigener Bereich, nicht unter offen; eigene sortOrder', () => {
    const items = [
      item({ id: 'a', sortOrder: 1 }),
      item({ id: 'l1', later: true, sortOrder: 7 }),
      item({ id: 'l2', later: true, sortOrder: 3 }),
      item({ id: 'c', later: true, checked: true, checkedAt: '2026-11-19T09:00:00Z' }),
    ]
    const { open, later, checked } = splitItems(items, 'L')
    expect(open.map((i) => i.id)).toEqual(['a'])
    expect(later.map((i) => i.id)).toEqual(['l2', 'l1'])
    expect(checked.map((i) => i.id)).toEqual(['c'])
    expect(nextOpenSortOrder(items, 'L')).toBe(2)
    expect(nextOpenSortOrder(items, 'L', true)).toBe(8)
  })

  it('planAdd holt zurückgestellte auf die Liste bzw. erkennt sie beim Anlegen für später', () => {
    const items = [item({ id: 'm', name: 'Milch', later: true })]
    expect(planAdd(items, 'L', 'milch')).toEqual({ kind: 'reopen', id: 'm' })
    expect(planAdd(items, 'L', 'milch', true)).toEqual({ kind: 'exists', id: 'm' })
  })

  it('suggest schlägt zurückgestellte vor (mit reopenId, vor abgehakten)', () => {
    const items = [
      item({ id: 'c', name: 'Milch', checked: true, checkedAt: '2026-11-19T10:00:00Z' }),
      item({ id: 'm', name: 'milch', later: true }),
    ]
    const s = suggest(items, 'L', 'mi')
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ reopenId: 'm', later: true })
  })
})

describe('planMove', () => {
  it('hängt den Artikel ans Ende der anderen Liste', () => {
    const items = [item({ id: 'a' }), item({ id: 'b', listId: 'X', sortOrder: 4 })]
    expect([...planMove(items, 'a', 'X')]).toEqual([['a', { listId: 'X', sortOrder: 5 }]])
  })

  it('gleiche Liste, unbekannt oder gelöscht: nichts zu tun', () => {
    const items = [item({ id: 'a' }), item({ id: 'weg', deleted: true })]
    expect(planMove(items, 'a', 'L').size).toBe(0)
    expect(planMove(items, 'fehlt', 'X').size).toBe(0)
    expect(planMove(items, 'weg', 'X').size).toBe(0)
  })

  it('zurückgestellte bleiben zurückgestellt', () => {
    const items = [
      item({ id: 'a', later: true }),
      item({ id: 'b', listId: 'X', sortOrder: 9 }),
      item({ id: 'c', listId: 'X', sortOrder: 2, later: true }),
    ]
    expect(planMove(items, 'a', 'X').get('a')).toEqual({ listId: 'X', sortOrder: 3 })
  })

  it('fasst mit einem gleichen offenen Artikel zusammen, ohne Menge oder Notiz zu verlieren', () => {
    const items = [
      item({ id: 'a', name: 'Milch', quantity: '2 l', note: 'frisch' }),
      item({ id: 'b', listId: 'X', name: ' milch', quantity: '1 l', note: 'laktosefrei' }),
    ]
    const c = planMove(items, 'a', 'X')
    expect(c.get('b')).toEqual({ quantity: '1 l + 2 l', note: 'laktosefrei, frisch' })
    expect(c.get('a')).toEqual({ deleted: true })
  })

  it('holt den gleichen Artikel aus „Nächster Einkauf“, wenn er jetzt gebraucht wird', () => {
    const items = [
      item({ id: 'a', name: 'Milch' }),
      item({ id: 'b', listId: 'X', name: 'Milch', later: true }),
      item({ id: 'c', listId: 'X', name: 'Brot', sortOrder: 7 }),
    ]
    expect(planMove(items, 'a', 'X').get('b')).toMatchObject({ later: false, sortOrder: 8 })
  })

  it('abgehakte gleiche Artikel auf der Zielliste stören nicht', () => {
    const items = [item({ id: 'a', name: 'Milch' }), item({ id: 'b', listId: 'X', name: 'Milch', checked: true })]
    expect([...planMove(items, 'a', 'X').keys()]).toEqual(['a'])
  })
})

describe('Listen für den heutigen Einkauf', () => {
  const lists = ['dm', 'lidl', 'rewe'].map(
    (id, k): ShoppingList => ({
      id,
      name: id,
      sortOrder: k,
      updatedAt: '',
      deleted: false,
      createdBy: null,
      updatedBy: null,
    }),
  )

  it('zählt nur Offenes auf der aktuellen Liste, Listen mit Artikeln stehen vorn', () => {
    const counts = listCounts(lists, [
      item({ listId: 'lidl' }),
      item({ listId: 'lidl', checked: true }),
      item({ listId: 'rewe' }),
      item({ listId: 'rewe' }),
      item({ listId: 'rewe', later: true }),
      item({ listId: 'dm', deleted: true }),
    ])
    expect(counts.map((l) => [l.id, l.open])).toEqual([
      ['dm', 0],
      ['lidl', 1],
      ['rewe', 2],
    ])
    expect(tripChoices(counts).map((l) => l.id)).toEqual(['lidl', 'rewe', 'dm'])
  })
})

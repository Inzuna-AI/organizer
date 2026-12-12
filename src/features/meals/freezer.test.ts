import { describe, expect, it } from 'vitest'
import type { FreezerItem, Meal, Recipe } from '@/types/data'
import { freezerDue, freezerRemindDate } from '@/lib/freezer'
import { adjustCount, ageLabel, freezerMatches, mealsVerb, dueFreezer, freezeId, freezerContents, plannedFreezes, searchFreezer, syncFreezeEntry } from './freezer'
import { EMPTY_RECIPE } from './utils'

const base = { updatedAt: '2026-11-01T00:00:00Z', deleted: false, createdBy: null, updatedBy: null }

function fz(id: string, title: string, extra: Partial<FreezerItem> = {}): FreezerItem {
  return { ...base, id, title, count: 2, frozenAt: '2026-11-01', note: '', ...extra }
}

function meal(date: string, extra: Partial<Meal> = {}): Meal {
  return { ...base, id: `mittag:${date}`, date, recipeId: 'r1', text: '', note: '', ...extra }
}

const gulasch: Recipe = { ...base, ...EMPTY_RECIPE, id: 'r1', title: 'Gulasch' }
const recipes = new Map([[gulasch.id, gulasch]])

describe('Tiefkühlfach', () => {
  it('Wiedervorlage 2 Monate nach dem Einfrieren, Monatsende begrenzt', () => {
    expect(freezerRemindDate({ frozenAt: '2026-10-12' })).toBe('2026-12-12')
    expect(freezerRemindDate({ frozenAt: '2026-12-31' })).toBe('2027-02-28')
    expect(freezerRemindDate({ frozenAt: '2026-10-12', remindAt: '2027-01-12' })).toBe('2027-01-12')
    expect(freezerDue(fz('a', 'A', { frozenAt: '2026-10-12' }), '2026-12-11')).toBe(false)
    expect(freezerDue(fz('a', 'A', { frozenAt: '2026-10-12' }), '2026-12-12')).toBe(true)
  })

  it('zählt in ganzen Essen, bei 0 gelöscht, +1 belebt wieder', () => {
    let list = adjustCount([fz('a', 'A', { count: 1 })], 'a', -1, 'me')
    expect(list[0]).toMatchObject({ count: 0, deleted: true })
    list = adjustCount(list, 'a', 1, 'me')
    expect(list[0]).toMatchObject({ count: 1, deleted: false, updatedBy: 'me' })
    expect(adjustCount(list, 'x', 1, 'me')).toEqual(list)
  })

  it('Inhalt, geplantes Einfrieren und fällige Wiedervorlagen', () => {
    const list = [
      fz('neu', 'Suppe', { frozenAt: '2026-12-01' }),
      fz('alt', 'Gulasch', { frozenAt: '2026-09-01' }),
      fz('leer', 'Leer', { count: 0, deleted: true }),
      fz('bald', 'Chili', { frozenAt: '2026-12-15' }),
    ]
    expect(freezerContents(list, '2026-12-12').map((f) => f.id)).toEqual(['alt', 'neu'])
    expect(plannedFreezes(list, '2026-12-12').map((f) => f.id)).toEqual(['bald'])
    expect(dueFreezer(list, '2026-12-12').map((f) => f.id)).toEqual(['alt'])
    expect(searchFreezer(list, 'gulasch').map((f) => f.id)).toEqual(['alt'])
  })

  it('Einfrieren aus dem Essensplan legt einen Eintrag am Tag an', () => {
    const next = meal('2026-12-14', { freeze: 3 })
    const list = syncFreezeEntry([], '2026-12-14', null, next, recipes, 'me')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: freezeId('2026-12-14'), title: 'Gulasch', count: 3, frozenAt: '2026-12-14', recipeId: 'r1' })
  })

  it('Herunter gezähltes Fach bleibt, wenn nur der Tag geändert wird', () => {
    const prev = meal('2026-12-14', { freeze: 3 })
    const list = [fz(freezeId('2026-12-14'), 'Gulasch', { count: 1, frozenAt: '2026-12-14' })]
    const out = syncFreezeEntry(list, '2026-12-14', prev, { ...prev, note: 'mehr Paprika' }, recipes, 'me')
    expect(out[0].count).toBe(1)
    // Aufgebraucht bleibt aufgebraucht
    const empty = [{ ...list[0], count: 0, deleted: true }]
    expect(syncFreezeEntry(empty, '2026-12-14', prev, { ...prev, note: 'x' }, recipes, 'me')).toEqual(empty)
    // Neue Anzahl wird übernommen
    expect(syncFreezeEntry(list, '2026-12-14', prev, { ...prev, freeze: 2 }, recipes, 'me')[0].count).toBe(2)
  })

  it('Nichts mehr einfrieren oder Tag geleert: Eintrag wird gelöscht', () => {
    const prev = meal('2026-12-14', { freeze: 2 })
    const list = syncFreezeEntry([], '2026-12-14', null, prev, recipes, 'me')
    expect(syncFreezeEntry(list, '2026-12-14', prev, null, recipes, 'me')[0].deleted).toBe(true)
    expect(syncFreezeEntry(list, '2026-12-14', prev, { ...prev, freeze: undefined }, recipes, 'me')[0].deleted).toBe(true)
  })

  it('Alter als Text', () => {
    expect(ageLabel('2026-12-12', '2026-12-12')).toBe('seit heute')
    expect(ageLabel('2026-12-02', '2026-12-12')).toBe('seit 10 Tagen')
    expect(ageLabel('2026-11-10', '2026-12-12')).toBe('seit 4 Wochen')
    expect(ageLabel('2026-09-12', '2026-12-12')).toBe('seit 2 Monaten')
  })

  it('Gericht im Tiefkühlfach: verknüpft oder gleicher Name, nicht das am Tag selbst Eingefrorene', () => {
    const list = [
      fz('a', 'gulasch ', { frozenAt: '2026-11-01' }),
      fz('b', 'Eintopf', { recipeId: 'r1', frozenAt: '2026-10-01' }),
      fz(freezeId('2026-12-14'), 'Gulasch', { frozenAt: '2026-12-14' }),
      fz('c', 'Suppe'),
    ]
    expect(freezerMatches(list, gulasch, '2026-12-14').map((f) => f.id)).toEqual(['b', 'a'])
    expect(freezerMatches(list, { id: 'x', title: 'Chili' }, '2026-12-14')).toEqual([])
  })

  it('Grammatik bei einem Essen', () => {
    expect(mealsVerb(1, 'kommt', 'kommen')).toBe('1 Essen kommt')
    expect(mealsVerb(2, 'kommt', 'kommen')).toBe('2 Essen kommen')
  })
})

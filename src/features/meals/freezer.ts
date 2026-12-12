// Tiefkühlfach: reine Logik (Einfrieren aus dem Essensplan, Auftauen, Zählen in ganzen Essen).
import type { FreezerItem, Meal, Recipe } from '@/types/data'
import { freezerRemindDate, inFreezer } from '@/lib/freezer'
import { newBase, tombstone, touch } from '@/lib/records'
import { matches, normalize } from '@/lib/text'
import { mealTitle } from './utils'

/** Deterministische id des Eintrags, der beim Einfrieren aus dem Essensplan entsteht */
export function freezeId(date: string): string {
  return `einfrieren:${date}`
}

/**
 * Anzahl eines Eintrags ändern. Bei 0 wird er gelöscht (Tombstone mit count 0),
 * ein gelöschter Eintrag lebt bei +n wieder auf. Unbekannte id → unverändert.
 */
export function adjustCount(freezer: FreezerItem[], id: string, delta: number, me: string | null): FreezerItem[] {
  return freezer.map((f) => {
    if (f.id !== id) return f
    const count = Math.max(0, (f.deleted ? 0 : f.count) + delta)
    return count === 0 ? touch(f, me, { count: 0, deleted: true }) : touch(f, me, { count, deleted: false })
  })
}

/**
 * Eintrag `einfrieren:<Datum>` an das Mittagessen anpassen (prev = Stand vorher, next = Stand nachher, gelöscht = null).
 * Die Anzahl wird nur übernommen, wenn sich `freeze` geändert hat; so bleibt ein später herunter gezähltes Fach erhalten,
 * wenn z. B. nur die Notiz des Tages geändert wird.
 */
export function syncFreezeEntry(
  freezer: FreezerItem[],
  date: string,
  prev: Meal | null,
  next: Meal | null,
  recipes: Map<string, Recipe>,
  me: string | null,
): FreezerItem[] {
  const id = freezeId(date)
  const cur = freezer.find((f) => f.id === id)
  const before = prev?.freeze ?? 0
  const after = next?.freeze ?? 0
  if (next && after > 0) {
    const values = { title: mealTitle(next, recipes), recipeId: next.recipeId, frozenAt: date }
    if (!cur) return [...freezer, { ...newBase(me), id, note: '', count: after, ...values }]
    if (before !== after) return freezer.map((f) => (f.id === id ? touch(f, me, { ...values, count: after, deleted: false }) : f))
    if (cur.deleted) return freezer
    return freezer.map((f) => (f.id === id ? touch(f, me, values) : f))
  }
  if (before > 0 && cur && !cur.deleted) return freezer.map((f) => (f.id === id ? tombstone(f, me) : f))
  return freezer
}

/** Was liegt im Tiefkühlfach (bis einschließlich `day` eingefroren)? Älteste zuerst. */
export function freezerContents(list: FreezerItem[], day: string): FreezerItem[] {
  return list.filter((f) => inFreezer(f, day)).sort(byAge)
}

/**
 * Liegt ein Gericht (noch) im Tiefkühlfach? Verknüpft oder mit gleichem Namen (ohne Groß-/Kleinschreibung, Umlaute).
 * Was an `day` selbst eingefroren wird, zählt nicht. Ältester Eintrag zuerst.
 */
export function freezerMatches(list: FreezerItem[], recipe: Pick<Recipe, 'id' | 'title'>, day: string): FreezerItem[] {
  const title = normalize(recipe.title.trim())
  return freezerContents(list, day).filter(
    (f) => f.id !== freezeId(day) && (f.recipeId === recipe.id || normalize(f.title.trim()) === title),
  )
}

/** Fürs Einfrieren geplant (Datum liegt nach heute) */
export function plannedFreezes(list: FreezerItem[], today: string): FreezerItem[] {
  return list.filter((f) => !f.deleted && f.count > 0 && f.frozenAt > today).sort(byAge)
}

const byAge = (a: FreezerItem, b: FreezerItem) =>
  a.frozenAt.localeCompare(b.frozenAt) || a.title.localeCompare(b.title, 'de')

/** Wiedervorlage fällig: liegt seit 2 Monaten (bzw. bis zur gesetzten Wiedervorlage) drin */
export function dueFreezer(list: FreezerItem[], today: string): FreezerItem[] {
  return freezerContents(list, today).filter((f) => freezerRemindDate(f) <= today)
}

/** Summe der Essen */
export function countMeals(list: FreezerItem[]): number {
  return list.reduce((n, f) => n + f.count, 0)
}

/** „1 Essen kommt“ / „3 Essen kommen“ */
export function mealsVerb(n: number, singular: string, plural: string): string {
  return `${mealsLabel(n)} ${n === 1 ? singular : plural}`
}

/** „1 Essen“ / „3 Essen“ */
export function mealsLabel(n: number): string {
  return `${n} Essen`
}

/** „seit 3 Tagen“, „seit 2 Wochen“, „seit 3 Monaten“ */
export function ageLabel(frozenAt: string, today: string): string {
  const days = Math.round((Date.parse(today) - Date.parse(frozenAt)) / 86_400_000)
  if (days < 0) return ''
  if (days === 0) return 'seit heute'
  if (days === 1) return 'seit gestern'
  if (days < 14) return `seit ${days} Tagen`
  if (days < 60) return `seit ${Math.floor(days / 7)} Wochen`
  const months = Math.floor(days / 30.4)
  return months < 24 ? `seit ${months} Monaten` : `seit ${Math.floor(months / 12)} Jahren`
}

/** Suche über Name und Notiz */
export function searchFreezer(list: FreezerItem[], query: string): FreezerItem[] {
  if (!normalize(query)) return []
  return list.filter((f) => !f.deleted && f.count > 0 && matches(normalize(`${f.title} ${f.note}`), query)).sort(byAge)
}

// Essensplaner: Daten lesen (Hooks) und ändern (Aktionen).
// Jedes Gericht und jedes Mittagessen ist ein eigener Datensatz und wird beim Sync einzeln zusammengeführt.
import { useMemo } from 'react'
import type { DataFile, FreezerItem, Meal, Recipe } from '@/types/data'
import { addDays, nowIso } from '@/lib/dates'
import { newBase, tombstone, touch, updateById } from '@/lib/records'
import { addMonths } from '@/lib/recurrence'
import { currentPersonId, updateData, useAppStore } from '@/store'
import { cleanRecipe, isDish, mealId, mealsByDate, sortRecipes, soonList, weekDates, weekStart, type RecipeDraft } from './utils'
import { adjustCount, syncFreezeEntry } from './freezer'

/** Alle Gerichte inkl. gelöschter (geplante Mittagessen zeigen auch gelöschte Gerichte noch an) */
export function useAllRecipes(): Recipe[] {
  const recipes = useAppStore((s) => s.data?.recipes)
  return useMemo(() => recipes ?? [], [recipes])
}

/** Nicht gelöschte Gerichte (ohne Grundrezepte), alphabetisch */
export function useRecipes(): Recipe[] {
  const all = useAllRecipes()
  return useMemo(() => sortRecipes(all.filter((r) => !r.deleted && isDish(r))), [all])
}

/** Nicht gelöschte Grundrezepte (Saucen, Dressings …), alphabetisch */
export function useBasics(): Recipe[] {
  const all = useAllRecipes()
  return useMemo(() => sortRecipes(all.filter((r) => !r.deleted && !isDish(r))), [all])
}

/** Merkliste „Bald mal wieder“ */
export function useSoonRecipes(): Recipe[] {
  const all = useAllRecipes()
  return useMemo(() => soonList(all), [all])
}

export function useRecipeMap(): Map<string, Recipe> {
  const all = useAllRecipes()
  return useMemo(() => new Map(all.map((r) => [r.id, r])), [all])
}

export function useRecipe(id: string | null): Recipe | null {
  return useAppStore((s) => (id ? (s.data?.recipes?.find((r) => r.id === id && !r.deleted) ?? null) : null))
}

export function useAllMeals(): Meal[] {
  const meals = useAppStore((s) => s.data?.meals)
  return useMemo(() => meals ?? [], [meals])
}

/** Geplante Mittagessen nach Datum */
export function useMealsByDate(): Map<string, Meal> {
  const meals = useAllMeals()
  return useMemo(() => mealsByDate(meals), [meals])
}

export const recipeActions = {
  /** Neues Gericht anlegen, gibt seine id zurück. */
  create(draft: RecipeDraft): string {
    const me = currentPersonId()
    const recipe: Recipe = { ...newBase(me), ...cleanRecipe(draft) }
    updateData((d) => ({ ...d, recipes: [...(d.recipes ?? []), recipe] }))
    return recipe.id
  },

  save(id: string, draft: RecipeDraft) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, recipes: updateById<Recipe>(d.recipes, id, me, cleanRecipe(draft)) }))
  },

  toggleFavorite(id: string) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, recipes: updateById<Recipe>(d.recipes, id, me, (r) => ({ favorite: !r.favorite })) }))
  },

  /** Auf die Merkliste „Bald mal wieder“ setzen bzw. herunternehmen */
  toggleSoon(id: string) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, recipes: updateById<Recipe>(d.recipes, id, me, (r) => ({ soon: r.soon ? null : nowIso() })) }))
  },

  /** Löschen; bereits geplante Mittagessen zeigen den Namen weiter an */
  remove(id: string) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, recipes: d.recipes.map((r) => (r.id === id ? tombstone(r, me) : r)) }))
  },
}

export interface MealInput {
  recipeId: string | null
  text: string
  note: string
  /** Davon einfrieren (Anzahl Essen); fehlt = wie bisher, 0 = nichts */
  freeze?: number
  /** Aus dem Tiefkühlfach; fehlt = bleibt, solange Gericht/Text gleich sind; null = nicht aus dem Tiefkühlfach */
  thawId?: string | null
}

const alivePlanned = (meals: Meal[], date: string): Meal | null => mealsByDate(meals).get(date) ?? null

/** Mittagessen eines Tages setzen (anlegen, ändern oder einen gelöschten Eintrag wiederbeleben) */
function setMeal(meals: Meal[], date: string, input: MealInput, me: string | null): Meal[] {
  const id = mealId(date)
  const prev = alivePlanned(meals, date)
  const sameDish = !!prev && prev.recipeId === input.recipeId && (input.recipeId || prev.text === input.text.trim())
  const freeze = input.freeze !== undefined ? input.freeze : (prev?.freeze ?? 0)
  const thawId = input.thawId !== undefined ? input.thawId : sameDish ? prev?.thawId : null
  const values: Partial<Meal> = {
    recipeId: input.recipeId,
    text: input.recipeId ? '' : input.text.trim(),
    note: input.note.trim(),
    freeze: freeze > 0 ? freeze : undefined,
    thawId: thawId || undefined,
  }
  const cur = meals.find((m) => m.id === id)
  if (!cur) return [...meals, { ...newBase(me), id, date, recipeId: null, text: '', note: '', ...values }]
  return meals.map((m) => (m.id === id ? touch(m, me, { ...values, deleted: false }) : m))
}

function clearMeal(meals: Meal[], date: string, me: string | null): Meal[] {
  const id = mealId(date)
  return meals.map((m) => (m.id === id && !m.deleted ? tombstone(m, me) : m))
}

const inputOf = (m: Meal): MealInput => ({
  recipeId: m.recipeId,
  text: m.text,
  note: m.note,
  freeze: m.freeze ?? 0,
  thawId: m.thawId ?? null,
})

/** Einen Tag ändern und das Tiefkühlfach mitziehen (Einfrieren-Eintrag, aufgetautes Essen zurück bzw. abziehen) */
function changeDay(d: DataFile, date: string, change: (meals: Meal[]) => Meal[], me: string | null): DataFile {
  const meals = d.meals ?? []
  const prev = alivePlanned(meals, date)
  const nextMeals = change(meals)
  const next = alivePlanned(nextMeals, date)
  const recipes = new Map((d.recipes ?? []).map((r) => [r.id, r]))
  let freezer = syncFreezeEntry(d.freezer ?? [], date, prev, next, recipes, me)
  const before = prev?.thawId
  const after = next?.thawId
  if (before !== after) {
    if (before) freezer = adjustCount(freezer, before, 1, me)
    if (after) freezer = adjustCount(freezer, after, -1, me)
  }
  return { ...d, meals: nextMeals, freezer }
}

export const mealActions = {
  set(date: string, input: MealInput) {
    const me = currentPersonId()
    if (!input.recipeId && !input.text.trim()) return mealActions.clear(date)
    updateData((d) => {
      const out = changeDay(d, date, (meals) => setMeal(meals, date, input, me), me)
      // Ein gemerktes Gericht ist mit dem Planen erledigt
      const r = input.recipeId ? d.recipes?.find((x) => x.id === input.recipeId) : null
      const recipes = r?.soon ? updateById<Recipe>(d.recipes, r.id, me, { soon: null }) : d.recipes
      return { ...out, recipes }
    })
  },

  clear(date: string) {
    const me = currentPersonId()
    updateData((d) => changeDay(d, date, (meals) => clearMeal(meals, date, me), me))
  },

  /** Wie viele Essen von diesem Tag eingefroren werden (0 = keins) */
  setFreeze(date: string, count: number) {
    const me = currentPersonId()
    updateData((d) => {
      const meal = alivePlanned(d.meals ?? [], date)
      if (!meal) return d
      return changeDay(d, date, (meals) => setMeal(meals, date, { ...inputOf(meal), freeze: Math.max(0, count) }, me), me)
    })
  },

  /** Ein Essen aus dem Tiefkühlfach für diesen Tag auftauen (zieht eins ab; ein vorher aufgetautes kommt zurück) */
  thaw(date: string, item: FreezerItem) {
    const me = currentPersonId()
    updateData((d) => {
      const recipe = item.recipeId ? d.recipes?.find((r) => r.id === item.recipeId && !r.deleted) : null
      const prev = alivePlanned(d.meals ?? [], date)
      const input: MealInput = {
        recipeId: recipe ? recipe.id : null,
        text: recipe ? '' : item.title,
        note: prev?.note ?? '',
        freeze: 0,
        thawId: item.id,
      }
      return changeDay(d, date, (meals) => setMeal(meals, date, input, me), me)
    })
  },

  /** Auf einen anderen Tag verschieben; steht dort schon etwas, werden die Tage getauscht. */
  move(from: string, to: string) {
    if (from === to) return
    const me = currentPersonId()
    updateData((d) => {
      const byDate = mealsByDate(d.meals ?? [])
      const a = byDate.get(from)
      if (!a) return d
      const b = byDate.get(to)
      const recipes = new Map((d.recipes ?? []).map((r) => [r.id, r]))
      let meals = setMeal(d.meals, to, inputOf(a), me)
      meals = b ? setMeal(meals, from, inputOf(b), me) : clearMeal(meals, from, me)
      // Aufgetautes wandert mit (Anzahl bleibt), der Einfrieren-Eintrag hängt am Datum
      let freezer = syncFreezeEntry(d.freezer ?? [], from, a, alivePlanned(meals, from), recipes, me)
      freezer = syncFreezeEntry(freezer, to, b ?? null, alivePlanned(meals, to), recipes, me)
      return { ...d, meals, freezer }
    })
  },
}

// ---------- Tiefkühlfach ----------

/** Alle Einträge inkl. gelöschter */
export function useFreezer(): FreezerItem[] {
  const list = useAppStore((s) => s.data?.freezer)
  return useMemo(() => list ?? [], [list])
}

export function useFreezerItem(id: string | null): FreezerItem | null {
  return useAppStore((s) => (id ? (s.data?.freezer?.find((f) => f.id === id && !f.deleted) ?? null) : null))
}

export interface FreezerDraft {
  title: string
  count: number
  frozenAt: string
  note: string
  recipeId: string | null
}

const cleanFreezer = (f: FreezerDraft) => ({
  title: f.title.trim(),
  count: Math.max(1, Math.round(f.count)),
  frozenAt: f.frozenAt,
  note: f.note.trim(),
  recipeId: f.recipeId,
})

export const freezerActions = {
  create(draft: FreezerDraft): string {
    const me = currentPersonId()
    const item: FreezerItem = { ...newBase(me), ...cleanFreezer(draft) }
    updateData((d) => ({ ...d, freezer: [...(d.freezer ?? []), item] }))
    return item.id
  },

  save(id: string, draft: FreezerDraft) {
    const me = currentPersonId()
    updateData((d) => ({
      ...d,
      freezer: updateById<FreezerItem>(d.freezer ?? [], id, me, (f) => ({
        ...cleanFreezer(draft),
        // Neues Einfrierdatum = neue Wiedervorlage
        remindAt: f.frozenAt === draft.frozenAt ? f.remindAt : undefined,
      })),
    }))
  },

  /** +1 / −1 Essen; bei 0 verschwindet der Eintrag */
  change(id: string, delta: number) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, freezer: adjustCount(d.freezer ?? [], id, delta, me) }))
  },

  /** Wiedervorlage „Später wieder erinnern“: in einem Monat */
  snooze(id: string, today: string) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, freezer: updateById<FreezerItem>(d.freezer ?? [], id, me, { remindAt: addMonths(today, 1) }) }))
  },

  remove(id: string) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, freezer: (d.freezer ?? []).map((f) => (f.id === id ? tombstone(f, me) : f)) }))
  },

  /** Gelöschten Eintrag wiederherstellen („Rückgängig“) */
  restore(item: FreezerItem) {
    const me = currentPersonId()
    updateData((d) => ({ ...d, freezer: updateById<FreezerItem>(d.freezer ?? [], item.id, me, { count: item.count, deleted: false }) }))
  },
}

/** Wird der Essensplaner genutzt (Gerichte vorhanden oder heute/morgen bzw. diese Woche etwas geplant)? Für „Heute“ */
export function useMealsInUse(today: string, week: boolean): boolean {
  const byDate = useMealsByDate()
  const days = [today, addDays(today, 1), ...(week ? weekDates(weekStart(today)) : [])]
  return useRecipes().length > 0 || days.some((d) => byDate.has(d))
}

import { Link } from 'react-router'
import { addDays, formatYmd, weekdayShort } from '@/lib/dates'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { useMealsByDate, useRecipeMap } from '../store'
import { kindIcon, mealTitle, weekDates, weekStart } from '../utils'

interface Props {
  today: string
  open: boolean
  onToggle: () => void
}

/** Kachel in „Heute“ am PC: Mittagessen der ganzen laufenden Woche, sonntags zusätzlich der Montag */
export function MealsWeekSection({ today, open, onToggle }: Props) {
  const byDate = useMealsByDate()
  const recipes = useRecipeMap()
  const days = weekDates(weekStart(today))
  if (days[6] === today) days.push(addDays(today, 1))

  return (
    <CollapsibleSection
      title="Essensplan der Woche"
      icon="🍽️"
      open={open}
      onToggle={onToggle}
      extra={
        <Link to="/essen" className="text-xs text-brand-700">
          Wochenplan
        </Link>
      }
    >
      <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {days.map((date) => {
          const meal = byDate.get(date)
          const recipe = meal?.recipeId ? recipes.get(meal.recipeId) : null
          const isToday = date === today
          return (
            <li key={date}>
              <Link
                to={`/essen/tag/${date}`}
                aria-current={isToday ? 'date' : undefined}
                className={`flex min-h-11 items-center gap-3 px-3 py-2 text-sm ${isToday ? 'bg-brand-50' : 'active:bg-slate-50'} ${
                  date < today ? 'opacity-60' : ''
                }`}
              >
                <span className={`w-16 shrink-0 ${isToday ? 'font-semibold text-brand-700' : 'text-slate-500'}`}>
                  {weekdayShort(date)} {formatYmd(date).slice(0, 6)}
                </span>
                {meal ? (
                  <span className="min-w-0 flex-1 font-medium break-words">
                    {recipe?.kind && kindIcon(recipe.kind) ? `${kindIcon(recipe.kind)} ` : ''}
                    {mealTitle(meal, recipes)}
                  </span>
                ) : (
                  <span className="text-slate-400">＋ planen</span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </CollapsibleSection>
  )
}

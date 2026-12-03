// Personen-Helfer für App und notify (rein, ohne Store).
import type { Person } from '@/types/data'

/** Kinder ohne eigenes Gerät: Ihre Aufgaben und Termine gelten für alle anderen als „meine“. */
export function sharedPersonIds(persons: Pick<Person, 'id' | 'deleted' | 'child'>[] | undefined): string[] {
  return (persons ?? []).filter((p) => !p.deleted && p.child).map((p) => p.id)
}

/** Betrifft etwas mit diesen Personen mich? Mir zugeordnet oder einem Kind (shared). */
export function concernsMe(ids: string[], meId: string | null, shared: string[] = []): boolean {
  return (!!meId && ids.includes(meId)) || ids.some((id) => shared.includes(id))
}

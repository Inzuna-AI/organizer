/** Eintrag an Position i um delta (−1 = nach oben, +1 = nach unten) verschieben */
export function moveEntry<T>(order: T[], i: number, delta: number): T[] {
  const j = i + delta
  if (i < 0 || j < 0 || i >= order.length || j >= order.length) return order
  const next = [...order]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

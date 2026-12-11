import { useSyncExternalStore } from 'react'

// Kacheln am PC: 2 Spalten ab 1024 px (Grenze der PC-Ansicht), 3 auf üblichen Laptops, 4 auf großen
const STEPS = [1024, 1360, 1680].map((px) => `(min-width: ${px}px)`)

function subscribe(cb: () => void) {
  const queries = STEPS.map((q) => window.matchMedia(q))
  queries.forEach((q) => q.addEventListener('change', cb))
  return () => queries.forEach((q) => q.removeEventListener('change', cb))
}

/** Anzahl der Spalten in „Heute“: Handy 1, PC 2 bis 4 je nach Fensterbreite */
export function useColumns(): number {
  return useSyncExternalStore(
    subscribe,
    () => 1 + STEPS.filter((q) => window.matchMedia(q).matches).length,
    () => 1,
  )
}

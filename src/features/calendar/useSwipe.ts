import { useMemo, useRef, type RefObject, type TouchEvent } from 'react'
import { swipeAxis, swipeResult } from './utils'

/** Am Bildschirmrand gehört das Wischen dem Handy (Zurück-Geste) */
const EDGE_PX = 24

/**
 * Wischen nach links/rechts zum Blättern. Senkrecht wird weiter gescrollt, Verschieben per langem Drücken
 * hat Vorrang (`cancel` beim Start aufrufen).
 */
export function useSwipe(ref: RefObject<HTMLElement | null>, onSwipe: (dir: 1 | -1) => void) {
  const state = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  const callback = useRef(onSwipe)
  callback.current = onSwipe

  return useMemo(() => {
    const cancel = () => {
      state.current = null
    }
    return {
      cancel,
      handlers: {
        onTouchStart(e: TouchEvent) {
          const t = e.touches[0]
          const edge = t.clientX < EDGE_PX || t.clientX > window.innerWidth - EDGE_PX
          state.current = e.touches.length === 1 && !edge ? { x: t.clientX, y: t.clientY, axis: null } : null
        },
        onTouchMove(e: TouchEvent) {
          const s = state.current
          if (!s || s.axis) return
          const t = e.touches[0]
          s.axis = swipeAxis(t.clientX - s.x, t.clientY - s.y)
          // FullCalendar hält das Wischen sonst für den Anfang eines Verschiebens oder für einen Klick auf den Tag.
          // Ein Scroll-Ereignis bricht beides ab (es bubbelt nicht, andere Zuhörer merken nichts).
          if (s.axis === 'x') ref.current?.dispatchEvent(new Event('scroll'))
        },
        onTouchEnd(e: TouchEvent) {
          const s = state.current
          state.current = null
          if (s?.axis !== 'x') return
          const dir = swipeResult(e.changedTouches[0].clientX - s.x)
          if (dir) callback.current(dir)
        },
        onTouchCancel: cancel,
      },
    }
  }, [ref])
}

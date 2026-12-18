import { useCallback, useEffect, useRef, type RefObject } from 'react'

/** So nah (px) am sichtbaren Rand beginnt das Scrollen */
const ZONE = 70
/** Höchstes Tempo in px pro Sekunde */
const MAX_SPEED = 700
/** So viel Platz bleibt am Ende der Liste zum Rand */
const MARGIN = 16

/**
 * Tempo in px/s: 0 in der Mitte, zum Rand hin schneller (negativ = nach oben).
 * top/bottom = sichtbarer Bereich, list = Lage der Liste im Fenster; weiter als bis zu ihrem Ende wird nicht gescrollt.
 */
export function edgeSpeed(y: number, top: number, bottom: number, list: { top: number; bottom: number }): number {
  const ease = (distance: number) => Math.min(1, (ZONE - distance) / ZONE) ** 2 * MAX_SPEED
  if (y - top < ZONE) return list.top < top + MARGIN ? -ease(y - top) : 0
  if (bottom - y < ZONE) return list.bottom > bottom - MARGIN ? ease(bottom - y) : 0
  return 0
}

/** Sichtbarer Bereich zwischen Kopfleiste und unterer Navigationsleiste */
function visibleArea(): { top: number; bottom: number } {
  let bottom = window.innerHeight
  for (const nav of document.querySelectorAll('nav')) {
    const r = nav.getBoundingClientRect()
    if (r.height > 0 && r.top > window.innerHeight / 2) bottom = Math.min(bottom, r.top)
  }
  return { top: Math.max(0, document.querySelector('header')?.getBoundingClientRect().bottom ?? 0), bottom }
}

/**
 * Scrollt die Seite, solange beim Sortieren am oberen oder unteren Rand gezogen wird.
 *
 * Ersetzt das eingebaute Scrollen von motions `Reorder`: Das rechnet mit der Höhe von <body>, die hier nur
 * ein Fenster hoch ist, und springt deshalb unkontrolliert, sobald die Seite etwas gescrollt ist.
 * `onDrag` muss an `Reorder.Item` hängen: motion scrollt direkt davor, das wird hier zurückgenommen.
 */
export function useEdgeScroll(listRef: RefObject<HTMLElement | null>) {
  const stopRef = useRef<(() => void) | null>(null)
  const position = useRef(0)

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
  }, [])

  const start = useCallback((event: Event) => {
    stop()
    position.current = window.scrollY
    // Schon die erste Bewegung zählt: Danach hält man den Finger vielleicht still am Rand
    let y: number | null = 'clientY' in event ? (event as PointerEvent).clientY : null
    let last = performance.now()
    let frame = 0
    const area = visibleArea()
    const onMove = (e: PointerEvent) => {
      if (e.isPrimary) y = e.clientY
    }
    const tick = (now: number) => {
      const seconds = Math.min(now - last, 50) / 1000
      last = now
      position.current = window.scrollY
      const list = listRef.current?.getBoundingClientRect()
      const speed = y !== null && list ? edgeSpeed(y, area.top, area.bottom, list) : 0
      if (speed !== 0) {
        // Mindestens 1 px, kleinere Schritte rundet der Browser weg
        const step = Math.sign(speed) * Math.max(1, Math.abs(speed * seconds))
        window.scrollTo(0, position.current + step)
        position.current = window.scrollY
      }
      frame = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    frame = requestAnimationFrame(tick)
    stopRef.current = () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [listRef, stop])

  const onDrag = useCallback(() => {
    if (window.scrollY !== position.current) window.scrollTo(0, position.current)
  }, [])

  useEffect(() => stop, [stop])

  return { start, onDrag, stop }
}

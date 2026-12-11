import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Neue Seiten starten immer ganz oben, „Zurück“ führt an die alte Stelle (z. B. in der Aufgabenliste).
 * Wechselt nur die Suche in der Adresse (Reiter, Woche, ?datum=), bleibt die Position unverändert.
 */
export function useScrollPosition() {
  const { pathname, key } = useLocation()
  const type = useNavigationType()
  const positions = useRef(new Map<string, { pathname: string; y: number }>())
  const current = useRef({ pathname, key })

  // Position laufend merken: Beim Seitenwechsel selbst ist die alte Seite schon weg
  useEffect(() => {
    const before = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const onScroll = () => {
      const { pathname, key } = current.current
      positions.current.set(key, { pathname, y: window.scrollY })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.history.scrollRestoration = before
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useLayoutEffect(() => {
    const prev = current.current
    if (prev.key === key && prev.pathname === pathname) return
    current.current = { pathname, key }
    // Neue Notiz bekommt beim ersten Speichern ihre Adresse, die Seite bleibt dieselbe
    const sameNote = type === 'REPLACE' && prev.pathname === '/notizen/neu' && pathname !== '/notizen'
    if (prev.pathname === pathname || sameNote) {
      positions.current.set(key, { pathname, y: window.scrollY })
      return
    }
    const saved = type === 'POP' ? positions.current.get(key) : undefined
    window.scrollTo(0, saved?.pathname === pathname ? saved.y : 0)
  }, [pathname, key, type])
}

// Farbschema und Hintergrundmuster: data-farbe / data-muster am <html>, Einstellung pro Gerät.
// Hell/Dunkel bleibt davon unabhängig (lib/theme.ts). Aussehen: styles/design.css
import { loadPref, savePref } from './storage'

export type Farbe = 'standard' | 'algengruen' | 'bordeaux' | 'blau'
export type Muster = 'verlauf' | 'wellen' | 'seide' | 'facetten'

export const FARBEN: Array<{ key: Farbe; label: string; color: string }> = [
  { key: 'standard', label: 'Standard', color: '#0d7a71' },
  { key: 'algengruen', label: 'Algengrün', color: '#5a7d63' },
  { key: 'bordeaux', label: 'Bordeaux', color: '#8f2c46' },
  { key: 'blau', label: 'Blau', color: '#33597f' },
]

export const MUSTER: Array<{ key: Muster; label: string }> = [
  { key: 'verlauf', label: 'Verlauf' },
  { key: 'wellen', label: 'Wellen' },
  { key: 'seide', label: 'Seidenlinien' },
  { key: 'facetten', label: 'Facetten' },
]

export function getFarbe(): Farbe {
  const f = loadPref<Farbe>('farbe', 'standard')
  return FARBEN.some((x) => x.key === f) ? f : 'standard'
}

export function getMuster(): Muster {
  const m = loadPref<Muster>('muster', 'verlauf')
  return MUSTER.some((x) => x.key === m) ? m : 'verlauf'
}

/** Beim Start und nach jeder Änderung: Attribute am <html> setzen (Standard = keine) */
export function applyDesign() {
  const root = document.documentElement
  const farbe = getFarbe()
  if (farbe === 'standard') {
    delete root.dataset.farbe
    delete root.dataset.muster
    return
  }
  root.dataset.farbe = farbe
  root.dataset.muster = getMuster()
}

export function setFarbe(farbe: Farbe) {
  savePref('farbe', farbe)
  applyDesign()
}

export function setMuster(muster: Muster) {
  savePref('muster', muster)
  applyDesign()
}

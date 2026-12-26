import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FARBEN, MUSTER } from './design'

describe('Designs', () => {
  it('hat für jede Farbe und jedes Muster einen hellen und dunklen Hintergrund', () => {
    for (const f of FARBEN.filter((x) => x.key !== 'standard'))
      for (const m of MUSTER)
        for (const modus of ['hell', 'dunkel'])
          expect(existsSync(`src/styles/muster/${m.key}-${f.key}-${modus}.svg`), `${m.key}-${f.key}-${modus}`).toBe(true)
  })
})

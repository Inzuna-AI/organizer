import { describe, expect, it } from 'vitest'
import { edgeSpeed } from './useEdgeScroll'

describe('edgeSpeed', () => {
  const long = { top: -500, bottom: 2000 }
  it('nur am Rand, zum Rand hin schneller, mit Höchsttempo', () => {
    expect(edgeSpeed(400, 56, 750, long)).toBe(0)
    expect(edgeSpeed(660, 56, 750, long)).toBe(0)
    expect(edgeSpeed(700, 56, 750, long)).toBeGreaterThan(0)
    expect(edgeSpeed(740, 56, 750, long)).toBeGreaterThan(edgeSpeed(700, 56, 750, long))
    expect(edgeSpeed(100, 56, 750, long)).toBeLessThan(0)
    expect(edgeSpeed(2000, 56, 750, long)).toBe(700)
    expect(edgeSpeed(-300, 56, 750, long)).toBe(-700)
  })
  it('hört am Ende der Liste auf', () => {
    expect(edgeSpeed(740, 56, 750, { top: -500, bottom: 700 })).toBe(0)
    expect(edgeSpeed(60, 56, 750, { top: 120, bottom: 2000 })).toBe(0)
  })
})

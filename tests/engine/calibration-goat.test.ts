import { describe, expect, test } from 'vitest'
import { distribution, N_GOAT } from '../helpers/careerSim'

describe('trava do GOAT com build perfeita (N=600)', () => {
  test('99 overall: elite pontua como elite', () => {
    const d = distribution(99, 'auto', N_GOAT)
    if (process.env.CALIBRATE) console.log('99:', JSON.stringify(d, null, 2))
    expect(d.peakPpg).toBeGreaterThanOrEqual(26)
    expect(d.peakPpg).toBeLessThanOrEqual(34)
    expect(d.goatRate).toBeLessThan(0.02)
  }, 600000)
  test('99 overall com liderança: companheiros melhores não fabricam GOAT', () => {
    const d = distribution(99, 'auto', N_GOAT, 'leadership')
    if (process.env.CALIBRATE) console.log('99 leadership:', JSON.stringify(d, null, 2))
    expect(d.goatRate).toBeLessThan(0.02)
  }, 600000)
})

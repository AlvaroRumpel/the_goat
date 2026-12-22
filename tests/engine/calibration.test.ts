import { describe, expect, test } from 'vitest'
import { distribution } from '../helpers/careerSim'

// Travas de distribuição divididas em arquivos calibration*.test.ts para rodarem em paralelo.
describe('calibração de dificuldade (política: até 40, foco scoring)', () => {
  test('83 overall: anéis raros, legend raro', () => {
    const d = distribution(83)
    if (process.env.CALIBRATE) console.log('83:', JSON.stringify(d, null, 2))
    expect(d.ringsMedian).toBeLessThanOrEqual(2)
    expect(d.legendRate).toBeLessThan(0.15)
  }, 300000)
  test('95 overall: legend alcançável', () => {
    const d = distribution(95)
    if (process.env.CALIBRATE) console.log('95:', JSON.stringify(d, null, 2))
    expect(d.legendRate).toBeGreaterThan(0.2)
    expect(d.mvpRate).toBeGreaterThan(0.5)
  }, 250000)
  test('relatório completo (só com CALIBRATE=1)', () => {
    if (!process.env.CALIBRATE) return
    for (const ov of [75, 90]) console.log(`${ov}:`, JSON.stringify(distribution(ov), null, 2))
  }, 350000)
  test('79 overall: médias de pico realistas', () => {
    const d = distribution(79)
    if (process.env.CALIBRATE) console.log('79:', JSON.stringify(d, null, 2))
    expect(d.peakPpg).toBeGreaterThanOrEqual(12)
    expect(d.peakPpg).toBeLessThanOrEqual(19)
    // ROY não é carimbo: build fraca perde a corrida com frequência (ROY_NPC_BOOST)
    expect(d.royRate).toBeLessThan(0.8)
  }, 280000)
})

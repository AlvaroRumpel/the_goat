import { describe, expect, test } from 'vitest'
import { distribution } from '../helpers/careerSim'

describe('políticas de momento', () => {
  test('bold dá edge real mas não quebra o jogo (95 overall)', () => {
    const auto = distribution(95, 'auto')
    const bold = distribution(95, 'bold')
    if (process.env.CALIBRATE) console.log('95 auto vs bold:', JSON.stringify({ auto, bold }, null, 2))
    expect(bold.ringsAvg).toBeGreaterThan(auto.ringsAvg * 1.05)
    expect(bold.ringsAvg).toBeLessThan(auto.ringsAvg * 1.8)
    expect(bold.goatRate).toBeLessThan(0.04)   // trava de sanidade do dono
  }, 600000)
  test('icônicos: auto gera poucos, bold gera mais; cap respeitado', () => {
    const auto = distribution(90, 'auto')
    const bold = distribution(90, 'bold')
    if (process.env.CALIBRATE) console.log('90 auto vs bold:', JSON.stringify({ auto, bold }, null, 2))
    // auto só alcança `sweep` (resultado de série); todo icônico de jogada exige ousadia
    expect(bold.iconicAvg).toBeGreaterThan(auto.iconicAvg)
    expect(auto.iconicPointsAvg).toBeLessThanOrEqual(100)
    expect(bold.iconicPointsAvg).toBeLessThanOrEqual(100)
  }, 600000)
})

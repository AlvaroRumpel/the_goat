import { describe, expect, test } from 'vitest'
import { draftedStart, simCareer, summarize } from '../helpers/careerSim'
import type { Focus } from '../../src/engine/types'

// População de drafts parecidos com os reais, 300 carreiras por foco. Meta do dono
// (2026-12-22): cerca de 1 lenda em cada 20 carreiras levadas até o fim.
// Equilíbrio entre focos (nenhum com mais do dobro de lendas de outro) é conferência manual
// com CALIBRATE=1: com 300 por foco a margem de erro é grande demais para uma trava.
const N = 300
const FOCUSES: Focus[] = ['scoring', 'defense', 'leadership', 'health']

describe('drafts reais (até 40, um foco só)', () => {
  test('lenda alcançável, GOAT raro', () => {
    const starts = Array.from({ length: N }, (_, i) => draftedStart(1000 + i))
    const overalls = starts.map(s => s.build!.overall).sort((a, b) => a - b)
    const median = overalls[N / 2]
    expect(median).toBeGreaterThanOrEqual(80)
    expect(median).toBeLessThanOrEqual(84)

    const byFocus = FOCUSES.map(f => starts.map(s => simCareer(s, 'auto', f)))
    const all = byFocus.flat()
    const d = summarize(all)
    if (process.env.CALIBRATE) {
      const atLeast = (rs: typeof all, cut: number) => rs.filter(r => r.verdict.score >= cut).length / rs.length
      const report = (rs: typeof all) => {
        const x = summarize(rs)
        const score = rs.map(r => r.verdict.score).sort((a, b) => a - b)[Math.floor(rs.length / 2)]
        return {
          legend: x.legendRate, goat: x.goatRate, rings: x.ringsAvg, mvp: x.mvpRate, scoreMedian: score,
          cut700: atLeast(rs, 700), cut750: atLeast(rs, 750), cut800: atLeast(rs, 800),
        }
      }
      console.log('drafts:', JSON.stringify({
        median, all: report(all), ...Object.fromEntries(FOCUSES.map((f, i) => [f, report(byFocus[i])])),
      }, null, 2))
    }
    expect(d.legendRate).toBeGreaterThanOrEqual(0.03)
    expect(d.legendRate).toBeLessThanOrEqual(0.07)
    expect(d.goatRate).toBeLessThan(0.02)
  }, 900000)
})

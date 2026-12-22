import { expect, test } from 'vitest'
import { attrRows, newsText, ovrNow, ptsLine, seasonOvr, signed } from '../../src/ui/growthView'
import { evolutionReport, initGrowth, previewTraining } from '../../src/engine/growth'
import { gameReducer } from '../../src/state'
import { playToSeasonResult } from '../helpers/career'
import { effectiveOverall } from '../../src/engine/season'
import { SLOT_ORDER, type Build, type SeasonResult, type SlotId } from '../../src/engine/types'

const build: Build = {
  attributes: Object.fromEntries(SLOT_ORDER.map(s => [s, 90])) as Record<SlotId, number>,
  picks: [], archetype: 'SF', overall: 90,
}
const at = (age: number) => ({ build, age, growth: initGrowth(build, age) })

test('barras mostram o valor de hoje e o teto', () => {
  expect(attrRows(at(19))[0]).toEqual({ slot: 'three', now: 70, ceil: 90 })
  expect(attrRows(at(26))[0]).toEqual({ slot: 'three', now: 90, ceil: 90 })
})
test('o Hub mostra depois do ADVANCE o que o balanço e a pré-temporada anunciaram', () => {
  const done = playToSeasonResult('defense')
  const r = evolutionReport(done.build!, done.growth!, done.age, done.career.seasons[0])
  const next = gameReducer(done, { type: 'ADVANCE' })
  const rows = Object.fromEntries(attrRows(next).map(x => [x.slot, x]))
  expect(ovrNow(next)).toBe(r.ovrAfter)
  expect(r.trained).toHaveLength(2)
  for (const x of r.trained) {
    expect(rows[x.slot]).toEqual({ slot: x.slot, now: x.after, ceil: x.ceilAfter })
    // cada atributo tem o próprio ritmo: ler pela curva de idade daria outro número
    expect(next.growth!.form[x.slot]).toBeGreaterThan(next.growth!.form.three)
  }
  for (const x of previewTraining(next.build!, next.growth!, next.age, 'scoring')!) expect(x.now).toBe(rows[x.slot].now)
})
test('overall de hoje', () => {
  expect(ovrNow(at(19))).toBe(70)
  expect(ovrNow(at(33))).toBe(effectiveOverall(90, 33, 90))
})
test('overall de temporada passada: o gravado, ou a curva de idade em save antigo', () => {
  expect(seasonOvr(build, { age: 22, ovr: 81 } as SeasonResult)).toBe(81)
  expect(seasonOvr(build, { age: 22 } as SeasonResult)).toBe(effectiveOverall(90, 22, 90))
})
test('pontos: compara com o ano anterior, e na estreia mostra só o ano', () => {
  expect(ptsLine(19.3, 15.2)).toBe('15.2 → 19.3')
  expect(ptsLine(9, null)).toBe('9.0')
})
test('variação com sinal; zero não aparece', () => {
  expect([signed(2), signed(-1), signed(0)]).toEqual(['+2', '−1', ''])
})
test('cada notícia tem frase completa nos dois idiomas', () => {
  const all = [
    { kind: 'passedLegend', slot: 'three', playerName: 'Larry Bird' }, { kind: 'reachedCeil', slot: 'three' },
    { kind: 'ceilUp', slot: 'three' }, { kind: 'ceilDown', slot: 'three' }, { kind: 'projection', slot: 'three', value: 88 },
    { kind: 'prime' }, { kind: 'decline' }, { kind: 'last' },
  ] as const
  for (const lang of ['pt', 'en'] as const) {
    const texts = all.map(n => newsText(lang, n))
    expect(new Set(texts).size).toBe(all.length)
    for (const x of texts) expect(x).not.toMatch(/evo\.|\{|\}/)
  }
  expect(newsText('pt', all[0])).toContain('Larry Bird')
  expect(newsText('pt', all[4])).toContain('88')
})

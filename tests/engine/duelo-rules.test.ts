import { expect, test } from 'vitest'
import { duelOffers, finalScore, leadOf, seasonNote, sideSeed, type NoteInput } from '../../src/engine/duelo/rules'
import { initGrowth, shownAttrs } from '../../src/engine/growth'
import { resolveBuild } from '../../src/engine/draft'
import { PLAYERS } from '../../src/data/players'
import { SLOT_ORDER, type PlayoffRun } from '../../src/engine/types'

const s = (o: Partial<NoteInput> = {}): NoteInput => ({ ppg: 0, apg: 0, rpg: 0, wins: 41, run: 'missed', awards: [], ...o })

test('nota: constantes medidas em 2026-12-22 (§4)', () => {
  expect(seasonNote(s({ ppg: 10, apg: 4, rpg: 5 }))).toBeCloseTo(24)
  expect(seasonNote(s({ wins: 82 }))).toBeCloseTo(37.5)
  expect((['missed', 'r1', 'semi', 'conf', 'finals', 'champion'] as PlayoffRun[]).map(run => seasonNote(s({ run })))).toEqual([0, 4, 8, 12, 16, 20])
  expect(seasonNote(s({ awards: ['mvp', 'allstar', 'roy', 'ring'] }))).toBeCloseTo(2)   // roy e ring não contam
})

test('vantagem: um ponto por temporada vencida; nota igual não conta', () => {
  expect(leadOf([10, 5, 7], [8, 5, 9])).toEqual([1, 1])
})

test('placar e desempates na ordem do §5.5', () => {
  expect(finalScore([9, 9, 1], [1, 1, 9], 5, 5)).toEqual({ a: 7, b: 6, winner: 0, by: 'points' })
  expect(finalScore([1, 1, 9], [9, 9, 1], 5, 5)).toEqual({ a: 6, b: 7, winner: 1, by: 'points' })
  expect(finalScore([9, 9, 1], [1, 1, 9], 4, 5)).toEqual({ a: 6, b: 6, winner: 0, by: 'seasons' })
  expect(finalScore([9, 5, 5], [1, 6, 5], 5, 5)).toEqual({ a: 6, b: 6, winner: 0, by: 'notes' })
  expect(finalScore([5, 5, 5], [5, 5, 5], 3, 3)).toEqual({ a: 3, b: 3, winner: null, by: 'draw' })
})

test('ofertas: seis times diferentes entre os dois lados, com os perfis de hoje', () => {
  const first = new Set<string>()
  for (let seed = 1; seed <= 500; seed++) {
    const all = [...duelOffers(seed, 0), ...duelOffers(seed, 1)]
    expect(new Set(all.map(o => o.teamId)).size).toBe(6)
    expect(all.map(o => o.profile)).toEqual(['contender', 'rebuild', 'bigmarket', 'contender', 'rebuild', 'bigmarket'])
    first.add(all[0].teamId)
  }
  expect(first.size).toBeGreaterThan(5)
})

test('cada lado tem sua sorte, sempre num inteiro de 31 bits', () => {
  for (let i = 0; i < 200; i++) {
    const [a, b] = [sideSeed(i, 0), sideSeed(i, 1)]
    expect(a).not.toBe(b)
    for (const x of [a, b]) { expect(Number.isInteger(x)).toBe(true); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(2 ** 31) }
  }
})

test('atributos mostrados = teto × forma, arredondado', () => {
  const g = initGrowth(resolveBuild(SLOT_ORDER.map((slot, i) => ({ playerId: PLAYERS[i].id, slot }))), 22)
  for (const x of SLOT_ORDER) expect(shownAttrs(g)[x]).toBe(Math.round(g.ceil[x] * g.form[x]))
})

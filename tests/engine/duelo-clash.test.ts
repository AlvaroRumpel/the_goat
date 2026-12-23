import { expect, test } from 'vitest'
import { POSSESSIONS } from '../../src/engine/duelo/rules'
import {
  act, botAttacks, botDefense, idle, points, replay, runPossession, seedOf, sideOf, start, step, validAttack, validAttacks,
  type Attack, type Dribble, type Finish,
} from '../../src/engine/duelo/clash'
import { createRng } from '../../src/engine/rng'
import type { SlotId } from '../../src/engine/types'

const all = (v: number) => Object.fromEntries(['three', 'finishing', 'handles', 'passing', 'defense', 'rebounding', 'physical', 'clutch'].map(k => [k, v])) as Record<SlotId, number>
const E = sideOf(all(80))
const games = (bot: boolean) => Array.from({ length: 300 }, (_, i) => botAttacks(i + 1)).flatMap((as, i) =>
  as.map((a, n) => { const sd = seedOf(i + 1, 0, n); return runPossession(a, E, E, sd, bot ? botDefense(sd) : idle) }))
const mean = (ps: { end: { pts: number } }[]) => ps.reduce((n, p) => n + p.end.pts, 0) / ps.length

test('toda posse termina e refazer os comandos dá o mesmo resultado', () => {
  for (const [i, p] of games(true).slice(0, 300).entries()) {
    expect(p.end).toBeTruthy()
    const sd = seedOf(Math.floor(i / POSSESSIONS) + 1, 0, i % POSSESSIONS)
    expect(runPossession(p.attack, E, E, sd, replay(p.cmds)).frames).toEqual(p.frames)
  }
})

test('alvos do §5.4: cerca de 1 ponto por posse; defesa parada sofre 1,4 ou mais', () => {
  const med = mean(games(true))
  expect(med).toBeGreaterThan(0.85)
  expect(med).toBeLessThan(1.2)
  expect(mean(games(false))).toBeGreaterThan(1.35)
})

test('roubo errado não muda o ataque; o segundo erro é falta', () => {
  const atk: Attack = { dribbles: ['hesi', 'spin'], finish: 'driveL' }, rng = createRng(3)
  let s = start()
  while (s.move?.kind !== 'hesi') s = step(s, atk, E, E, rng)
  const hit = act(s, 'steal', E, E, rng)
  expect(hit).toMatchObject({ tries: 1, idx: s.idx, move: s.move })
  expect(act({ ...hit, stun: 0 }, 'steal', E, E, rng).end?.kind).toBe('foul')
})

test('o computador varia a finalização entre os cinco ataques', () => {
  for (let i = 1; i < 200; i++) expect(new Set(botAttacks(i).map(a => a.finish)).size).toBeGreaterThan(1)
})

test('ataque: 1 a 3 dribles, sem repetir em seguida, com finalização', () => {
  const a = (dribbles: Dribble[], finish: Finish | null = 'shoot') => validAttack({ dribbles, finish })
  expect(a(['spin'])).toBe(true)
  expect(a(['spin', 'legs', 'spin'])).toBe(true)
  expect(a([])).toBe(false)
  expect(a(['spin', 'spin'])).toBe(false)
  expect(a(['spin', 'legs', 'hesi', 'spin'])).toBe(false)
  expect(a(['spin'], null)).toBe(false)
  expect(validAttack({ dribbles: ['voa' as Dribble], finish: 'shoot' })).toBe(false)
  expect(validAttack({ dribbles: ['spin'], finish: 'toString' as Finish })).toBe(false)
})

test('os cinco não podem terminar todos do mesmo jeito', () => {
  const s: Attack = { dribbles: ['spin'], finish: 'shoot' }
  expect(validAttacks([s, s, s])).toBe(false)
  expect(validAttacks([s, s, { ...s, finish: 'driveL' }])).toBe(true)
  expect(validAttacks([s, { ...s, finish: 'driveL' }])).toBe(false)
})

test('comando gravado depois do fim da posse não muda o resultado', () => {
  const atk: Attack = { dribbles: ['spin'], finish: 'driveL' }, sd = seedOf(9, 0, 0)
  const p = runPossession(atk, E, E, sd, botDefense(sd))
  expect(runPossession(atk, E, E, sd, replay([...p.cmds, { at: 399, do: 'steal' }])).end).toEqual(p.end)
})

test('pontos somam os desfechos', () => {
  expect(points(games(true).slice(0, 5))).toBe(games(true).slice(0, 5).reduce((n, p) => n + p.end.pts, 0))
})

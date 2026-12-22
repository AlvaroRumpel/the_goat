import { expect, test } from 'vitest'
import { act, botAttacks, botDefense, idle, replay, runPossession, seedOf, sideOf, start, step, type Attack } from '../src/proto/duelo/embate'
import { createRng } from '../src/engine/rng'
import type { SlotId } from '../src/engine/types'

// PROTÓTIPO do embate (etapa 0 do duelo): sai junto com ele.
const all = (v: number) => Object.fromEntries(['three', 'finishing', 'handles', 'passing', 'defense', 'rebounding', 'physical', 'clutch'].map(k => [k, v])) as Record<SlotId, number>
const E = sideOf(all(80))
const games = (bot: boolean) => Array.from({ length: 300 }, (_, i) => botAttacks(i + 1)).flatMap((as, i) =>
  as.map((a, n) => { const sd = seedOf(i + 1, 0, n); return runPossession(a, E, E, sd, bot ? botDefense(sd) : idle) }))
const mean = (ps: { end: { pts: number } }[]) => ps.reduce((n, p) => n + p.end.pts, 0) / ps.length

test('toda posse termina e refazer os comandos dá o mesmo resultado', () => {
  for (const [i, p] of games(true).slice(0, 300).entries()) {
    expect(p.end).toBeTruthy()
    const sd = seedOf(Math.floor(i / 5) + 1, 0, i % 5)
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

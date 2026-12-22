import { expect, test } from 'vitest'
import { botAttacks, botDefense, runPossession, seedOf, sideOf, type Dribble, type Finish } from '../../src/engine/duelo/clash'
import { playRun, runDone, startRun, type DuelSeason, type Run } from '../../src/duelo/run'
import { SLOT_ORDER, type Focus, type SlotId } from '../../src/engine/types'
import { playerById } from '../../src/data/players'

// Travas de distribuição do duelo (spec 2026-12-22-duelo-1v1, §4, §5.1 e §5.4).
const E = sideOf(Object.fromEntries(SLOT_ORDER.map(s => [s, 80])) as Record<SlotId, number>)

test('§5.1 e §5.4: nenhuma sequência passa de 15% da média, nenhuma finalização de 20%', () => {
  const DR: Dribble[] = ['crossL', 'crossR', 'spin', 'hesi', 'legs'], FI: Finish[] = ['shoot', 'driveL', 'driveR', 'pumpFake'], N = 300
  const seqs: Dribble[][] = []
  const grow = (p: Dribble[]) => { if (p.length) seqs.push(p); if (p.length < 3) for (const d of DR) if (d !== p.at(-1)) grow([...p, d]) }
  grow([])
  expect(seqs).toHaveLength(105)
  const ev = seqs.map(dribbles => FI.map(finish => {
    let n = 0
    for (let i = 0; i < N; i++) { const sd = seedOf(i + 1, 0, 3); n += runPossession({ dribbles, finish }, E, E, sd, botDefense(sd)).end.pts }
    return n / N
  }))
  const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length
  const bySeq = ev.map(avg), byFin = FI.map((_, f) => avg(ev.map(r => r[f])))
  expect(Math.max(...bySeq) / avg(bySeq)).toBeLessThan(1.15)
  for (const [f, v] of byFin.entries()) expect(v / avg(byFin.filter((_, i) => i !== f))).toBeLessThan(1.2)
}, 60_000)

test('§4: nenhum treino e nenhum tipo de time vence menos de 40% nem mais de 60% das temporadas', () => {
  const FOCI: Focus[] = ['scoring', 'defense', 'leadership', 'health']
  const wins: Record<string, [number, number]> = {}
  const add = (k: string, v: number) => { const w = (wins[k] ??= [0, 0]); w[0] += v; w[1]++ }
  let pts = 0, poss = 0
  for (let i = 0; i < 200; i++) {
    let d: Run = startRun(5000 + i * 7919, { name: 'Ab Cd', number: 1 }, 'pt')
    while (d.game.phase === 'attrDraft') {                       // metade monta bem, metade ao acaso
      const p = playerById(d.game.currentPlayerId!), left = SLOT_ORDER.filter(s => !d.game.picks.some(k => k.slot === s))
      d = playRun(d, 0, { type: 'DRAFT_STEAL', slot: i % 2 ? left[(i * 31 + d.game.picks.length * 7) % left.length] : left.reduce((b, s) => (p.attrs[s] > p.attrs[b] ? s : b)) })
    }
    d = playRun(d, 0, { type: 'CONFIRM_BUILD' })
    const runs: { focus: Focus; team: number; ss: DuelSeason[] }[] = []
    for (const focus of FOCI) for (const team of [0, 1, 2]) {
      let r: Run = { ...d, game: { ...d.game, seed: 90001 + i * 104729 + 7 * runs.length } }      // sorte própria por escolha
      r = playRun(r, 0, { type: 'CHOOSE_OFFER', offer: r.game.offers[team] })
      while (!runDone(r)) r = playRun(r, 0, r.game.phase === 'preseason' ? { type: 'PLAY_SEASON', focus } : r.game.phase === 'eventDecision' ? { type: 'EVENT_DECISION', choice: 'b' } : { type: 'ADVANCE' })
      runs.push({ focus, team, ss: r.seasons })
    }
    for (const a of runs) for (const b of runs) for (let y = 0; y < 3; y++) {
      const v = Math.sign(a.ss[y].note - b.ss[y].note) / 2 + 0.5
      if (a.focus !== b.focus) add(a.focus, v)
      if (a.team !== b.team) add('time' + a.team, v)
    }
    // §5.4 com atributos de verdade: treinos diferentes do mesmo jogador, um contra o outro
    for (let g = 0; g < 6; g++) {
      const A = sideOf(runs[g].ss[2].after), D = sideOf(runs[g + 6].ss[2].after)
      botAttacks(seedOf(i, 0, g)).forEach((atk, n) => { const sd = seedOf(i * 13 + g, 0, n); pts += runPossession(atk, A, D, sd, botDefense(sd)).end.pts; poss++ })
    }
  }
  const pct = Object.fromEntries(Object.entries(wins).map(([k, [w, n]]) => [k, Math.round((1000 * w) / n) / 10]))
  for (const [k, v] of Object.entries(pct)) { expect(v, k).toBeGreaterThanOrEqual(40); expect(v, k).toBeLessThanOrEqual(60) }
  expect(pts / poss).toBeGreaterThan(0.9)
  expect(pts / poss).toBeLessThan(1.25)
}, 120_000)

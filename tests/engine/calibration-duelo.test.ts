import { expect, test } from 'vitest'
import { botDefense, runPossession, seedOf, sideOf, type Dribble, type Finish } from '../../src/engine/duelo/clash'
import { SLOT_ORDER, type SlotId } from '../../src/engine/types'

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

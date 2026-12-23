import { botAttacks, botDefense, runPossession, seedOf, sideOf, type Attack } from '../../src/engine/duelo/clash'
import { DUEL_VER, type SideNo } from '../../src/engine/duelo/rules'
import { summarize } from '../../src/duelo/run'
import type { DuelDefense, DuelPrep } from '../../src/duelo/wire'
import { duelRun } from './duelo'

export const DIA = 864e5
export const SEED = 4242
const memo = new Map<string, DuelPrep>()
/** Preparo de verdade de um lado. */
export function prepOf(side: SideNo, seed = SEED): DuelPrep {
  const k = `${seed}:${side}`
  if (!memo.has(k)) {
    const r = duelRun(seed, side)
    memo.set(k, { ver: DUEL_VER, side, choices: r.choices, summary: summarize(r), attacks: botAttacks(seedOf(seed, side, 99)), shots: side ? [3, 4] : [4, 2], play: side ? 40 : 71 })
  }
  return structuredClone(memo.get(k)!)
}
/** Defesa de verdade da posse n: `side` é quem defende. */
export function defenseOf(side: SideNo, n: number, attack?: Attack, seed = SEED): DuelDefense {
  const foe = (1 - side) as SideNo, sd = seedOf(seed, foe, n)
  const p = runPossession(attack ?? prepOf(foe, seed).attacks[n], sideOf(prepOf(foe, seed).summary.attrs), sideOf(prepOf(side, seed).summary.attrs), sd, botDefense(sd))
  return { ver: DUEL_VER, cmds: p.cmds, end: p.end }
}

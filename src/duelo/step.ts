// Em que tela o duelo está, e a conta do placar. Puro.
import { points, replay, runPossession, seedOf, sideOf, type Attack, type Attrs, type Play } from '../engine/duelo/clash'
import { DUEL_VER, finalScore, leadOf, POSSESSIONS, type FinalScore, type SideNo } from '../engine/duelo/rules'
import { runDone } from './run'
import type { DuelLocal } from './store'
import type { DuelDefense, DuelView } from './wire'

export type DuelStep = 'over' | 'invite' | 'draft' | 'team' | 'season' | 'attacks' | 'send' | 'wait' | 'compare' | 'watch' | 'defend' | 'result'

export function duelStep(l: DuelLocal, v: DuelView | null): DuelStep {
  if (l.over) return 'over'
  if (!l.invited) return 'invite'
  if (!l.prep && !v?.me.prep) {
    if (!l.run) return 'draft'
    if (runDone(l.run)) return 'attacks'
    const p = l.run.game.phase
    return p === 'attrDraft' || p === 'draftDone' ? 'draft' : p === 'nbaDraft' ? 'team' : 'season'
  }
  if (!v) return 'wait'
  if (!v.me.prep) return 'send'
  if (!v.foe?.prep) return 'wait'
  if (!l.compared) return 'compare'
  if (v.foe.defs && l.watched < POSSESSIONS) return 'watch'
  if (v.me.defs.length < POSSESSIONS) return 'defend'
  return v.done ? 'result' : 'wait'
}

const notesOf = (v: DuelView): [number[], number[]] =>
  [v.me.prep, v.foe?.prep].map(p => p?.summary.seasons.map(s => s.note) ?? []) as [number[], number[]]

/** Placar do momento, do meu lado: vantagem + meus ataques já vistos x vantagem + ataques dele já defendidos. */
export function boardOf(v: DuelView, watched: number): { lead: [number, number]; us: number; them: number } {
  const lead = leadOf(...notesOf(v))
  return { lead, us: lead[0] + points((v.foe?.defs ?? []).slice(0, watched)), them: lead[1] + points(v.me.defs) }
}

/** Resultado do duelo terminado. O lado `a` (vencedor 0) sou sempre eu. */
export function resultOf(v: DuelView): { score: FinalScore; lead: [number, number]; notes: [number[], number[]] } {
  const notes = notesOf(v)
  return { notes, lead: leadOf(...notes), score: finalScore(...notes, points(v.foe?.defs ?? []), points(v.me.defs)) }
}

/** Refaz a posse gravada; null quando é de outra versão ou não bate com o resultado, que é o que vale. */
export function playOf(attack: Attack, A: Attrs, D: Attrs, seed: number, side: SideNo, n: number, d: DuelDefense): Play | null {
  if (d.ver !== DUEL_VER) return null
  const p = runPossession(attack, sideOf(A), sideOf(D), seedOf(seed, side, n), replay(d.cmds))
  return JSON.stringify(p.end) === JSON.stringify(d.end) ? p : null
}

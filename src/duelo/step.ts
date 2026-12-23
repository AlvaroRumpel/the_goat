// Em que tela o duelo está, e a conta do placar. Puro.
import { botDefense, points, replay, runPossession, seedOf, sideOf, type Attack, type Attrs, type Play } from '../engine/duelo/clash'
import { DUEL_VER, finalScore, leadOf, POSSESSIONS, type FinalScore, type SideNo } from '../engine/duelo/rules'
import { ROUNDS } from '../engine/duelo/shots'
import type { Lang } from '../i18n'
import { runDone, startRun } from './run'
import type { DuelLocal } from './store'
import type { DuelDefense, DuelView } from './wire'

export type DuelStep = 'over' | 'invite' | 'draft' | 'team' | 'season' | 'shots' | 'play' | 'attacks' | 'send' | 'wait' | 'compare' | 'watch' | 'defend' | 'result'

export function duelStep(l: DuelLocal, v: DuelView | null): DuelStep {
  if (l.over) return 'over'
  if (!l.invited) return 'invite'
  if (!l.prep && !v?.me.prep) {
    if (!l.run) return 'draft'
    if (runDone(l.run)) return (l.seen ?? 0) < ROUNDS ? 'shots' : l.seen === ROUNDS ? 'play' : 'attacks'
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

/** Desafios lado a lado, [eu, ele]: as rodadas de arremesso e, por último, a jogada. Duelo da versão 1 não tem. */
export function challengesOf(v: DuelView): [number, number][] {
  const [me, him] = [v.me.prep, v.foe?.prep].map(p => (p?.shots ? [...p.shots, p.play] : []))
  return me.length === him.length ? me.map((n, i) => [n, him[i]]) : []
}
/** Quantos desafios cada um venceu. */
const extraOf = (v: DuelView): [number, number] => leadOf(challengesOf(v).map(c => c[0]), challengesOf(v).map(c => c[1]))

/** Placar do momento, do meu lado: vantagem + meus ataques já vistos x vantagem + ataques dele já defendidos. */
export function boardOf(v: DuelView, watched: number): { lead: [number, number]; extra: [number, number]; us: number; them: number } {
  const lead = leadOf(...notesOf(v)), extra = extraOf(v)
  return { lead, extra, us: lead[0] + extra[0] + points((v.foe?.defs ?? []).slice(0, watched)), them: lead[1] + extra[1] + points(v.me.defs) }
}

/** Resultado do duelo terminado. O lado `a` (vencedor 0) sou sempre eu. */
export function resultOf(v: DuelView): { score: FinalScore; lead: [number, number]; extra: [number, number]; notes: [number[], number[]] } {
  const notes = notesOf(v), extra = extraOf(v)
  return { notes, extra, lead: leadOf(...notes), score: finalScore(...notes, extra[0] + points(v.foe?.defs ?? []), extra[1] + points(v.me.defs)) }
}

/** Pontos que o outro ainda precisa fazer para vencer, com os desempates. null enquanto meus ataques não foram defendidos. */
export function targetOf(v: DuelView): number | null {
  if (!v.foe?.defs) return null
  const notes = notesOf(v), extra = extraOf(v), us = extra[0] + points(v.foe.defs), them = extra[1] + points(v.me.defs)
  let d = 0
  while (finalScore(...notes, us, them + d).winner !== 1) d++
  return d
}

/** Refaz a posse gravada; null quando é de outra versão ou não bate com o resultado, que é o que vale. */
export function playOf(attack: Attack, A: Attrs, D: Attrs, seed: number, side: SideNo, n: number, d: DuelDefense): Play | null {
  if (d.ver !== DUEL_VER) return null
  const p = runPossession(attack, sideOf(A), sideOf(D), seedOf(seed, side, n), replay(d.cmds))
  return JSON.stringify(p.end) === JSON.stringify(d.end) ? p : null
}

/** As posses que o outro não defendeu, jogadas pelo computador com os atributos dele. */
export function botRest(v: DuelView): DuelDefense[] {
  const { side, prep } = v.me, foe = v.foe!, out: DuelDefense[] = []
  for (let n = foe.defended; n < POSSESSIONS; n++) {
    const sd = seedOf(v.seed, side, n)
    const { cmds, end } = runPossession(prep!.attacks[n], sideOf(prep!.summary.attrs), sideOf(foe.prep!.summary.attrs), sd, botDefense(sd))
    out.push({ ver: DUEL_VER, cmds, end })
  }
  return out
}

/** Save novo a partir do que o servidor conhece: ao criar, ao entrar ou ao abrir em outro aparelho. */
export const localOf = (v: DuelView, key: string, lang: Lang): DuelLocal => syncLocal({
  code: v.code, key, seed: v.seed, side: v.me.side, me: { name: v.me.name, number: v.me.number }, foe: null, run: null,
  attacks: [], prep: null, invited: v.foe !== null, compared: v.me.defs.length > 0, watched: 0, over: false, at: Date.now(),
}, v, lang)

/** O que está gravado no servidor manda no que está no aparelho. */
export function syncLocal(l: DuelLocal, v: DuelView, lang: Lang): DuelLocal {
  const prep = v.me.prep ?? (l.prep?.ver === DUEL_VER ? l.prep : null)      // travado na versão antiga e nunca enviado: recomeça
  return {
    ...l, foe: v.foe?.name ?? null, vs: v.vs, next: v.next, over: false, prep,
    pending: l.pending && l.pending.n >= v.me.defs.length ? l.pending : undefined,
    ...(v.me.prep ? { run: null, attacks: [], shots: undefined, play: undefined, seen: undefined } : { attacks: l.attacks.length > POSSESSIONS ? [] : l.attacks, run: l.run ?? (prep ? null : startRun(l.seed, l.me, lang)) }),
  }
}

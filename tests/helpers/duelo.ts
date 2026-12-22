import { playRun, runDone, startRun, type Run } from '../../src/duelo/run'
import type { SideNo } from '../../src/engine/duelo/rules'
import { SLOT_ORDER, type Focus } from '../../src/engine/types'

export const FOCI: Focus[] = ['scoring', 'defense', 'health']

/** Joga um lado inteiro com escolhas fixas. `seen` recebe cada estado do caminho. */
export function duelRun(seed: number, side: SideNo, o: { reroll?: boolean; foci?: Focus[]; offer?: number; event?: 'a' | 'b'; seen?: (r: Run) => Run | void } = {}): Run {
  const { foci = FOCI, offer = 1, event = 'b' } = o
  let r = startRun(seed, { name: 'Ana Lima', number: 7 }, 'pt')
  const go = (a: Parameters<typeof playRun>[2]) => { r = playRun(r, side, a); r = o.seen?.(r) ?? r }
  for (let n = 0; r.game.phase === 'attrDraft' && n < 20; n++) {
    if (o.reroll && n === 2) go({ type: 'DRAFT_REROLL' })
    else go({ type: 'DRAFT_STEAL', slot: SLOT_ORDER.find(s => !r.game.picks.some(p => p.slot === s))! })
  }
  go({ type: 'CONFIRM_BUILD' })
  go({ type: 'CHOOSE_OFFER', offer: r.game.offers[offer] })
  for (let n = 0; !runDone(r) && n < 20; n++) {
    if (r.game.phase === 'preseason') go({ type: 'PLAY_SEASON', focus: foci[r.seasons.length] })
    else if (r.game.phase === 'eventDecision') go({ type: 'EVENT_DECISION', choice: event })
    else go({ type: 'ADVANCE' })
  }
  return r
}

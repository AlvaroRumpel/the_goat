// Montagem e três temporadas de um lado do duelo (spec 2026-12-22-duelo-1v1, §3 e §9.1).
// Usa o reducer da carreira sem a gravação dela: thegoat:v7 nunca é tocado daqui.
import { initialState, reduceGame, type Action, type GameState } from '../state'
import type { Lang } from '../i18n'
import type { Attrs } from '../engine/duelo/clash'
import { DUEL_AGE, duelOffers, SEASONS, seasonNote, sideSeed, type SideNo } from '../engine/duelo/rules'
import { advanceGrowth, initGrowth, seasonGrade, shownAttrs } from '../engine/growth'
import type { Archetype, Award, DraftPick, Focus, PlayoffRun, SlotId } from '../engine/types'

export interface DuelPlayer { name: string; number: number }
export interface DuelChoices {
  draft: (SlotId | 'reroll')[]
  offer: number                                        // 0 a 2
  seasons: { focus: Focus; event: 'a' | 'b' | null }[]
}
export interface DuelSeason {
  ppg: number; rpg: number; apg: number; games: number; wins: number
  run: PlayoffRun; awards: Award[]; teamId: string; focus: Focus; note: number
  before: Attrs; after: Attrs
}
export interface DuelSummary { picks: DraftPick[]; archetype: Archetype; seasons: DuelSeason[]; attrs: Attrs }
export interface Run { game: GameState; choices: DuelChoices; seasons: DuelSeason[] }

export function startRun(seed: number, me: DuelPlayer, lang: Lang): Run {
  let game = initialState(lang)
  for (const a of [{ type: 'START_SETUP' }, { type: 'SET_MODE', mode: 'rapido' }, { type: 'BEGIN_CAREER', seed, ...me }] as Action[]) game = reduceGame(game, a)
  return { game, choices: { draft: [], offer: 0, seasons: [] }, seasons: [] }
}

export const runDone = (r: Run): boolean => r.seasons.length >= SEASONS

const note = (c: DuelChoices, g: GameState, a: Action): DuelChoices | null => {
  switch (a.type) {
    case 'DRAFT_STEAL': return { ...c, draft: [...c.draft, a.slot] }
    case 'DRAFT_REROLL': return { ...c, draft: [...c.draft, 'reroll'] }
    case 'CHOOSE_OFFER': {
      const offer = g.offers.findIndex(o => o.teamId === a.offer.teamId && o.profile === a.offer.profile)
      return offer < 0 ? null : { ...c, offer }
    }
    case 'PLAY_SEASON': return { ...c, seasons: [...c.seasons, { focus: a.focus, event: null }] }
    case 'EVENT_DECISION': return { ...c, seasons: c.seasons.map((s, i) => (i === c.seasons.length - 1 ? { ...s, event: a.choice } : s)) }
    case 'CONFIRM_BUILD': case 'ADVANCE': return c
    default: return null                               // o resto do reducer não faz parte do duelo
  }
}

function seasonOf(g: GameState): DuelSeason {
  const s = g.career.seasons.at(-1)!, focus = s.focus!
  const base = {
    ppg: s.ppg, rpg: s.rpg, apg: s.apg, games: s.games, run: s.playoffRun, awards: s.awards, teamId: s.finalTeamId, focus,
    wins: g.seasonOutcome!.standings.find(t => t.teamId === s.finalTeamId)!.wins,
  }
  // o mesmo passo do ADVANCE: a terceira temporada precisa fechar já crescida
  const after = advanceGrowth(g.growth!, g.build!, g.age, focus, seasonGrade(s))
  return { ...base, note: seasonNote(base), before: shownAttrs(g.growth!), after: shownAttrs(after) }
}

/** Um passo do lado. Ação fora de hora devolve o mesmo objeto. */
export function playRun(r: Run, side: SideNo, a: Action): Run {
  if (runDone(r)) return r
  const choices = note(r.choices, r.game, a)
  if (!choices) return r
  let game: GameState
  if (a.type === 'CONFIRM_BUILD') {
    if (r.game.phase !== 'draftDone') return r
    const seed = r.game.seed                           // aqui ainda é a do duelo
    game = {
      ...r.game, phase: 'nbaDraft', age: DUEL_AGE, growth: initGrowth(r.game.build!, DUEL_AGE),
      offers: duelOffers(seed, side), seed: sideSeed(seed, side), rngCalls: 0,
    }
  } else game = reduceGame(r.game, a)
  if (game === r.game) return r
  while (game.phase === 'tradeDecision') game = reduceGame(game, { type: 'TRADE_DECISION', accept: false })
  const closed = game.phase === 'seasonResult' && r.game.phase !== 'seasonResult'
  return { game, choices, seasons: closed ? [...r.seasons, seasonOf(game)] : r.seasons }
}

export const summarize = (r: Run): DuelSummary => ({
  picks: r.game.picks, archetype: r.game.build!.archetype, seasons: r.seasons, attrs: r.seasons.at(-1)!.after,
})

/** Refaz as três temporadas a partir das escolhas (§9.3). */
export function replayRun(seed: number, side: SideNo, c: DuelChoices): DuelSummary {
  let r = startRun(seed, { name: 'Duelo', number: 0 }, 'pt')
  const go = (a: Action) => { r = playRun(r, side, a) }
  for (const d of c.draft) go(d === 'reroll' ? { type: 'DRAFT_REROLL' } : { type: 'DRAFT_STEAL', slot: d })
  go({ type: 'CONFIRM_BUILD' })
  go({ type: 'CHOOSE_OFFER', offer: r.game.offers[c.offer] })
  for (const s of c.seasons) {
    go({ type: 'PLAY_SEASON', focus: s.focus })
    if (r.game.phase === 'eventDecision') go({ type: 'EVENT_DECISION', choice: s.event ?? 'b' })
    if (!runDone(r)) go({ type: 'ADVANCE' })
  }
  return summarize(r)
}

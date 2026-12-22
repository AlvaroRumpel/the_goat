import { gameReducer, initialState } from '../../src/state'
import type { GameState } from '../../src/state'
import { SLOT_ORDER, type Focus, type GameMode } from '../../src/engine/types'

// Substitui o antigo dispatch direto de NEW_GAME: START_SETUP + SET_MODE + BEGIN_CAREER,
// devolvendo o mesmo estado pós-draft-inicial (phase 'attrDraft') que NEW_GAME devolvia.
export function beginCareer(
  { mode = 'normal', seed, name = 'Test Player', number = 1 }: { mode?: GameMode; seed: number; name?: string; number?: number },
): GameState {
  let s = gameReducer(initialState(), { type: 'START_SETUP' })
  s = gameReducer(s, { type: 'SET_MODE', mode })
  return gameReducer(s, { type: 'BEGIN_CAREER', seed, name, number })
}

export function playToBuild(seed = 123) {
  let s = beginCareer({ seed })
  for (const slot of SLOT_ORDER) s = gameReducer(s, { type: 'DRAFT_STEAL', slot })
  return gameReducer(s, { type: 'CONFIRM_BUILD' })
}

// calendário + jogos-chave + playoffs em auto: TAKE_NEXT_GAME abre o próximo jogo,
// SKIP_GAME resolve o jogo aberto, CONTINUE segue o walk, SKIP_SERIES a tela de série
// das finais. Para no primeiro estado que não é jogo (tradeDecision/seasonResult).
export function skipGames(s: GameState): GameState {
  let guard = 0
  while ((s.phase === 'seasonAdvance' || s.phase === 'keyGame' || s.phase === 'gameResult' || s.phase === 'playoffGame') && guard++ < 200) {
    if (s.phase === 'seasonAdvance') s = gameReducer(s, { type: 'TAKE_NEXT_GAME' })
    else if (s.phase === 'gameResult') s = gameReducer(s, { type: 'CONTINUE' })
    else s = s.pendingGame ? gameReducer(s, { type: 'SKIP_GAME' }) : gameReducer(s, { type: 'SKIP_SERIES' })
  }
  return s
}

export function playToSeasonResult(focus: Focus = 'scoring', seed = 123) {
  let s = playToBuild(seed)
  s = gameReducer(s, { type: 'CHOOSE_OFFER', offer: s.offers[0] })
  s = gameReducer(s, { type: 'PLAY_SEASON', focus })
  if (s.phase === 'eventDecision') s = gameReducer(s, { type: 'EVENT_DECISION', choice: 'b' })
  s = skipGames(s)
  if (s.phase === 'tradeDecision') s = skipGames(gameReducer(s, { type: 'TRADE_DECISION', accept: false }))
  return s
}

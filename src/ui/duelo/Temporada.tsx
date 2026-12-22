import type { Dispatch, ReactNode } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { evolutionReport } from '../../engine/growth'
import type { DuelSeason } from '../../duelo/run'
import { EvolutionPanel } from '../components/Evolution'
import { Season } from '../screens/Season'

/** Treino e evento são as telas da carreira; o balanço é curto e próprio. */
export function Temporada({ state, last, bar, dispatch, onDone }: {
  state: GameState; last: DuelSeason | undefined; bar: ReactNode; dispatch: Dispatch<Action>; onDone?: () => void
}) {
  if (state.phase !== 'seasonResult' || !last) return <Season state={state} dispatch={dispatch} bar={bar} />
  const lang = state.lang, s = state.career.seasons.at(-1)!
  const awards = last.awards.filter(a => a !== 'ring')
  return (
    <div className="screen">
      {bar}
      <h1 className="headline du-lead">{t(lang, 'run.' + last.run)}</h1>
      <p className="hint">{t(lang, 'duel.season.wins', { n: last.wins })}</p>
      <div className="result__stats">
        {([[last.ppg, 'stat.pts'], [last.rpg, 'stat.reb'], [last.apg, 'stat.ast'], [last.games, 'result.games']] as const).map(([v, k]) => (
          <div key={k}><b>{v}</b><span className="mono-label">{t(lang, k)}</span></div>
        ))}
      </div>
      {awards.length > 0 && <div className="result__chips du-gap">{awards.map(a => <span key={a} className="chip chip--on">{t(lang, 'award.' + a)}</span>)}</div>}
      <EvolutionPanel report={evolutionReport(state.build!, state.growth!, state.age, s)} lang={lang} ppg={s.ppg} prevPpg={state.career.seasons.at(-2)?.ppg ?? null} />
      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={onDone ?? (() => dispatch({ type: 'ADVANCE' }))}>{t(lang, onDone ? 'duel.season.attacks' : 'duel.season.next')}</button>
      </div>
    </div>
  )
}

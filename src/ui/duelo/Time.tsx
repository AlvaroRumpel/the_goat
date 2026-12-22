import { useState, type Dispatch, type ReactNode } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import { OfferCard } from '../components/OfferCard'

export function Time({ state, dispatch, bar }: { state: GameState; dispatch: Dispatch<Action>; bar: ReactNode }) {
  const lang = state.lang
  const [sel, setSel] = useState(0)
  const offer = state.offers[sel], team = teamById(offer.teamId)
  return (
    <div className="screen">
      {bar}
      <h1 className="headline du-lead">{t(lang, 'duel.team.title')}</h1>
      <p className="hint du-gap">{t(lang, 'duel.team.desc')}</p>
      <div className="offers">
        {state.offers.map((o, i) => <OfferCard key={o.teamId} team={teamById(o.teamId)} profile={o.profile} lang={lang} featured={i === sel} onClick={() => setSel(i)} />)}
      </div>
      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => dispatch({ type: 'CHOOSE_OFFER', offer })}>{t(lang, 'nbadraft.sign', { team: `${team.city} ${team.name}` })}</button>
      </div>
    </div>
  )
}

import { useMemo, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import { OfferCard } from '../components/OfferCard'
import { Figure } from '../figure/Figure'
import { playerLook } from '../figure/look'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
}

export function NbaDraft({ state, dispatch }: Props) {
  const lang = state.lang
  const [selected, setSelected] = useState(0)
  const offer = state.offers[selected]
  const team = teamById(offer.teamId)
  const me = useMemo(() => ({ ...playerLook(state.build!, state.career.number), pose: 'stand' as const }), [state.build, state.career.number])

  return (
    <div className="screen pick">
      <div className="pick__top">
        <h1>
          <span className="mono-label">{t(lang, 'nbadraft.called')}</span>
          <span className="headline headline--red g-spray pick__num">{t(lang, 'nbadraft.pickOrd', { n: state.pickNumber ?? 0 })}</span>
          <span className="headline pick__word">{t(lang, 'nbadraft.pick')}</span>
        </h1>
        <div className="pick__me"><Figure spec={me} draw /></div>
      </div>

      <div className="offers">
        {state.offers.map((o, i) => (
          <OfferCard key={o.teamId} team={teamById(o.teamId)} profile={o.profile} lang={lang} featured={i === selected} onClick={() => setSelected(i)} />
        ))}
      </div>

      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => dispatch({ type: 'CHOOSE_OFFER', offer })}>
          {t(lang, 'nbadraft.sign', { team: `${team.city} ${team.name}` })}
        </button>
        <div className="mono-label dock__note">{t(lang, 'nbadraft.contractNote')}</div>
      </div>
    </div>
  )
}

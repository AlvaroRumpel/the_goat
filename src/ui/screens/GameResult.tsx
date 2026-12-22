import { useEffect, useRef, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { nameSize } from '../draftView'
import { scoreOf } from '../../engine/moments'
import { CareerBar } from '../components/CareerBar'
import { formatSignedDelta } from '../format'
import { Icon } from '../components/Icon'
import { CountUp } from '../components/CountUp'
import type { DustHandle } from '../components/Dust'
import { Stage } from '../figure/Stage'
import { playerLook } from '../figure/look'

interface Props { state: GameState; dispatch: Dispatch<Action> }

export function GameResult({ state, dispatch }: Props) {
  const lang = state.lang
  const { context, result, skipped } = state.lastGame!
  const pp = state.pendingPlayoffs
  const champion = pp !== null && pp.bracket.round === 3 && pp.seriesUs === 4
  const { us, them } = scoreOf(result.margin)
  const headlineKey = champion ? 'result.headline.champion' : result.won ? 'result.headline.win' : 'result.headline.loss'
  // I-1: o.delta vem ponderado por 3/n e é fracionário pra n != 3 (ruído de ponto
  // flutuante). result.margin é inteiro (Math.round em finishWatchedGame) e a linha
  // abaixo é lida como decomposição — arredonda SÓ o seu impacto e deriva o do time por
  // subtração, nunca os dois independentemente, senão a soma pode não bater com margin.
  const rawYourImpact = result.outcomes.reduce((n, o) => n + o.delta, 0)
  const yourImpact = Math.round(rawYourImpact)
  const teamImpact = result.margin - yourImpact

  const title = t(lang, headlineKey)
  const [skip, setSkip] = useState(false)
  const dust = useRef<DustHandle>(null)
  useEffect(() => {
    if (!result.won) return
    const id = setTimeout(() => dust.current?.burst(0.5, 0.9, champion ? 60 : 44), 500)   // quando o boneco termina de ser desenhado
    return () => clearTimeout(id)
  }, [result.won, champion])

  return (
    <div className={skip ? 'screen over g-skip' : 'screen over'}>
      <CareerBar state={state} dispatch={dispatch} heavy />
      <div className="over__grid">
        <h1 className={`headline headline--red g-spray over__title${result.won ? '' : ' over__title--loss'}`} style={{ fontSize: nameSize(title, 330, 76) }}>{title}</h1>
        <div className="over__who">
          <Stage court="circle" id="me" dust={dust} spec={{ ...playerLook(state.build!, state.career.number), pose: result.won ? 'cheer' : 'low', ball: false }} onTap={() => setSkip(true)} />
        </div>
        <div className="over__nums">
          <div className="over__score"><CountUp value={us} ms={700} />–<span><CountUp value={them} ms={700} /></span></div>
          <div className="mono-label">{t(lang, 'result.final')} · {context.opponentTeamId.toUpperCase()}</div>
          <div className="over__stats">
            {([['result.stats.pts', result.playerPts], ['result.stats.reb', result.reb], ['result.stats.ast', result.ast]] as const).map(([k, v]) => (
              <div key={k}><b><CountUp value={v} ms={800} /></b><span className="mono-label">{t(lang, k)}</span></div>
            ))}
          </div>
        </div>

        <div className="over__more">
          {result.iconics.length > 0 && (
            <div className="card on-chalk over__iconic">
              <Icon name="clutch" tone="inherit" size={24} />
              <div>
                <span className="mono-label">{t(lang, 'result.iconic')}</span>
                {result.iconics.map((id, i) => <div key={i} className="headline">{t(lang, 'iconic.' + id)}</div>)}
                <span className="mono-label">{t(lang, 'result.iconicPts')}</span>
              </div>
            </div>
          )}

          {!skipped && (
            <div>
              <div className="mono-label">{t(lang, 'result.decided')}</div>
              {result.outcomes.map((o, i) => (
                <div key={i} className="over__row">
                  <span className="hint">{o.clock}</span>
                  <span>{t(lang, 'option.' + o.optionId)}</span>
                  <span className={o.injury || !o.success ? 'mark--bad' : 'mark--ok'}>
                    {t(lang, o.injury ? 'result.verdict.hurt' : o.success ? 'result.verdict.ok' : 'result.verdict.fail')}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div>
            <b>{t(lang, 'result.impact', { you: formatSignedDelta(yourImpact, 0), team: formatSignedDelta(teamImpact, 0) })}</b>
            <p className="hint">{t(lang, 'result.impactNote')}</p>
            {context.kind === 'playoff' && !champion && <p className="hint">{t(lang, 'result.pivotalNote')}</p>}
          </div>
        </div>
      </div>

      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => dispatch({ type: 'CONTINUE' })}>
          {t(lang, champion ? 'result.ceremony' : 'result.continue')}
        </button>
      </div>
    </div>
  )
}

import { MotionToggle } from '../components/MotionToggle'
import { useEffect, useRef, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { computeOverall } from '../../engine/draft'
import { attrRows, ovrNow } from '../growthView'
import { GrowthBar } from '../components/Evolution'
import { teamById } from '../../data/teams'
import type { Award } from '../../engine/types'
import { StandingsTable, TrajectoryBars } from '../components/LeaguePanels'
import { Tally } from '../components/Tally'
import { Figure } from '../figure/Figure'
import { playerLook } from '../figure/look'
import { Crest } from '../components/Crest'
import { AdSlot } from '../components/AdSlot'

interface Props { state: GameState; dispatch: Dispatch<Action> }

// ordem fixa pedida pela task 5 (não é a mesma do veredito)
const TROPHY_AWARDS: Award[] = ['ring', 'mvp', 'fmvp', 'allstar', 'scoring', 'dpoy', 'roy', 'mip']

export function Hub({ state, dispatch }: Props) {
  const { lang, career, build, age, currentOffer, contractYearsLeft, seasonOutcome } = state
  const seasons = career.seasons
  const teamId = currentOffer?.teamId
  const team = teamId ? teamById(teamId) : null
  const rings = seasons.filter(s => s.awards.includes('ring')).length

  const counts = Object.fromEntries(TROPHY_AWARDS.map(a => [a, 0])) as Record<Award, number>
  for (const s of seasons) for (const a of s.awards) counts[a]++

  const iconics = seasons.flatMap((s, i) => s.iconicMoments.map(id => ({ year: 2026 + i, id })))

  // overlay modal: foco no fechar ao abrir, Esc fecha (a tela de baixo fica inert no App)
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dispatch({ type: 'CLOSE_HUB' }) }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.querySelector<HTMLElement>('.topbar__link')?.focus({ preventScroll: true })
    }
  }, [dispatch])
  const finished = state.phase === 'seasonResult' || state.phase === 'verdict'

  return (
    <div className="hub" role="dialog" aria-modal="true" aria-label={t(lang, 'hub.title')}>
      <div className="screen hub__inner">
        <header className="hub__header">
          <h1 className="headline">{t(lang, 'hub.title')}</h1>
          <button ref={closeRef} type="button" className="topbar__link" onClick={() => dispatch({ type: 'CLOSE_HUB' })}>
            {t(lang, 'hub.close')}
          </button>
        </header>

        <div className="hub__grid">
          {/* quem é você hoje */}
          <section className="hub__status" style={{ gridArea: 'status' }}>
            <div>
              {teamId && <span className="mono-label">{t(lang, 'bar.meta', { n: seasons.length + (finished ? 0 : 1), age, team: teamId.toUpperCase() })}</span>}
              <span className="headline">{career.name}</span>
              {build && <span className="mono-label mono-label--red">{t(lang, 'archetype.name.' + build.archetype)}{team && ` · ${team.city} ${team.name}`}</span>}
              {rings > 0 && <Tally n={rings} lang={lang} />}
            </div>
            {build && <div className="hub__me"><Figure spec={{ ...playerLook(build, career.number), pose: 'stand' }} /></div>}
          </section>

          {/* tabela de temporadas */}
          <section style={{ gridArea: 'table' }}>
            <h2 className="headline">{t(lang, 'hub.seasons')}</h2>
            <div className="hub__row hub__row--head">
              <span>{t(lang, 'hub.col.year')}</span>
              <span>{t(lang, 'hub.col.team')}</span>
              <span>{t(lang, 'hub.col.ppg')}</span>
              <span className="hub__cell--wide">{t(lang, 'hub.col.rpg')}</span>
              <span className="hub__cell--wide">{t(lang, 'hub.col.apg')}</span>
              <span>{t(lang, 'hub.col.outcome')}</span>
              <span className="hub__cell--wide">{t(lang, 'hub.col.honors')}</span>
            </div>
            {seasons.length === 0 && <div className="hint">{t(lang, 'hub.empty')}</div>}
            {seasons.map((s, i) => (
              <div key={i} className={s.awards.includes('ring') ? 'hub__row is-you' : 'hub__row'}>
                <span>{2026 + i}</span>
                <span className="hub__team"><Crest teamId={s.finalTeamId} size={16} />{s.finalTeamId.toUpperCase()}</span>
                <span>{s.ppg.toFixed(1)}</span>
                <span className="hub__cell--wide">{s.rpg.toFixed(1)}</span>
                <span className="hub__cell--wide">{s.apg.toFixed(1)}</span>
                <span>{t(lang, 'run.' + s.playoffRun)}</span>
                <span className="hub__cell--wide">{s.awards.map(a => t(lang, 'award.' + a)).join(' · ')}</span>
              </div>
            ))}
          </section>

          {/* atributos e trajetória */}
          <section style={{ gridArea: 'profile' }}>
            {build && (
              <>
                <h2 className="headline">{t(lang, 'hub.attrs', { n: ovrNow(state), ceil: state.growth ? computeOverall(state.growth.ceil) : build.overall })}</h2>
                <p className="hint">{t(lang, 'evo.legend')}</p>
                {attrRows(state).map(({ slot, now, ceil }) => (
                  <div key={slot} className="hub__bar-row">
                    <span>{t(lang, 'slot.' + slot)}</span>
                    <GrowthBar now={now} ceil={ceil} />
                    <span role="img" aria-label={`${now}, ${t(lang, 'evo.ceil', { n: ceil })}`}><b>{now}</b> <span className="hint">/ {ceil}</span></span>
                  </div>
                ))}
                <TrajectoryBars state={state} />
              </>
            )}
          </section>

          <div className="mono-label hub__scrollhint">
            {t(lang, 'hub.scrollHint')}
          </div>

          {/* troféus */}
          <section style={{ gridArea: 'trophies' }}>
            <h2 className="headline">{t(lang, 'hub.trophies')}</h2>
            <div className="hub__trophies">
              {TROPHY_AWARDS.map(a => (
                <div key={a} className={counts[a] ? 'is-won' : undefined}><b>{counts[a]}</b>{t(lang, 'award.' + a)}</div>
              ))}
            </div>
          </section>

          {/* momentos icônicos */}
          {iconics.length > 0 && (
            <section style={{ gridArea: 'iconics' }}>
              <h2 className="headline">{t(lang, 'hub.moments')}</h2>
              {iconics.map((m, i) => (
                <div key={i} className="row"><span>{t(lang, 'iconic.' + m.id)}</span><span className="hint">{m.year}</span></div>
              ))}
            </section>
          )}

          {/* liga */}
          {seasonOutcome?.standings && teamId && (
            <section style={{ gridArea: 'league' }}>
              <h2 className="headline">{t(lang, 'hub.league')}</h2>
              <StandingsTable standings={seasonOutcome.standings} playerTeamId={teamId} lang={lang} />
            </section>
          )}

          {/* contrato/fama */}
          <section style={{ gridArea: 'contract' }}>
            <div className="mono-label">{t(lang, contractYearsLeft === 1 ? 'hub.contract1' : 'hub.contract', { n: contractYearsLeft })}</div>
            <div className="mono-label">{t(lang, 'hub.fame', { n: career.fame })}</div>
            <div className="setting-row">
              <span className="mono-label">{t(lang, 'settings.timePressure')}</span>
              <button
                type="button"
                className={`chip${state.timePressure ? ' chip--on' : ''}`}
                onClick={() => dispatch({ type: 'TOGGLE_TIME_PRESSURE' })}
              >
                {t(lang, state.timePressure ? 'settings.on' : 'settings.off')}
              </button>
            </div>
            <MotionToggle lang={lang} />
          </section>
          <AdSlot slot="pause" />
        </div>
      </div>
    </div>
  )
}

import { useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import type { RaceAward } from '../../engine/types'
import { nameSize } from '../draftView'
import { evolutionReport, initGrowth } from '../../engine/growth'
import { EvolutionPanel } from '../components/Evolution'
import { CareerBar } from '../components/CareerBar'
import { Tally } from '../components/Tally'
import { StandingsTop4, RaceRows, TrajectoryBars } from '../components/LeaguePanels'
import { resultScoreText } from './Game'
import { AdSlot } from '../components/AdSlot'
import { interstitialAt } from '../ads'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
}

const BAD_EVENTS = new Set(['injury', 'coldstreak', 'lockerroom'])
const HIGHLIGHT_AWARDS = new Set(['ring', 'fmvp', 'mvp'])
const RACE_AWARDS: RaceAward[] = ['mvp', 'dpoy', 'roy', 'mip']

export function SeasonResult({ state, dispatch }: Props) {
  const lang = state.lang
  const season = state.career.seasons.at(-1)!
  const outcome = state.seasonOutcome!
  // a temporada que acabou já está em career.seasons: ela é 2026 + (len − 1); a próxima, +1
  const year = 2026 + state.career.seasons.length - 1
  const nextYear = year + 1
  const championTeam = teamById(outcome.championTeamId)
  const [view, setView] = useState<'ceremony' | 'balance'>('ceremony')
  const none = t(lang, 'races.noneFinal')
  const mvpId = outcome.winners.mvp
  const mvpName = mvpId === 'you' ? t(lang, 'races.you') : mvpId ? state.league!.players.find(p => p.id === mvpId)?.name ?? none : none
  const mvpLine = mvpId === 'you'
    ? { ppg: season.ppg, rpg: season.rpg, apg: season.apg }
    : outcome.lines.find(l => l.playerId === mvpId) ?? { ppg: 0, rpg: 0, apg: 0 }

  const nameOf = (award: RaceAward): string => {
    const id = outcome.winners[award]
    if (!id) return none
    if (id === 'you') return t(lang, 'races.you')
    return state.league!.players.find(p => p.id === id)?.name ?? none
  }

  const highlightAwards = season.awards.filter(a => HIGHLIGHT_AWARDS.has(a))
  const playerConf = outcome.standings.find(s => s.teamId === season.finalTeamId)?.conf
  const bannerBits = [
    highlightAwards.length > 0 ? highlightAwards.map(a => t(lang, 'award.' + a)).join(' + ') : null,
    season.playoffRun !== 'missed' && season.seed != null && playerConf
      ? t(lang, 'result.confPos', { seed: season.seed, conf: t(lang, 'standings.' + playerConf) })
      : null,
  ].filter(Boolean)

  const run = t(lang, 'run.' + season.playoffRun)
  const titles = state.career.seasons.filter(s => s.awards.includes('ring')).length

  if (view === 'ceremony') {
    return (
      <div className="screen prize">
        <CareerBar state={state} dispatch={dispatch} heavy />
        <div className="prize__body">
          <div>
            <div className="mono-label">{t(lang, 'ceremony.campaignLabel')} · {year}</div>
            <h1 className={`headline headline--red g-spray${season.wonTitle ? '' : ' prize__out'}`} style={{ fontSize: nameSize(run, 330, 72) }}>{run}</h1>
            {season.wonTitle && <Tally n={titles} lang={lang} />}
          </div>

          <div className="card prize__mvp">
            <span className="mono-label">{t(lang, 'ceremony.mvpLabel')}</span>
            <b className={mvpId === 'you' ? 'is-you' : undefined}>{mvpName}</b>
            {mvpId && <span>{t(lang, 'ceremony.line', { ppg: mvpLine.ppg, rpg: mvpLine.rpg, apg: mvpLine.apg })}</span>}
          </div>

          <div>
            <div className="mono-label">{t(lang, 'result.honors')}</div>
            <div className={season.wonTitle ? 'row is-you' : 'row'}>
              <span>{t(lang, 'result.champion')}</span>
              <b>{championTeam.city} {championTeam.name}</b>
            </div>
            {RACE_AWARDS.filter(a => a !== 'mvp').map(award => (
              <div key={award} className={outcome.winners[award] === 'you' ? 'row is-you' : 'row'}>
                <span>{t(lang, 'award.' + award)}</span>
                <b>{nameOf(award)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="dock">
          <button type="button" className="btn btn--ink" onClick={() => setView('balance')}>
            {t(lang, 'ceremony.viewBalance')}
          </button>
        </div>
      </div>
    )
  }

  // o mesmo cálculo que o ADVANCE vai aplicar
  const evolution = evolutionReport(state.build!, state.growth ?? initGrowth(state.build!, state.age), state.age, season)

  const games = [...state.keyGameResults.map(r => ({ r, playoff: false })), ...state.playoffGameResults.map(r => ({ r, playoff: true }))]

  return (
    <div className="screen screen--wide">
      <CareerBar state={state} dispatch={dispatch} heavy />
      <div className="result">
        <div className="result__head">
          <h1 className="headline">{run}</h1>
          {bannerBits.length > 0 && <div className="hint">{bannerBits.join(' · ')}</div>}
        </div>

        <div className="result__col">
          <EvolutionPanel report={evolution} lang={lang} ppg={season.ppg} prevPpg={state.career.seasons.at(-2)?.ppg ?? null} />
          <div>
            <div className="mono-label">{t(lang, 'result.lines')}</div>
            <div className="result__stats">
            {([[season.ppg, 'stat.pts'], [season.rpg, 'stat.reb'], [season.apg, 'stat.ast'], [season.games, 'result.games']] as const).map(([v, k]) => (
              <div key={k}><b>{v}</b><span className="mono-label">{t(lang, k)}</span></div>
            ))}
            </div>
            {season.events.map(ev => <div key={ev} className={BAD_EVENTS.has(ev) ? 'evline evline--bad' : 'evline'}>{t(lang, 'event.' + ev)}</div>)}
          </div>

          {games.length > 0 && (
            <div>
              <div className="mono-label">{t(lang, 'result.lived')}</div>
              {games.map(({ r, playoff }, i) => (
                <div key={i} className="row">
                  <span className={r.won ? 'mark--ok' : 'mark--bad'}>
                    {t(lang, r.won ? 'keygames.win' : 'keygames.loss')} · {resultScoreText(r)}{playoff && ` · ${t(lang, 'result.playoffTag')}`}
                  </span>
                  <b>{r.playerPts} {t(lang, 'stat.pts')}</b>
                </div>
              ))}
            </div>
          )}

          {season.iconicMoments.length > 0 && (
            <div className="result__chips">
              {season.iconicMoments.map((id, i) => <span key={i} className="chip">{t(lang, 'iconic.' + id)}</span>)}
            </div>
          )}
        </div>

        <div className="result__col">
          <h2 className="headline">{t(lang, 'result.leagueTrajectory')}</h2>
          <StandingsTop4 standings={outcome.standings} playerTeamId={season.finalTeamId} lang={lang} />
          <RaceRows races={outcome.races} lang={lang} final />
          <TrajectoryBars state={state} />
        </div>
      </div>

      <AdSlot slot="pause" />
      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => { interstitialAt('seasonEnd'); dispatch({ type: 'ADVANCE' }) }}>
          {t(lang, 'result.advance', { year: nextYear })}
        </button>
      </div>
    </div>
  )
}

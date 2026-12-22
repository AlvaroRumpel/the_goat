import type { Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import { projectedSeed } from '../../engine/schedule'
import { partialMvpRace, projectedNpcLines, projectedStandings } from '../../engine/league'
import { RaceRows } from '../components/LeaguePanels'
import { CareerBar } from '../components/CareerBar'
import { useReveal } from '../hooks/useMotion'
import { CountUp } from '../components/CountUp'
import { wallMarks } from '../seasonView'

interface Props { state: GameState; dispatch: Dispatch<Action> }

export function SeasonAdvanceBody({ state }: { state: GameState }) {
  const lang = state.lang
  const cal = state.calendar!
  const teamId = state.currentOffer!.teamId
  // A4: o trecho recém-simulado ENTRA um jogo por vez (~140ms) com W–L e barra subindo —
  // só apresentação do ticker já calculado; tap pula.
  const recent = cal.ticker.slice(-9)
  const reveal = useReveal(recent.length, 140, cal.played)
  const hidden = recent.length - reveal.shown
  const visible = cal.ticker.slice(0, cal.ticker.length - hidden)
  const wins = visible.filter(g => g.won).length
  const losses = visible.length - wins
  const next = cal.slots[cal.nextSlot] ?? null
  const conf = teamById(teamId).conf
  const pos = projectedSeed(state.league!, teamId, cal.ticker.length ? cal.ticker.filter(g => g.won).length / cal.ticker.length : 0.5)
  const reg = state.pendingRegular!
  const played = cal.played - hidden
  const mvpRace = partialMvpRace(
    state.league!, projectedNpcLines(state.league!), projectedStandings(state.league!),
    { ppg: reg.ppg, rpg: reg.rpg, apg: reg.apg, teamWinPct: cal.ticker.length ? wins / cal.ticker.length : 0.5 },
  )

  return (
    <div className="run" onClick={reveal.done ? undefined : reveal.skip}>
      <div className="run__head">
        <div>
          <div className="mono-label">{t(lang, 'advance.title')}</div>
          <div className="run__record"><CountUp value={wins} ms={200} />-<CountUp value={losses} ms={200} /></div>
        </div>
        <div className="hint">
          <div>{t(lang, 'advance.gameOf', { n: played })}</div>
          <div>{t(lang, 'advance.pos', { pos, conf: t(lang, 'advance.conf.' + conf) })}</div>
        </div>
      </div>

      <div>
        <div className="wall" aria-hidden="true">{wallMarks(cal, hidden).map((m, i) => <i key={i} className={m} />)}</div>
        <div className="wall__legend mono-label">
          <span><i className="win" />{t(lang, 'keygames.win')}</span>
          <span><i className="loss" />{t(lang, 'keygames.loss')}</span>
          <span><i className="win key" />{t(lang, 'advance.keyGames')}</span>
        </div>
      </div>

      <div>
        <div className="run__label">
          <span className={reveal.done ? 'mono-label' : 'mono-label mono-label--red'}>{t(lang, reveal.done ? 'advance.ticker' : 'advance.simulating')}</span>
          {!reveal.done && <span className="mono-label">{t(lang, 'advance.skipHint')}</span>}
        </div>
        {recent.slice(0, reveal.shown).slice(-4).reverse().map(g => (
          <div key={g.gameIndex} className="run__game">
            <span className="hint">{t(lang, 'advance.gameAbbr', { n: g.gameIndex })}</span>
            <span className={g.won ? 'mark--ok' : 'mark--bad'}>{t(lang, g.won ? 'advance.win' : 'advance.loss')}</span>
            <span>{g.opponentTeamId.toUpperCase()} {g.ourScore}–{g.oppScore}</span>
            <span className="hint">{t(lang, 'advance.pts', { n: g.playerPts })}</span>
          </div>
        ))}
      </div>

      <RaceRows races={[mvpRace]} lang={lang} label={t(lang, 'advance.raceLabel')} />
      {next && <div className="hint">{t(lang, 'advance.nextKey', { n: next.gameIndex })}</div>}
    </div>
  )
}

export function SeasonAdvance({ state, dispatch }: Props) {
  const lang = state.lang
  return (
    <div className="screen">
      <CareerBar state={state} dispatch={dispatch} />
      <SeasonAdvanceBody state={state} />
      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => dispatch({ type: 'TAKE_NEXT_GAME' })}>
          {t(lang, 'advance.take')}
        </button>
        <button type="button" className="btn btn--outline" onClick={() => dispatch({ type: 'RUN_TO_PLAYOFFS' })}>
          {t(lang, 'advance.run')}
        </button>
      </div>
    </div>
  )
}

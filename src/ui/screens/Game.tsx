import { useEffect, useRef, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import type { PendingGame, WatchedGameResult } from '../../engine/types'
import { scoreOf, clockOf, defaultOption } from '../../engine/moments'
import { CareerBar } from '../components/CareerBar'
import { ClutchTimer } from '../components/ClutchTimer'
import { Dust, type DustHandle } from '../components/Dust'
import { usePlayReveal } from '../hooks/usePlayReveal'
import { formatSignedDelta } from '../format'
import { ArcadePanel } from '../minigames/Minigame'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
}

function liveMargin(pending: PendingGame): number {
  return pending.baseMargin + pending.outcomes.reduce((n, o) => n + o.delta, 0)
}

export function resultScoreText(r: WatchedGameResult): string {
  const { us, them } = scoreOf(r.margin)
  return `${us}-${them}`
}

/** Uma linha dentro do placar: que jogo é este e o que veio antes. */
function gameContext(state: GameState): string {
  const lang = state.lang
  const pg = state.pendingGame!
  if (state.phase === 'keyGame') {
    const last = state.keyGameResults.at(-1)
    return [t(lang, 'game.kind.' + pg.context.kind), last && t(lang, 'game.lastResult', { score: resultScoreText(last) })].filter(Boolean).join(' · ')
  }
  const pp = state.pendingPlayoffs!
  return [
    t(lang, 'game.round.' + pp.bracket.round),
    pp.bracket.round === 3 && t(lang, 'game.series', { us: pp.seriesUs, them: pp.seriesThem }),
    pp.bracket.round === 3 && t(lang, 'game.number', { n: pg.context.gameNumber ?? pp.seriesUs + pp.seriesThem + 1 }),
  ].filter(Boolean).join(' · ') + (pp.lastSeriesOpponentId ? '\n' + t(lang, 'game.seriesWon', { team: pp.lastSeriesOpponentId.toUpperCase() }) : '')
}

const RISK = { safe: 1, bold: 2, reckless: 3 }

/** Risco em traços de giz: um, dois ou três. O nome do risco vai escrito ao lado. */
function RiskMarks({ risk }: { risk: keyof typeof RISK }) {
  return (
    <svg className="game-option__risk" viewBox="0 0 34 28" aria-hidden="true">
      {Array.from({ length: RISK[risk] }, (_, i) => <path key={i} d={`M${11 + i * 10} 3 ${4 + i * 10} 25`} />)}
    </svg>
  )
}

function MomentPanel({ state, dispatch }: Props) {
  const lang = state.lang
  const pending = state.pendingGame!
  const moment = pending.moments[pending.momentIndex]
  const ourId = (state.currentOffer?.teamId ?? state.pendingPlayoffs?.finalOffer.teamId ?? '').toUpperCase()
  const oppId = pending.context.opponentTeamId.toUpperCase()
  const isClutch = moment?.id === 'clutch'
  const firstGame = state.career.seasons.length === 0 && state.keyGameResults.length === 0
  const arcade = state.career.mode === 'arcade'

  // A5: faixa de desfecho (1.3s) depois de cada decisão — no arcade o próprio minigame
  // anima o desfecho, então a faixa só existe no modo normal.
  const [bannerFor, setBannerFor] = useState(0)
  useEffect(() => {
    if (arcade || pending.outcomes.length === 0) return
    setBannerFor(pending.outcomes.length)
    const id = setTimeout(() => setBannerFor(0), 1300)
    return () => clearTimeout(id)
  }, [pending.outcomes.length, arcade])
  const banner = bannerFor > 0 ? pending.outcomes[bannerFor - 1] : null

  const texts = pending.log.map(e => t(lang, e.textKey, e.params))
  const reveal = usePlayReveal({
    texts,
    ats: pending.log.map(e => e.at),
    stopAt: moment?.at ?? null,
  })
  // o log agora enche a tela (~15 linhas): a linha nova tem que ficar visível sozinha
  const playsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = playsRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [reveal.shown, reveal.typing, reveal.done])
  const dust = useRef<DustHandle>(null)
  useEffect(() => { if (banner?.success && !banner.injury) dust.current?.burst(0.5, 0.2, 34) }, [banner])

  // o cronômetro RODA: segue o relógio virtual, não a última linha revelada
  const clock = clockOf(reveal.t)
  // Placar do cabeçalho interpola continuamente entre a última linha e a próxima pelo
  // relógio — o jogo pontua o tempo todo, as linhas do feed são só os lances marcantes.
  const prev = reveal.shown > 0
    ? pending.log[reveal.shown - 1]
    : { at: 0, score: { us: 0, them: 0 } }
  const next = pending.log[reveal.shown]
  const frac = next && next.at > prev.at
    ? Math.min(1, Math.max(0, (reveal.t - prev.at) / (next.at - prev.at)))
    : 0
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * frac)
  const { us, them } = reveal.done && pending.momentIndex >= pending.moments.length
    ? scoreOf(liveMargin(pending))
    : next
      ? { us: lerp(prev.score.us, next.score.us), them: lerp(prev.score.them, next.score.them) }
      : prev.score

  // teclas 1/2/3 (9c): escolhem a opção do momento aberto
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.hubOpen) return
      if (!reveal.done) return
      if (!moment || arcade) return
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return   // Ctrl+1 = troca de aba, não decisão
      const i = ['1', '2', '3'].indexOf(e.key)
      if (i >= 0 && moment.options[i]) dispatch({ type: 'DECIDE_MOMENT', optionId: moment.options[i].id })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moment, dispatch, state.hubOpen, reveal.done, arcade])

  return (
    <div className="screen screen--wide game">
      <CareerBar state={state} dispatch={dispatch} />
      <div className="game-layout">
        <div className="game-score">
          <div className="game-score__ctx">{gameContext(state)}</div>
          <div className="game-score__row">
            <span className="game-score__side"><small>{ourId}</small><b key={us} className="game-score__num">{us}</b></span>
            <span className={`game-score__clock${isClutch && reveal.done ? ' game-score__clock--last' : ''}`}>{clock}</span>
            <span className="game-score__side game-score__side--opp"><b key={them} className="game-score__num">{them}</b><small>{oppId}</small></span>
          </div>
          {/* A5: barra de momento — quem está por cima AGORA (placar exibido, nunca a margem final) */}
          <div className="game-momentum" aria-hidden="true">
            <div className="game-momentum__marker" style={{ left: `${Math.min(96, Math.max(4, 50 + (us - them) * 2.5))}%` }} />
          </div>
        </div>

        <div className="game-feed">
          <div className="game-plays" ref={playsRef} onClick={reveal.skip}>
            {reveal.shown === 0 && reveal.typing === null && <div className="game-play game-play--pending">{t(lang, 'game.warmup')}</div>}
            {pending.log.slice(0, reveal.shown).map((e, i, arr) => (
              <div key={i} className={`game-play${e.fromDecision ? ' game-play--decision' : ''}${i === arr.length - 1 && reveal.typing === null ? ' game-play--last' : ''}`}>
                <span className="game-play__clock">{e.clock}</span>
                <span className="game-play__text">{texts[i]}</span>
                <span className="game-play__score">{e.score.us}–{e.score.them}</span>
              </div>
            ))}
            {reveal.typing !== null && (
              <div className="game-play game-play--typing game-play--last">
                <span className="game-play__clock">{pending.log[reveal.shown]?.clock}</span>
                <span className="game-play__text">{reveal.typing}</span>
              </div>
            )}
          </div>
          {banner && (
            <div className={`game-banner${banner.injury || !banner.success ? ' game-banner--bad' : ''}`}>
              {t(lang, banner.injury ? 'game.banner.injury' : banner.success ? 'game.banner.hit' : 'game.banner.miss')}
              <small>{formatSignedDelta(banner.delta)}</small>
            </div>
          )}
          <Dust ref={dust} />
        </div>

        <div className="game-desktop-hint mono-label">
          {t(lang, 'game.keys')}
        </div>

        <div className="game-side">
          <div className="game-moments">
            <span className="mono-label">{t(lang, 'game.momentsLabel')}</span>
            {/* marcas numa linha de giz: cheia = deu certo, ✕ = não deu, laranja = agora */}
            <div className="moment-strip">
              {pending.moments.map((m, i) => {
                const done = pending.outcomes[i]
                const how = done ? (done.delta > 0 ? 'moment-card--ok' : 'moment-card--bad') : i === pending.momentIndex ? 'moment-card--now' : ''
                return (
                  <div key={m.id} className={`moment-card ${how}`}>
                    <i aria-hidden="true" />
                    <span>{t(lang, 'moment.' + m.id + '.label')}</span>
                    {/* I-2: delta vem ponderado por 3/n (fracionário pra n != 3, e sujo de
                        ponto flutuante pra n=5) — 1 casa decimal preserva a informação real
                        de que um jogo de 5 momentos pesa menos por momento que um de 3,
                        sem arredondar pra inteiro e escondê-la. */}
                    {done && <b>{formatSignedDelta(done.delta)}</b>}
                  </div>
                )
              })}
            </div>
          </div>

          {arcade && <ArcadePanel state={state} dispatch={dispatch} active={reveal.done && !!moment} board={{ us, them, ourId, oppId, clock }} />}
          {!arcade && reveal.done && moment && (
            <div className="game-decision">
              <p className="game-decision__what">{t(lang, moment.situationKey, moment.params)}</p>
              {state.timePressure && isClutch && reveal.done && (
                <ClutchTimer
                  ms={8000}
                  paused={state.hubOpen}
                  lang={lang}
                  onExpire={() => dispatch({ type: 'DECIDE_MOMENT', optionId: defaultOption(moment).id })}
                />
              )}
              <div className="game-decision__options">
                {moment.options.map((option, i) => (
                  <button key={option.id} type="button" className="game-option"
                    onClick={() => dispatch({ type: 'DECIDE_MOMENT', optionId: option.id })}>
                    <RiskMarks risk={option.risk} />
                    <span className="game-option__what">
                      {t(lang, 'option.' + option.id)}
                      <small>{t(lang, 'risk.' + option.risk)}{option.injuryRisk !== undefined ? ` · ${t(lang, 'risk.injury')}` : ''}</small>
                    </span>
                    <span className="game-option__attr">{t(lang, 'slot.' + option.attr)}</span>
                    <kbd>{i + 1}</kbd>
                  </button>
                ))}
              </div>
              {/* embaixo das opções: ensina sem empurrar os botões para fora da tela */}
              {firstGame && <p className="game-decision__tip">{t(lang, 'game.tutorial')}</p>}
              <button type="button" className="game-decision__skip" onClick={() => dispatch({ type: 'SKIP_GAME' })}>
                {t(lang, 'game.simulate')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function SeriesScreen({ state, dispatch }: Props) {
  const lang = state.lang
  const pp = state.pendingPlayoffs!
  const opp = teamById(pp.opponentTeamId)
  const gameNumber = pp.seriesUs + pp.seriesThem + 1
  const seriesCloses = pp.seriesUs === 3
  const seriesOver = pp.seriesThem === 3

  return (
    <div className="screen">
      <CareerBar state={state} dispatch={dispatch} heavy />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="mono-label" style={{ textAlign: 'center' }}>{t(lang, 'game.round.' + pp.bracket.round)}</div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          <div className="headline" style={{ fontSize: 92, lineHeight: 0.8, color: 'var(--accent)' }}>{pp.seriesUs}</div>
          <div className="mono-label">{t(lang, 'series.label')}</div>
          <div className="headline" style={{ fontSize: 92, lineHeight: 0.8, color: 'var(--rival)' }}>{pp.seriesThem}</div>
        </div>

        <div className="headline" style={{ fontSize: 20, textAlign: 'center' }}>
          {t(lang, 'series.at', { n: gameNumber, team: opp.city })}
        </div>

        <div className="mono" style={{ fontSize: 14, color: 'var(--text-dim)', textAlign: 'center' }}>
          {t(lang, 'game.series', { us: pp.seriesUs, them: pp.seriesThem })}
        </div>

        <div className="strip strip--ink" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="mono-label">{t(lang, 'series.stake')}</div>
          <div className="mark--ok">
            {t(lang, 'series.win')} · {t(lang, seriesCloses ? 'series.winCloseout' : 'series.winEffect')}
          </div>
          <div className="mark--bad">
            {t(lang, 'series.lose')} · {t(lang, seriesOver ? 'series.loseEffect' : 'series.loseGame')}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: 'ADVANCE_GAME' })}>
            {t(lang, 'series.play', { n: gameNumber })}
          </button>
          <button type="button" className="btn btn--outline" onClick={() => dispatch({ type: 'SKIP_SERIES' })}>
            {t(lang, 'series.sim', { n: gameNumber })}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Game(props: Props) {
  if (props.state.phase === 'playoffGame' && !props.state.pendingGame) return <SeriesScreen {...props} />
  return <MomentPanel {...props} />
}

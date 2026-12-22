import { useState, type Dispatch, type ReactNode } from 'react'
import type { Action, GameState } from '../../state'
import { t, type Lang } from '../../i18n'
import { teamById } from '../../data/teams'
import { performanceRatio, RETIRE_MIN_AGE } from '../../engine/season'
import { INTERACTIVE_EVENTS } from '../../engine/events'
import type { Focus, Headline } from '../../engine/types'
import { initGrowth, previewTraining } from '../../engine/growth'
import { GrowthBar } from '../components/Evolution'
import { ovrNow, seasonOvr } from '../growthView'
import { OfferCard } from '../components/OfferCard'
import { CareerBar } from '../components/CareerBar'
import { Crest } from '../components/Crest'
import { Icon, type IconName } from '../components/Icon'
import { ballSvg } from '../figure/rig'
import { nameSize } from '../draftView'
import { SeasonResult } from './SeasonResult'
import { SeasonAdvanceBody } from './SeasonAdvance'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
  bar?: ReactNode                 // só no duelo, no lugar da barra da carreira
}

const BALL = { __html: ballSvg(11) }
const FOCUSES: Focus[] = ['scoring', 'defense', 'leadership', 'health']

export function Season(props: Props) {
  switch (props.state.phase) {
    case 'preseason': return <Preseason {...props} />
    case 'seasonResult': return <SeasonResult {...props} />
    case 'tradeDecision': return <TradeDecision {...props} />
    case 'eventDecision': return <EventDecision {...props} />
    case 'freeAgency': return <FreeAgency {...props} />
    case 'retireDecision': return <RetireDecision {...props} />
    default: return null
  }
}

// até 5 manchetes; drafts (podem ser muitas por ano) capados em 2.
function headlineItems(headlines: Headline[]): Headline[] {
  const items: Headline[] = []
  let draftCount = 0
  for (const h of headlines) {
    if (h.kind === 'draft') {
      if (draftCount >= 2) continue
      draftCount++
    }
    items.push(h)
    if (items.length >= 5) break
  }
  return items
}

function headlineText(lang: Lang, h: Headline): string {
  if (h.kind === 'trade') return t(lang, 'headline.trade', { player: h.playerName, from: h.fromTeamId.toUpperCase(), to: h.toTeamId.toUpperCase() })
  if (h.kind === 'retire') return t(lang, 'headline.retire', { player: h.playerName })
  if (h.kind === 'mentor') return t(lang, 'headline.mentor', { player: h.playerName, from: h.from, to: h.to })
  return t(lang, 'headline.draft', { player: h.playerName, team: h.teamId.toUpperCase() })
}

// cada foco é uma jogada de prancheta: bola = você, x = marcador, linha cheia = corrida, tracejada = passe
const PLAY: Record<Focus, ReactNode> = {
  scoring: <><path d="M22 60C34 34 60 22 92 25" /><path className="tip" d="M83 18L94 25L84 32" /><path className="x" d="M54 46l10 10m0-10l-10 10" /><circle className="you" cx="20" cy="66" r="7" /></>,
  defense: <><path d="M30 24V44M22 44H38M62 38V58M54 58H70M94 24V44M86 44H102" /><path className="x" d="M25 11l10 10m0-10L25 21M57 25l10 10m0-10L57 35M89 11l10 10m0-10L89 21" /><path className="pass" d="M18 68C42 78 84 78 106 68" /></>,
  leadership: <><path className="pass" d="M53 42L28 25M67 42L92 25M53 50L28 64M67 50L92 64" /><circle cx="21" cy="20" r="7" /><circle cx="99" cy="20" r="7" /><circle cx="21" cy="69" r="7" /><circle cx="99" cy="69" r="7" /><circle className="you" cx="60" cy="46" r="8" /></>,
  health: <><path d="M20 58C22 6 92 4 98 48" /><path className="tip" d="M90 40L99 50L106 38" /><path className="x" d="M54 40l11 11m0-11L54 51M42 58l9 9m0-9l-9 9M69 58l9 9m0-9l-9 9" /><circle className="you" cx="20" cy="66" r="7" /></>,
}

function Preseason({ state, dispatch, bar }: Props) {
  const lang = state.lang
  const offer = state.currentOffer!
  const team = teamById(offer.teamId)
  const [selected, setSelected] = useState<Focus>(state.career.seasons.at(-1)?.focus ?? 'scoring')
  const headlines = headlineItems(state.headlines).slice(0, 3)
  const growth = state.growth ?? initGrowth(state.build!, state.age)
  const growing = previewTraining(state.build!, growth, state.age, 'scoring') !== null   // depois do auge não há o que treinar

  return (
    <div className="screen pre">
      {bar ?? <CareerBar state={state} dispatch={dispatch} />}
      <div className="pre__team">
        <Crest teamId={offer.teamId} size={52} />
        <h1 className="headline">{team.city} {team.name}</h1>
      </div>

      {headlines.length > 0 && (
        <div className="pre__news">
          <div className="mono-label">{t(lang, 'preseason.league')}</div>
          {headlines.map((h, i) => <div key={i}>{headlineText(lang, h)}</div>)}
        </div>
      )}

      <h2 className="headline pre__work">{t(lang, 'preseason.work')}</h2>
      {growing && <p className="hint pre__legend">{t(lang, state.career.seasons.length ? 'evo.legend' : 'evo.legendRookie')}</p>}
      <div className={growing ? 'plays plays--grow' : 'plays'}>
        {FOCUSES.map(f => (
          <button key={f} type="button" aria-pressed={f === selected} className={f === selected ? 'play card on-chalk' : 'play card'} onClick={() => setSelected(f)}>
            <svg viewBox="0 0 120 84" aria-hidden="true">{PLAY[f]}</svg>
            <b>{t(lang, 'focus.' + f)}</b>
            <span className="hint">{t(lang, `focus.${f}.desc`)}</span>
            {previewTraining(state.build!, growth, state.age, f)?.map(x => (
              <span key={x.slot} className="play__attr">
                <span>{t(lang, x.slot === 'three' ? 'slot.threeShort' : 'slot.' + x.slot)}</span>
                <b>{x.now}{x.next !== x.now && ` → ${x.next}`}</b>
                <GrowthBar now={x.now} next={x.next} ceil={x.ceil} />
                <span className="hint">{t(lang, 'evo.ceil', { n: x.ceil })}</span>
              </span>
            ))}
          </button>
        ))}
      </div>

      <div className="dock">
        <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: 'PLAY_SEASON', focus: selected })}>
          {t(lang, 'preseason.start')}
        </button>
      </div>
    </div>
  )
}

// Encruzilhada: cada escolha com a consequência embaixo do próprio botão.
function Crossroads({ lang, icon, title, desc, choices }: {
  lang: Lang; icon: IconName; title: string; desc?: string; choices: { label: string; effect: string; go: () => void }[]
}) {
  return (
    <div className="modal-veil">
      <div className="crossroads-card">
        <div className="crossroads__tag"><Icon name={icon} tone="accent" size={20} />{t(lang, 'crossroads.label')}</div>
        <h1 className="headline">{title}</h1>
        {desc && <p>{desc}</p>}
        {choices.map((c, i) => (
          <div key={c.label}>
            <button type="button" className={i === 0 ? 'btn btn--primary' : 'btn btn--outline'} onClick={c.go}>{c.label}</button>
            <p className="hint">{c.effect}</p>
          </div>
        ))}
        <div className="mono-label crossroads__note">{t(lang, 'crossroads.note')}</div>
      </div>
    </div>
  )
}

function TradeDecision({ state, dispatch }: Props) {
  const lang = state.lang
  const team = teamById(state.pendingRegular!.tradeOffer!.teamId)
  const go = (accept: boolean) => () => dispatch({ type: 'TRADE_DECISION', accept })
  return (
    <div className="screen">
      <CareerBar state={state} dispatch={dispatch} />
      {state.calendar && <SeasonAdvanceBody state={state} />}
      <Crossroads
        lang={lang} icon="trade" title={t(lang, 'trade.desc', { team: `${team.city} ${team.name}` })}
        choices={[
          { label: t(lang, 'trade.accept'), effect: t(lang, 'trade.accept.effect'), go: go(true) },
          { label: t(lang, 'trade.reject'), effect: t(lang, 'trade.stay.effect'), go: go(false) },
        ]}
      />
    </div>
  )
}

function EventDecision({ state, dispatch, bar }: Props) {
  const lang = state.lang
  const ev = state.pendingEvents!.find(e => INTERACTIVE_EVENTS.includes(e))!
  return (
    <div className="screen">
      {bar ?? <CareerBar state={state} dispatch={dispatch} />}
      <Crossroads
        lang={lang} icon={ev === 'injury' ? 'injury' : 'crossroads'} title={t(lang, `eventdec.${ev}.title`)} desc={t(lang, `eventdec.${ev}.desc`)}
        choices={(['a', 'b'] as const).map(c => ({
          label: t(lang, `eventdec.${ev}.${c}`), effect: t(lang, `eventdec.${ev}.${c}Effect`), go: () => dispatch({ type: 'EVENT_DECISION', choice: c }),
        }))}
      />
    </div>
  )
}

function FreeAgency({ state, dispatch }: Props) {
  const lang = state.lang
  const ratio = performanceRatio(state.career.seasons)
  const heavyDecline = ratio !== null && ratio < 0.55
  const [selected, setSelected] = useState(0)
  const offer = state.offers[selected]
  const team = teamById(offer.teamId)
  const now = ovrNow(state)
  const past = state.career.seasons.find(s => s.age === state.age - 2)
  const before = past ? seasonOvr(state.build!, past) : now

  return (
    <div className="screen fa">
      <CareerBar state={state} dispatch={dispatch} />
      <div className="mono-label">{t(lang, 'fa.over')}</div>
      <h1 className="headline">{t(lang, 'fa.headline')}</h1>
      {before > now && <p className="hint">{t(lang, 'fa.ovrDrop', { n: now, before })}</p>}

      <div className="offers">
        {state.offers.map((o, i) => (
          <OfferCard key={o.teamId} team={teamById(o.teamId)} profile={o.profile} lang={lang} featured={i === selected} onClick={() => setSelected(i)} />
        ))}
      </div>
      <p className="mono-label">{t(lang, 'nbadraft.contractNote')}</p>

      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => dispatch({ type: 'CHOOSE_OFFER', offer })}>
          {t(lang, 'nbadraft.sign', { team: `${team.city} ${team.name}` })}
        </button>
        {(state.age >= 31 || (heavyDecline && state.age >= RETIRE_MIN_AGE)) && (
          <button type="button" className="btn btn--outline btn--outline-red" onClick={() => dispatch({ type: 'RETIRE_DECISION', retire: true })}>
            {t(lang, 'fa.hang')}
          </button>
        )}
      </div>
    </div>
  )
}

function RetireDecision({ state, dispatch }: Props) {
  const lang = state.lang
  const n = state.career.seasons.length + 1
  const ratio = performanceRatio(state.career.seasons)
  const heavyDecline = ratio !== null && ratio < 0.55
  const eovs = state.career.seasons.slice(-10).map(s => seasonOvr(state.build!, s))
  const peakIdx = eovs.indexOf(Math.max(...eovs))
  const current = ovrNow(state)   // o ADVANCE já envelheceu: é o valor que o balanço anunciou
  const peak = Math.max(...eovs)

  const title = t(lang, 'retire.title')

  return (
    <div className="screen retire">
      <CareerBar state={state} dispatch={dispatch} />
      {/* quadra vazia, bola parada */}
      <svg className="retire__court" viewBox="0 0 346 150" aria-hidden="true">
        <path d="M2 148H344M24 148C24 -4 322 -4 322 148M128 148V74H218V148M128 74A45 34 0 0 1 218 74" />
        <g transform="translate(236 137)" dangerouslySetInnerHTML={BALL} />
      </svg>
      <div className="mono-label">{t(lang, 'retire.season', { n })} · {t(lang, 'season.age', { age: state.age })}</div>
      <h1 className="headline headline--red" style={{ fontSize: nameSize(title, 480, 46) }}>{title}</h1>
      <p className="hint">{t(lang, heavyDecline ? 'retire.desc.pressure' : 'retire.desc', { age: state.age })}</p>

      <div className="row"><span>{t(lang, 'retire.effOverall')}</span><b>{peak} → {current}</b></div>
      <div className="retire-decline" aria-hidden="true">
        {eovs.map((eov, i) => (
          <div
            key={i}
            className={i === peakIdx ? 'retire-decline__bar retire-decline__bar--peak' : i >= eovs.length - 3 ? 'retire-decline__bar retire-decline__bar--late' : 'retire-decline__bar'}
            style={{ height: Math.max(4, Math.round(((eov - 40) / (99 - 40)) * 56)) }}
          />
        ))}
      </div>

      <div className="dock">
        <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: 'RETIRE_DECISION', retire: false })}>
          {t(lang, 'retire.continue')}
        </button>
        <button type="button" className="btn btn--outline btn--outline-red" onClick={() => dispatch({ type: 'RETIRE_DECISION', retire: true })}>
          {t(lang, 'retire.stop')}
        </button>
      </div>
    </div>
  )
}

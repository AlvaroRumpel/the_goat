import { useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { SLOT_ORDER, type SlotId } from '../../engine/types'
import { PLAYERS, playerById } from '../../data/players'
import { useSpin } from '../hooks/useMotion'
import { CountUp } from '../components/CountUp'
import { draftAttrs } from '../../engine/draft'
import { draftTiles, nameSize } from '../draftView'
import { motionActive } from '../motion'
import type { DustHandle } from '../components/Dust'
import { Figure } from '../figure/Figure'
import { Stage } from '../figure/Stage'
import { legendLook } from '../figure/look'
import { DraftDone } from './DraftDone'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
  bar?: ReactNode                 // só no duelo
}

const STRIKE_MS = 400

export function AttrDraft(props: Props) {
  if (props.state.phase === 'draftDone') return <DraftDone {...props} />
  return <DraftRound {...props} />
}

function DraftRound({ state, dispatch, bar }: Props) {
  const [selected, setSelected] = useState<SlotId | null>(null)
  const [still, setStill] = useState<string | null>(null)   // lenda cujo desenho o toque pulou
  const [gone, setGone] = useState<string | null>(null)     // lenda riscada, só enfeite: o roubo já valeu
  const dust = useRef<DustHandle>(null)
  const lang = state.lang
  const goat = state.career.mode === 'goat'
  const player = playerById(state.currentPlayerId!)
  // A2: o sorteio é visto — o nome cicla outras lendas (índices fixos, zero RNG) por ~700ms
  const spinAlts = Array.from({ length: 12 }, (_, i) => PLAYERS[(PLAYERS.indexOf(player) + 17 * (i + 1)) % PLAYERS.length].name)
  const spin = useSpin(player.id, player.name, spinAlts, 700)
  const tiles = draftTiles(player, state.picks)
  const sel = tiles.find(x => x.slot === selected && !x.mine) ?? null
  const slotName = (slot: SlotId) => t(lang, 'slot.' + slot)

  useEffect(() => {
    if (!gone) return
    const id = setTimeout(() => setGone(null), STRIKE_MS)
    return () => clearTimeout(id)
  }, [gone])

  const steal = (slot: SlotId) => {
    if (motionActive()) {
      setGone(player.id)
      dust.current?.burst(0.5, 0.5)
    }
    dispatch({ type: 'DRAFT_STEAL', slot })
    setSelected(null)
  }
  const reroll = () => {
    dispatch({ type: 'DRAFT_REROLL' })
    setSelected(null)
  }

  const [firstName, ...rest] = spin.text.split(' ')
  const lastName = rest.join(' ')

  const projectedOvr = sel && !goat
    ? (() => {
        const vals = Object.values(draftAttrs([...state.picks, { playerId: player.id, slot: sel.slot }]).owned)
        return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
      })()
    : null

  return (
    <div className="screen draft">
      <div className="draft__who">
        {bar}
        <div className="draft__round">
          <div className="mono-label">{t(lang, 'draft.round', { n: state.draftRound + 1 })}</div>
          <div className="draft__steps" aria-hidden="true">
            {SLOT_ORDER.map((slot, i) => (
              <i key={slot} className={i < state.draftRound ? 'is-done' : i === state.draftRound ? 'is-now' : undefined} />
            ))}
          </div>
        </div>
        <h1 className="draft__name" aria-label={player.name} style={{ opacity: spin.settled ? 1 : 0.55 }}>
          <span className="draft__first" style={{ fontSize: nameSize(firstName, 230, 34) }}>{firstName}</span>
          {lastName && (
            <span key={spin.settled ? player.id : 'spin'} className={spin.settled ? 'g-spray' : undefined} style={{ fontSize: nameSize(lastName, 316, 56) }}>{lastName}</span>
          )}
        </h1>
        <div className="mono-label draft__era">{t(lang, 'era.' + player.era)}</div>
        <Stage
          court="half" id={player.id} dust={dust}
          spec={spin.settled ? legendLook(player, goat) : null}
          draw={still !== player.id}
          onTap={() => { spin.skip(); setStill(player.id) }}
        >
          {gone && (
            <div className="stage__gone" aria-hidden="true">
              <Figure spec={legendLook(playerById(gone), goat)} />
              <svg className="g-strike" viewBox="0 0 100 100"><path pathLength="1" d="M8 12L92 90" /><path pathLength="1" d="M90 10L10 92" /></svg>
            </div>
          )}
        </Stage>
      </div>

      <div className="draft__pick">
        <div className="draft__tiles">
          {tiles.map(x => x.mine ? (
            <div key={x.slot} className="tile tile--mine">
              <span className="tile__name">{slotName(x.slot)}<small>{t(lang, 'draft.owned')}</small></span>
              <span className="tile__num">{x.value}</span>
            </div>
          ) : (
            <button
              key={x.slot} type="button" data-testid="attr-row" aria-pressed={sel === x}
              className={sel === x ? 'tile on-chalk' : 'tile'}
              onClick={() => setSelected(x.slot)}
            >
              <span className="tile__name">
                {slotName(x.slot)}
                {!goat && <small>{t(lang, 'draft.price', { slot: x.priceSlot === 'three' ? t(lang, 'slot.threeShort') : slotName(x.priceSlot), n: x.price })}</small>}
              </span>
              <span className="tile__num">
                {goat ? '??' : <CountUp key={player.id} value={x.value} ms={550} />}
                {!goat && x.becomes !== null && <small>{t(lang, 'draft.becomes', { n: x.becomes })}</small>}
              </span>
            </button>
          ))}
        </div>

        <div className={goat ? 'draft__note draft__note--goat' : 'draft__note'}>
          {projectedOvr !== null ? t(lang, 'draft.projected', { n: projectedOvr }) : t(lang, goat ? 'draft.goat.hint' : 'draft.hint')}
        </div>

        <div className="draft__actions">
          <button type="button" className="btn btn--primary" disabled={!sel} onClick={() => sel && steal(sel.slot)}>
            {!sel ? t(lang, 'draft.pickOne')
              : goat ? t(lang, 'draft.goat.stealBtn', { slot: slotName(sel.slot) })
              : t(lang, 'draft.stealBtn', { slot: slotName(sel.slot), n: sel.value })}
          </button>
          {!goat && (
            <button type="button" className="btn btn--outline" disabled={state.rerollsLeft <= 0} onClick={reroll}>
              {t(lang, 'draft.rerollShort', { n: state.rerollsLeft })}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

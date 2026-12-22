import { useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { SLOT_ORDER, type SlotId } from '../../engine/types'
import { CountUp } from '../components/CountUp'
import type { DustHandle } from '../components/Dust'
import { archetypeView, nameSize } from '../draftView'
import { Stage } from '../figure/Stage'
import { playerLook } from '../figure/look'
import { track } from '../analytics'

// O 8º roubo troca de tela no ato: o segundo toque de um toque duplo cairia neste botão, e confirmar não tem volta.
const GUARD_MS = 400
const DUST_AT = 1200   // a poeira sai quando o nome termina de ser pichado

export function DraftDone({ state, dispatch, bar }: { state: GameState; dispatch: Dispatch<Action>; bar?: ReactNode }) {
  const [skipped, setSkipped] = useState(false)
  const dust = useRef<DustHandle>(null)
  const [shownAt] = useState(() => performance.now())
  const lang = state.lang
  const build = state.build!
  const { best, price, more } = archetypeView(build)
  const name = t(lang, 'archetype.name.' + build.archetype)
  const slotName = (slot: SlotId) => t(lang, 'slot.' + slot)

  useEffect(() => {
    if (skipped) return
    const id = setTimeout(() => dust.current?.burst(0.5, 0.95, 50), DUST_AT)
    return () => clearTimeout(id)
  }, [skipped])

  const items = price.map(p => `${slotName(p.slot)} ${p.value}`)
  if (more > 0) items.push(t(lang, 'draft.done.more', { n: more }))
  const last = items.pop()
  const list = more > 0 ? `${items.join(', ')} ${last}` : [...items, last].join(t(lang, 'list.and'))

  return (
    <div className={skipped ? 'screen arch g-skip' : 'screen arch'}>
      <div className="arch__main">
        <div className="arch__who">
          {bar}
          <div className="arch__ovr">
            <b><CountUp value={build.overall} ms={skipped ? 0 : 900} /></b>
            <span className="mono-label">{t(lang, 'draft.done.debutOvr')}</span>
          </div>
          <Stage court="circle" id="me" dust={dust} spec={playerLook(build, state.career.number)} onTap={() => setSkipped(true)} />
        </div>

        <div className="arch__what">
          <div className="mono-label">{t(lang, 'archetype.pos.' + build.archetype)}</div>
          <h1 className="headline headline--red g-spray arch__name" style={{ fontSize: nameSize(name, 330) }}>{name}</h1>
          <p>{t(lang, 'archetype.desc.' + build.archetype)}</p>
          <p className="arch__price">{last === undefined ? t(lang, 'draft.done.lowNone') : t(lang, 'draft.done.price', { list })}</p>

          <div className="arch__best">
            {best.map(b => (
              <div key={b.slot} className="tile">
                <span>{slotName(b.slot)}</span>
                <b className="tile__num">{b.value}</b>
                <small>{t(lang, 'draft.done.from', { name: b.from })}</small>
              </div>
            ))}
          </div>

          <button
            type="button" className="btn btn--primary"
            // Toque registrado antes do dispatch: toque sem phase_view nbaDraft depois = não avançou;
            // sem toque nenhum antes do $pageleave = toque não chegou ao botão (suspeita: anúncio âncora).
            onClick={() => {
              if (performance.now() - shownAt < GUARD_MS) return
              if (!bar) track('draft_confirm_tap', { overall: build.overall })
              dispatch({ type: 'CONFIRM_BUILD' })
            }}
          >
            {t(lang, bar ? 'duel.team.title' : 'draft.done.next')}
          </button>
        </div>
      </div>

      <details className="arch__all">
        <summary>{t(lang, 'draft.done.all')}</summary>
        {SLOT_ORDER.map(slot => {
          const val = build.attributes[slot]
          return (
            <div key={slot} className="arch__row">
              <span>{slotName(slot)}</span>
              <div className="bar"><div className={val < 70 ? 'bar__fill bar__fill--bad' : 'bar__fill'} style={{ width: `${val}%` }} /></div>
              <b>{val}</b>
            </div>
          )
        })}
      </details>
    </div>
  )
}

import { useMemo, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import type { GameMode } from '../../engine/types'
import { t, type Lang } from '../../i18n'
import { nameSize } from '../draftView'
import { Figure } from '../figure/Figure'
import type { FigureSpec } from '../figure/rig'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
}

const MODE_ORDER: readonly GameMode[] = ['normal', 'arcade', 'goat', 'rapido']
const LINE_KEYS = ['line1', 'line2', 'line3'] as const
const NUMBER_SUGGESTIONS = [3, 8, 11, 24, 77] as const

export function Setup({ state, dispatch }: Props) {
  if (state.phase === 'setupMode') return <ModeStep state={state} dispatch={dispatch} />
  return <IdentityStep state={state} dispatch={dispatch} />
}

/** Boneco, nome e número. O duelo usa os mesmos, com outra frase embaixo do nome. */
export function IdentityFields({ lang, name, number, onName, onNumber, note }: {
  lang: Lang; name: string; number: number | null; onName(v: string): void; onNumber(n: number | null): void; note?: string
}) {
  const [typing, setTyping] = useState(false)
  // o traço de giz só na chegada: trocar ou apagar o número não redesenha o boneco
  const [drawn, setDrawn] = useState(false)
  const pick = (n: number | null) => { onNumber(n); setDrawn(true) }

  const trimmed = name.trim()
  const lastName = trimmed.split(/\s+/).at(-1) ?? ''
  const showPress = trimmed.length >= 2
  const me = useMemo<FigureSpec>(() => ({ pose: 'stand', era: '2020s', side: 'you', num: number ?? undefined, sleeve: true, wrist: true, ball: true }), [number])

  return (
    <div className="setup__me">
      <div className="setup__stage">
        <Figure spec={me} draw={!drawn} />
      </div>
      <div className="setup__form">
        <label className="mono-label" htmlFor="setup-name">{t(lang, 'setup.nameLabel')}</label>
        <input id="setup-name" className="setup__input" type="text" value={name} maxLength={22} autoComplete="off" onChange={e => onName(e.target.value)} />
        <div className="hint setup__press">{note ?? (showPress ? t(lang, 'setup.press', { lastName }) : null)}</div>

        <div className="setup__row">
          <span className="mono-label">{t(lang, 'setup.numberLabel')}</span>
          <button type="button" className="topbar__link" onClick={() => setTyping(v => !v)}>
            {t(lang, 'setup.typeOther')}
          </button>
        </div>
        {typing ? (
          <input
            className="setup__input"
            aria-label={t(lang, 'setup.numberLabel')}
            type="number"
            inputMode="numeric"
            min={0}
            max={99}
            value={number ?? ''}
            onChange={e => {
              const v = e.target.value
              if (v === '') { pick(null); return }
              const n = Math.trunc(Number(v))
              if (Number.isNaN(n)) return
              pick(Math.min(99, Math.max(0, n)))
            }}
          />
        ) : (
          <div className="setup__nums">
            {NUMBER_SUGGESTIONS.map(n => (
              <button key={n} type="button" aria-pressed={n === number} className={n === number ? 'card on-chalk' : 'card'} onClick={() => pick(n)}>
                {String(n).padStart(2, '0')}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function IdentityStep({ state, dispatch }: Props) {
  const { lang } = state
  const [name, setName] = useState('')
  const [number, setNumber] = useState<number | null>(null)
  const canBegin = name.trim().length >= 2 && number !== null

  return (
    <div className="screen setup">
      <div className="setup__top">
        <span className="mono-label">{t(lang, 'setup.step2')}</span>
        <span className="mono-label">{t(lang, 'setup.modeRecap')}: <b>{t(lang, `mode.${state.setup.mode}.name`)}</b></span>
      </div>

      <IdentityFields lang={lang} name={name} number={number} onName={setName} onNumber={setNumber} />

      <div className="dock">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!canBegin}
          onClick={() => dispatch({ type: 'BEGIN_CAREER', seed: Date.now() % 2 ** 31, name, number: number! })}
        >
          {t(lang, 'setup.begin')}
        </button>
        <div className="mono-label dock__note">{t(lang, 'setup.beginNote')}</div>
      </div>
    </div>
  )
}

function ModeStep({ state, dispatch }: Props) {
  const { lang } = state
  const [sel, setSel] = useState<GameMode>('normal')
  const title = t(lang, 'setup.modeTitle')

  return (
    <div className="screen setup">
      <div className="setup__top">
        <span className="mono-label">{t(lang, 'setup.step1')}</span>
        <button type="button" className="topbar__link" onClick={() => dispatch({ type: 'BACK_HOME' })}>
          {t(lang, 'setup.back')}
        </button>
      </div>

      <h1 className="headline headline--red setup__title g-spray" style={{ fontSize: nameSize(title, 480, 44) }}>{title}</h1>

      <div className="setup__modes">
        {MODE_ORDER.map(id => {
          const isSel = id === sel
          return (
            <button key={id} type="button" aria-pressed={isSel} className={isSel ? 'card on-chalk' : 'card'} onClick={() => setSel(id)}>
              <span className="setup__row">
                <b>{t(lang, `mode.${id}.name`)}</b>
                <span className="mono-label">{t(lang, isSel ? 'setup.chosen' : `mode.${id}.meta`)}</span>
              </span>
              {isSel
                ? <span className="setup__lines">{LINE_KEYS.map(k => <span key={k}>{t(lang, `mode.${id}.${k}`)}</span>)}</span>
                : <span className="hint">{t(lang, `mode.${id}.desc`)}</span>}
            </button>
          )
        })}
      </div>
      <div className="mono-label">{t(lang, 'setup.modeNote')}</div>

      <div className="dock">
        <button type="button" className="btn btn--ink" onClick={() => dispatch({ type: 'SET_MODE', mode: sel })}>
          {t(lang, 'setup.continue')}
        </button>
      </div>
    </div>
  )
}

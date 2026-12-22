import { useEffect, useRef, useState } from 'react'
import { t, type Lang } from '../../i18n'
import { createRng } from '../../engine/rng'
import { idle, PTS, runPossession, sideOf, start, step, type Attack, type Attrs, type Dribble, type Finish, type State } from '../../engine/duelo/clash'
import { DUEL_VER, POSSESSIONS } from '../../engine/duelo/rules'
import { summarize } from '../../duelo/run'
import type { DuelLocal } from '../../duelo/store'
import { MinigameFrame } from '../minigames/Minigame'
import { describe, moveName, short } from './parts'
import { Quadra } from './Quadra'

const TICK = 50, MAX = 3
const DRIBBLES: Dribble[] = ['crossL', 'crossR', 'spin', 'hesi', 'legs']
const FINISHES: Finish[] = ['driveL', 'driveR', 'pumpFake', 'shoot']
const STILL = sideOf({ three: 80, finishing: 80, handles: 80, passing: 80, defense: 80, rebounding: 80, physical: 80, clutch: 80 })

export function Ataques({ l, lang, save, onExit }: { l: DuelLocal; lang: Lang; save(p: Partial<DuelLocal>): void; onExit(): void }) {
  const mine = l.attacks
  const [slot, setSlot] = useState<number | null>(mine.length < POSSESSIONS ? mine.length : null)   // null = revisar
  const [attrs] = useState(() => summarize(l.run!).attrs)
  const foe = short(l.foe) || t(lang, 'duel.foe')
  const clock = t(lang, 'duel.attack.clock', { n: (slot ?? POSSESSIONS - 1) + 1 })

  if (slot === null) return (
    <div className="screen">
      <div className="topbar du-bar"><span className="topbar__meta">{t(lang, 'duel.review.label')}</span><button type="button" className="topbar__link" onClick={onExit}>{t(lang, 'duel.exit')}</button></div>
      <h1 className="headline du-lead">{t(lang, 'duel.review.title')}</h1>
      <p className="hint du-gap">{t(lang, 'duel.review.desc')}</p>
      <ol className="du-list">{mine.map((a, i) => (
        <li key={i}><button type="button" className="card" onClick={() => setSlot(i)}><b>{i + 1}</b><span>{describe(lang, a)}</span></button></li>
      ))}</ol>
      <div className="dock">
        {/* guardado no aparelho antes de sair: a rede pode falhar que nada se perde */}
        <button type="button" className="btn btn--primary" onClick={() => save({ prep: { ver: DUEL_VER, side: l.side, choices: l.run!.choices, summary: summarize(l.run!), attacks: mine } })}>{t(lang, 'duel.review.lock')}</button>
      </div>
    </div>
  )

  const others = mine.filter((_, i) => i !== slot)
  const blocked = others.length === POSSESSIONS - 1 && new Set(others.map(a => a.finish)).size === 1 ? others[0].finish : null
  return (
    <div className="game-decision mg-frame fence du">
      <div className="mg-card mg-board"><b>{t(lang, 'duel.you')}</b><span>{clock}</span><button type="button" className="mg-skip" onClick={onExit}>{t(lang, 'duel.exit')}</button></div>
      <Montar key={slot} n={slot} lang={lang} num={l.me.number} foe={foe} attrs={attrs} blocked={blocked} last={mine.length >= POSSESSIONS - 1}
        onDone={a => {
          const next = [...mine]
          next[slot] = a
          save({ attacks: next })
          setSlot(next.length < POSSESSIONS ? next.length : null)
        }} />
    </div>
  )
}

/** Montar jogando: cada toque é um movimento na quadra, na hora. */
function Montar({ n, lang, num, foe, attrs, blocked, last, onDone }: {
  n: number; lang: Lang; num: number; foe: string; attrs: Attrs; blocked: Finish | null; last: boolean; onDone(a: Attack): void
}) {
  const [you] = useState(() => sideOf(attrs))
  const [atk, setAtk] = useState<Attack>({ dribbles: [], finish: null })
  const [frames, setFrames] = useState<State[]>(() => [start()])
  const ref = useRef(atk), film = useRef<State[] | null>(null)
  ref.current = atk
  useEffect(() => {
    const rng = createRng(1)
    const id = setInterval(() => setFrames(fs => {
      if (film.current) return fs.length < film.current.length ? film.current.slice(0, fs.length + 1) : fs
      const next = step(fs.at(-1)!, ref.current, you, STILL, rng, 0)
      if (next === fs.at(-1)) return fs
      // parado batendo bola: não acumula rastro
      return next.move || next.end || fs.at(-1)!.move ? [...fs, next] : [...fs.slice(0, -1), next]
    }), TICK)
    return () => clearInterval(id)
  }, [you])
  const s = frames.at(-1)!, done = atk.finish !== null, d = atk.dribbles
  const reset = () => { film.current = null; setAtk({ dribbles: [], finish: null }); setFrames([start()]) }
  const again = () => { film.current = runPossession(atk, you, STILL, 1, idle).frames; setFrames([start()]) }
  return (
    <div className="mg">
      <div className="mg-head"><h2 className="mg-title">{t(lang, 'duel.title.attack', { n: n + 1 })}</h2>
        <p className="mg-head__hint">{t(lang, d.length === 0 ? 'duel.attack.start' : done ? 'duel.attack.done' : d.length >= MAX ? 'duel.attack.finish' : 'duel.attack.more', { foe })}</p></div>
      <Quadra lang={lang} s={s} mine num={num} rivalNum={0} trail={frames} faint />
      <ol className="du-seq">
        {Array.from({ length: MAX }, (_, i) => <li key={i} className={d[i] ? 'is-on' : ''}>{d[i] ? moveName(lang, d[i]) : done ? '' : '·'}</li>)}
        <li className={'du-seq__fin' + (done ? ' is-on' : '')}>{atk.finish ? moveName(lang, atk.finish) : t(lang, 'duel.attack.slot')}</li>
      </ol>
      {done ? (
        <div className="du-pad du-pad--done">
          <button type="button" className="mg-btn" onClick={reset}>{t(lang, 'duel.attack.redo')}</button>
          <button type="button" className="mg-btn" disabled={!s.end} onClick={again}>{t(lang, 'duel.attack.again')}</button>
          <button type="button" className="mg-btn mg-btn--red" onClick={() => onDone(atk)}>{t(lang, last ? 'duel.attack.review' : 'duel.attack.next')}</button>
        </div>
      ) : (<>
        <div className="du-pad">
          {DRIBBLES.map(k => <button key={k} type="button" className="mg-btn" disabled={d.length >= MAX || d.at(-1) === k} onClick={() => setAtk({ ...atk, dribbles: [...d, k] })}>{t(lang, 'duel.pad.' + k)}<small>{t(lang, `duel.pad.${k}.desc`)}</small></button>)}
          <button type="button" className="mg-btn du-undo" disabled={!d.length} onClick={reset}>{t(lang, 'duel.attack.reset')}</button>
        </div>
        <div className="du-pad du-pad--fin">
          {FINISHES.map(k => <button key={k} type="button" className="mg-btn" disabled={!d.length || blocked === k} onClick={() => setAtk({ ...atk, finish: k })}>{t(lang, 'duel.pad.' + k)}<small>{t(lang, 'duel.pad.worth', { n: PTS[k], attr: attrs[k === 'shoot' ? 'three' : k === 'pumpFake' ? 'clutch' : 'finishing'] })}</small></button>)}
        </div>
        {blocked && <p className="du-note">{t(lang, 'duel.attack.vary')}</p>}
      </>)}
    </div>
  )
}

export function Placar({ lang, us, them, foe, clock, children }: { lang: Lang; us: number; them: number; foe: string; clock: string; children: React.ReactNode }) {
  return <MinigameFrame kind="defense" className="du" board={{ us, them, ourId: t(lang, 'duel.you'), oppId: foe, clock }}>{children}</MinigameFrame>
}

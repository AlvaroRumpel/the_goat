import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { t, type Lang } from '../../i18n'
import { act, DT, LEAD, seedOf, sideOf, start, step, type Attack, type Cmd, type Do, type End, type Side, type State } from '../../engine/duelo/clash'
import { DUEL_VER, POSSESSIONS } from '../../engine/duelo/rules'
import { createRng } from '../../engine/rng'
import { duelApi } from '../../duelo/api'
import { boardOf, targetOf } from '../../duelo/step'
import type { DuelDefense, DuelError, DuelView } from '../../duelo/wire'
import { track } from '../analytics'
import { useSwipe, type Gesture } from '../minigames/useSwipe'
import { Placar } from './Ataques'
import { Options, plural, short, Trilha, type DuelScreen } from './parts'
import { Desfecho, Quadra } from './Quadra'

const GONE: DuelError[] = ['conflict', 'missing', 'expired', 'denied']     // o servidor sabe mais que a tela

/** Minhas cinco defesas: uma página de largada, depois posse a posse. Sair no meio e voltar retoma na seguinte. */
export function Defesa({ l, v, lang, save, apply, refresh, onExit }: DuelScreen & { onExit(): void }) {
  const n = v.me.defs.length, foe = short(v.foe!.name), last = n === POSSESSIONS - 1
  const [attack, setAttack] = useState<Attack | null>(null)
  const [sent, setSent] = useState<DuelView | null>(null)     // resposta já gravada; só vale no toque, com o desfecho na tela
  const [wait, setWait] = useState(false)                     // tocou em seguir antes de a resposta chegar
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<DuelError | null>(null)
  const [nonce] = useState(() => crypto.getRandomValues(new Uint32Array(2)).join('-'))
  const [me] = useState(() => sideOf(v.me.prep!.summary.attrs)), [him] = useState(() => sideOf(v.foe!.prep!.summary.attrs))
  const board = boardOf(v, l.watched), hint = need(lang, foe, targetOf(v), POSSESSIONS - n)

  const load = async (k: number) => {
    setBusy(true)
    setErr(null)
    const r = await duelApi.ask(l.code, l.key, k, nonce)
    setBusy(false)
    if (r.ok) setAttack(r.data.attack)
    else if (GONE.includes(r.error) || r.error === 'early') await refresh()      // outra aba já defendeu, ou o prazo acabou
    else setErr(r.error)
  }
  const deliver = async (d: DuelDefense) => {
    setErr(null)
    const r = await duelApi.defend(l.code, l.key, n, d)
    if (r.ok) { setSent(r.data); track('duel_defended', { n: n + 1 }) }
    else if (GONE.includes(r.error)) { setWait(false); setAttack(null); save({ pending: undefined }); await refresh() }
    else setErr(r.error)
  }
  // fechou a página entre o fim da posse e a resposta: manda o que ficou guardado
  const stuck = attack === null && l.pending?.n === n ? l.pending.defense : null
  useEffect(() => {
    if (stuck) { setWait(true); void deliver(stuck) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!wait || !sent) return
    const more = attack !== null && !last && !(sent.foe?.defs && l.watched < POSSESSIONS)
    setAttack(null)
    setSent(null)
    setWait(false)
    apply(sent)
    if (more) void load(n + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wait, sent])

  const clock = t(lang, 'duel.defend.clock', { n: Math.min(POSSESSIONS, n + 1) })
  // a posse jogada fica na tela até ser aceita: tentar de novo manda a mesma, nunca joga outra vez
  if (attack) return (
    <Placar lang={lang} us={board.us} them={board.them} foe={foe} clock={clock}>
      <Posse key={n} lang={lang} attack={attack} him={him} me={me} seed={seedOf(v.seed, v.foe!.side, n)} foe={foe} nums={[l.me.number, v.foe!.number]}
        hint={err ? t(lang, 'duel.error.unsent') : hint} next={t(lang, err ? 'duel.retry' : wait ? 'duel.sending' : last ? 'duel.defend.last' : 'duel.defend.next')} busy={wait && !err}
        onEnd={(cmds, end) => { const defense = { ver: DUEL_VER, cmds, end }; save({ pending: { n, defense } }); void deliver(defense) }}
        onNext={() => { setWait(true); if (err && l.pending) void deliver(l.pending.defense) }} />
    </Placar>
  )
  const again = () => (l.pending?.n === n ? (setWait(true), void deliver(l.pending.defense)) : void load(n))
  return (
    <Placar lang={lang} us={board.us} them={board.them} foe={foe} clock={clock}>
      <div className="mg du-page">
        <h2 className="mg-title">{t(lang, 'duel.title.defend')}</h2>
        {l.watched >= POSSESSIONS && v.foe!.defs && <Trilha label={t(lang, 'duel.trail.mine')} ends={v.foe!.defs.map(d => d.end)} />}
        <p className="du-big">{hint}</p>
        <Regras lang={lang} />
        <p className="du-note">{t(lang, 'duel.rules.once')}</p>
        {err && <p role="alert" className="evline">{t(lang, err === 'offline' ? 'duel.error.offline' : 'duel.error.busy')}</p>}
        <Options l={l} lang={lang} className="mg-skip" onExit={onExit} />
        <button type="button" className="mg-btn mg-btn--red mg-ready__go" disabled={busy || (wait && !err)} onClick={again}>
          {t(lang, busy || (wait && !err) ? 'duel.sending' : err ? 'duel.retry' : n ? 'duel.defend.resume' : 'duel.defend.go', { n: n + 1 })}
        </button>
      </div>
    </Placar>
  )
}

export function Regras({ lang }: { lang: Lang }) {
  return <>
    <h3>{t(lang, 'duel.rules.title')}</h3>
    <ul className="mg-ready__rules">{[1, 2, 3, 4].map(i => <li key={i}>{t(lang, 'duel.rules.' + i)}</li>)}</ul>
    <p className="du-note du-keys">{t(lang, 'duel.rules.keys')}</p>
  </>
}

function need(lang: Lang, foe: string, d: number | null, left: number): string {
  const poss = plural(lang, 'duel.poss', left)
  if (d === null) return t(lang, 'duel.need.open', { foe, poss })          // meus ataques ainda não foram defendidos: não há alvo
  return d === 0 ? t(lang, 'duel.need.behind', { foe, poss }) : t(lang, 'duel.need', { foe, poss, pts: plural(lang, 'duel.pts', d) })
}

const PAD: [Gesture, string, string][] = [['left', 'duel.key.left', '← A'], ['tap', 'duel.key.steal', '↓ S'], ['up', 'duel.key.contest', '↑ W'], ['right', 'duel.key.right', '→ D']]
const KEY: Record<string, Gesture> = { a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', w: 'up', arrowup: 'up', ' ': 'up', s: 'tap', arrowdown: 'tap' }
const COUNT = 3, BEAT = 600                                   // 3, 2, 1: dá tempo de sair do botão e pôr a mão nos controles
const touch = () => matchMedia('(pointer: coarse)').matches   // com mouse, clicar na quadra não pode virar bote

/** Uma posse jogada ao vivo. `foot` vai embaixo dos controles. */
export function Posse({ lang, attack, him, me, seed, foe, nums, hint, next, busy = false, foot, onEnd, onNext }: {
  lang: Lang; attack: Attack; him: Side; me: Side; seed: number; foe: string; nums: [number, number]; hint: string; next: string; busy?: boolean; foot?: ReactNode
  onEnd(cmds: Cmd[], end: End): void; onNext(): void
}) {
  const [s, setS] = useState(start)
  const [paused, setPaused] = useState(false)
  const [count, setCount] = useState(COUNT)
  const cur = useRef(s), rng = useRef(createRng(seed)), cmds = useRef<Cmd[]>([]), stage = useRef<HTMLDivElement>(null)
  const over = useRef(onEnd)
  over.current = onEnd
  const live = !s.end && !paused, counting = count > 0
  // a posse termina no passo do relógio ou no próprio comando (roubo): os dois passam por aqui
  const put = useCallback((n: State) => {
    if (cur.current.end) return
    cur.current = n
    setS(n)
    if (n.end) over.current(cmds.current, n.end)
  }, [])
  // comando e passo na mesma ordem do motor: é o que faz o replay bater no aparelho do outro
  const send = useCallback((d: Do) => {
    if (cur.current.end || cmds.current.length >= 400) return
    cmds.current.push({ at: cur.current.n, do: d })
    put(act(cur.current, d, him, me, rng.current))
  }, [him, me, put])
  useEffect(() => {
    if (paused || !counting) return
    const id = setInterval(() => setCount(c => c - 1), BEAT)
    return () => clearInterval(id)
  }, [paused, counting])
  useEffect(() => {
    if (paused || counting) return
    const id = setInterval(() => { if (!cur.current.end) put(step(cur.current, attack, him, me, rng.current)) }, DT * 1000)
    return () => clearInterval(id)
  }, [attack, him, me, paused, counting, put])

  const held = useRef<Set<Gesture>>(new Set()), burst = useRef(0)
  const walk = useCallback(() => { const h = held.current, a = h.has('left'), b = h.has('right'); send(a === b ? 'stop' : a ? 'left' : 'right') }, [send])
  const press = useCallback((g: Gesture) => { clearTimeout(burst.current); if (g === 'left' || g === 'right') { held.current.add(g); walk() } else if (!counting) send(g === 'up' ? 'contest' : 'steal') }, [send, walk, counting])
  const lift = useCallback((g: Gesture) => { if (held.current.delete(g)) walk() }, [walk])
  // deslizar o dedo no palco: passo curto, como na Muralha
  const swipe = useCallback((g: Gesture) => { press(g); if (g === 'left' || g === 'right') burst.current = window.setTimeout(() => lift(g), 300) }, [press, lift])
  useSwipe(stage, swipe, live && touch())
  useEffect(() => {
    if (!live) return
    const down = (e: KeyboardEvent) => { const g = KEY[e.key.toLowerCase()]; if (!g || (e.key === ' ' && e.target instanceof HTMLButtonElement)) return; e.preventDefault(); if (!e.repeat) press(g) }
    const up = (e: KeyboardEvent) => { const g = KEY[e.key.toLowerCase()]; if (g) lift(g) }
    const drop = () => { if (held.current.size) { held.current.clear(); walk() } }
    const hide = () => { if (document.hidden) { drop(); setPaused(true); setCount(COUNT) } }       // página escondida: a posse espera
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', drop); document.addEventListener('visibilitychange', hide)
    return () => { clearTimeout(burst.current); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop); document.removeEventListener('visibilitychange', hide) }
  }, [live, press, lift, walk])

  return (
    <div className="mg">
      <div className="mg-head"><h2 className="mg-title">{t(lang, 'duel.title.youDefend')}</h2><p className="mg-head__hint">{hint}</p></div>
      <Quadra lang={lang} s={s} mine={false} num={nums[0]} rivalNum={nums[1]} stageRef={stage}>
        {!paused && (counting ? <div className="mg-shout mg-shout--over mg-shout--calm du-count"><b>{count}</b>{t(lang, 'duel.defend.here', { foe })}</div>
          : s.n * DT < LEAD && <div className="mg-shout mg-shout--over mg-shout--calm">{t(lang, 'duel.defend.start')}</div>)}
        {paused && <div className="du-end du-paused"><button type="button" autoFocus className="mg-btn mg-btn--red du-next" onClick={() => setPaused(false)}>{t(lang, 'duel.defend.unpause')}</button></div>}
        {s.end && <Desfecho lang={lang} end={s.end} three={attack.finish === 'shoot'} mine={false} foe={foe} next={next} busy={busy} onNext={onNext} />}
      </Quadra>
      <div className="mg-df-pad">
        {PAD.map(([g, label, k]) => (
          <button key={g} type="button" disabled={!live} className={'mg-btn mg-df-padbtn' + (g === 'up' && s.armed > 0 ? ' mg-btn--on' : '')}
            onMouseDown={e => e.preventDefault() /* sem foco: o espaço continua sendo do jogo */}
            onPointerDown={() => press(g)} onPointerUp={() => lift(g)} onPointerLeave={() => lift(g)} onPointerCancel={() => lift(g)}
            onClick={e => { if (e.detail === 0) swipe(g) }}>
            <kbd className="mg-df-padbtn__key">{k}</kbd><span>{t(lang, label)}</span>
          </button>
        ))}
      </div>
      {foot}
    </div>
  )
}

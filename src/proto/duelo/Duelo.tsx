import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react'
import { MinigameFrame } from '../../ui/minigames/Minigame'
import { useSwipe, type Gesture } from '../../ui/minigames/useSwipe'
import { Figure } from '../../ui/figure/Figure'
import { createRng } from '../../engine/rng'
import {
  act, botAttacks, botDefense, DT, idle, PTS, runPossession, seedOf, sideOf, start, step,
  type Attack, type Attrs, type Do, type Dribble, type End, type Finish, type Play, type State,
} from '../../engine/duelo/clash'
import { Aro, Cena, moveName } from './Cena'

// PROTÓTIPO DESCARTÁVEL do embate (design do duelo, etapa 0): /lab.html?duelo.
// Sem servidor, sem temporadas, sem save. Textos direto em português, como o resto do laboratório;
// a versão de verdade passa por pt.json/en.json.

const TICK = 50, N = 5
const DRIBBLES: [Dribble, string, string][] = [
  ['crossL', '◀ Cruza', 'rápido'], ['crossR', 'Cruza ▶', 'rápido'], ['spin', 'Giro', 'o mais longo'],
  ['hesi', 'Hesitação', 'trava quem corre'], ['legs', 'Entre as pernas', 'embala o próximo'],
]
const FINISHES: [Finish, string][] = [['driveL', '◀ Infiltra'], ['driveR', 'Infiltra ▶'], ['pumpFake', 'Finta'], ['shoot', 'De três']]
const base = (v: number, o: Partial<Attrs> = {}): Attrs => ({ three: v, finishing: v, handles: v, passing: v, defense: v, rebounding: v, physical: v, clutch: v, ...o })
const WHO: { name: string; attrs: Attrs }[] = [
  { name: 'Completo', attrs: base(84) },
  { name: 'Arremessador', attrs: base(80, { three: 96, clutch: 91, handles: 85, finishing: 74, physical: 78, defense: 80 }) },
  { name: 'Infiltrador', attrs: base(80, { finishing: 96, handles: 92, physical: 86, three: 73, clutch: 77, defense: 80 }) },
  { name: 'Defensor', attrs: base(80, { defense: 96, physical: 94, finishing: 82, three: 77, clutch: 77, handles: 78 }) },
]
const SHOW: [keyof Attrs, string][] = [['three', '3 pontos'], ['finishing', 'Finalização'], ['clutch', 'Decisão'], ['handles', 'Drible'], ['defense', 'Defesa'], ['physical', 'Físico']]
const NUM = 23, RNUM = 8
const STILL = sideOf(base(80))

type Step = 'intro' | 'build' | 'review' | 'watch' | 'target' | 'defend' | 'final'
const sum = (es: End[]) => es.reduce((n, e) => n + e.pts, 0)
const points = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`

export function Duelo(): JSX.Element {
  const [at, setAt] = useState<Step>('intro')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [who, setWho] = useState(0)
  const [max, setMax] = useState(3)
  const [mine, setMine] = useState<Attack[]>([])
  const [slot, setSlot] = useState(0)
  const [seen, setSeen] = useState<End[]>([])              // meus ataques já revelados
  const [his, setHis] = useState<End[]>([])                // ataques dele já defendidos

  const you = useMemo(() => sideOf(WHO[who].attrs), [who])
  const rafa = useMemo(() => sideOf(WHO[seed % WHO.length].attrs), [seed])
  const lead = seed % 2 ? [2, 1] : [1, 2]
  const plays = useMemo<Play[]>(() => at === 'intro' || at === 'build' || at === 'review' ? [] : mine.map((a, i) => { const sd = seedOf(seed, 0, i); return runPossession(a, you, rafa, sd, botDefense(sd)) }), [at, mine, seed, you, rafa])
  const theirs = useMemo(() => botAttacks(seedOf(seed, 1, 99)), [seed])

  const us = lead[0] + sum(seen), them = lead[1] + sum(his)
  const clock = at === 'watch' ? `Ataque ${Math.min(N, seen.length + 1)} de ${N}` : at === 'defend' ? `Defesa ${Math.min(N, his.length + 1)} de ${N}` : 'Placar'
  const restart = () => { setSeed(Math.floor(Math.random() * 1e9)); setMine([]); setSlot(0); setSeen([]); setHis([]); setAt('intro') }
  const frame = (body: ReactNode) => <MinigameFrame kind="defense" className="pd" board={{ us, them, ourId: 'Você', oppId: 'Rafa', clock }}>{body}</MinigameFrame>

  if (at === 'intro') return frame(
    <div className="mg pd-page">
      <h2 className="mg-title">O embate</h2>
      <div className="pd-face">
        <Figure spec={{ pose: 'stand', era: '2020s', side: 'you', num: NUM, ball: true, sleeve: true, wrist: true }} draw />
        <div><b>{lead[0]} x {lead[1]}</b><span>As temporadas valem isso no placar</span></div>
        <Figure spec={{ pose: 'stand', era: '2010s', side: 'rival', num: RNUM, hair: 2, flip: true }} draw />
      </div>
      <p>Cada um ataca 5 vezes. Você monta seus ataques, Rafa tenta parar. Depois ele ataca e você defende com as próprias mãos.</p>
      <h3>Quem é você</h3>
      <div className="pd-chips">{WHO.map((w, i) => <button key={w.name} type="button" aria-pressed={who === i} className={'mg-btn' + (who === i ? ' mg-btn--on' : '')} onClick={() => setWho(i)}>{w.name}</button>)}</div>
      <dl className="pd-attrs">{SHOW.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{WHO[who].attrs[k]}</dd></div>)}</dl>
      <div className="pd-max"><span>Dribles por ataque, no máximo</span>{[3, 4, 5].map(n => <button key={n} type="button" aria-pressed={max === n} className={'mg-btn' + (max === n ? ' mg-btn--on' : '')} onClick={() => setMax(n)}>{n}</button>)}</div>
      <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={() => setAt('build')}>Montar meus ataques</button>
    </div>)

  if (at === 'build') {
    const others = mine.filter((_, i) => i !== slot)
    const only = others.length === N - 1 && new Set(others.map(a => a.finish)).size === 1 ? others[0].finish : null
    return frame(<Montar key={slot} n={slot} max={max} you={you} attrs={WHO[who].attrs} blocked={only} last={mine.length >= N - 1}
      onDone={a => { const next = [...mine]; next[slot] = a; setMine(next); if (next.length === N) setAt('review'); else setSlot(next.length) }} />)
  }

  if (at === 'review') return frame(
    <div className="mg pd-page">
      <h2 className="mg-title">Seus cinco</h2>
      <p>Toque em um para refazer. Depois de travar, não muda mais.</p>
      <ol className="pd-list">{mine.map((a, i) => (
        <li key={i}><button type="button" className="mg-btn" onClick={() => { setSlot(i); setAt('build') }}><b>{i + 1}</b><span>{describe(a)}</span></button></li>
      ))}</ol>
      <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={() => setAt('watch')}>Travar os ataques</button>
    </div>)

  if (at === 'watch') return frame(<Assistir key={seen.length} play={plays[Math.min(seen.length, N - 1)]} last={seen.length === N - 1}
    onNext={() => { const s = [...seen, plays[seen.length].end]; setSeen(s); if (s.length === N) setAt('target') }}
    onSkip={() => { setSeen(plays.map(p => p.end)); setAt('target') }} />)

  if (at === 'target') {
    const stops = seen.filter(e => e.pts === 0).length
    return frame(
      <div className="mg pd-page">
        <h2 className="mg-title">Sua defesa</h2>
        <Trilha label="Seus ataques" ends={seen} />
        <p className="pd-big">{stops === 0 ? 'Rafa não parou nenhum dos seus cinco.' : `Rafa parou ${stops} dos seus cinco.`} {need(us, them, N, lead)}</p>
        <h3>Como defender</h3>
        <ul className="mg-ready__rules">
          <li>Fique na frente dele. A faixa no chão acende quando você está.</li>
          <li>Bola acesa: dá para roubar. Errou o bote, você para por um instante. No segundo erro é falta.</li>
          <li>Ele hesitou? Pare de correr, senão você trava.</li>
          <li>Finta e arremesso começam iguais. Conteste quando os pés dele saírem do chão.</li>
        </ul>
        <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={() => setAt('defend')}>Defender</button>
      </div>)
  }

  if (at === 'defend') return frame(<Defender key={his.length} attack={theirs[Math.min(his.length, N - 1)]} rafa={rafa} you={you} seed={seedOf(seed, 1, his.length)} last={his.length === N - 1}
    hint={need(us, them, N - his.length, lead)}
    onNext={e => { const h = [...his, e]; setHis(h); if (h.length === N) setAt('final') }} />)

  const won = us > them || (us === them && lead[0] > lead[1])
  const best = [...plays.map((p, i) => ({ e: p.end, a: p.attack, mine: true, i })), ...his.map((e, i) => ({ e, a: theirs[i], mine: false, i }))]
    .filter(x => (x.mine ? x.e.pts > 0 : x.e.pts === 0)).sort((x, y) => worth(y.e, y.mine) - worth(x.e, x.mine))[0]
  return frame(
    <div className="mg pd-page">
      <h2 className={'mg-title pd-final' + (won ? '' : ' pd-final--loss')}>{won ? 'Vitória' : 'Derrota'}</h2>
      <div className="pd-face">
        <Figure spec={{ pose: won ? 'cheer' : 'low', era: '2020s', side: 'you', num: NUM, sleeve: true, wrist: true }} draw />
        <div><b>{us} x {them}</b><span>{us === them ? 'Empate: leva quem venceu mais temporadas' : `${lead[0]} x ${lead[1]} das temporadas, ${sum(seen)} x ${sum(his)} no embate`}</span></div>
        <Figure spec={{ pose: won ? 'low' : 'cheer', era: '2010s', side: 'rival', num: RNUM, hair: 2, flip: true }} draw />
      </div>
      <Trilha label="Seus ataques" ends={seen} /><Trilha label="Ataques de Rafa" ends={his} rival />
      {best && <p><b>Seu melhor lance:</b> {best.mine ? `${describe(best.a)}, ${points(best.e.pts)}.` : best.e.kind === 'steal' ? `roubo na posse ${best.i + 1}.` : best.e.kind === 'block' ? `toco na posse ${best.i + 1}.` : `segurou a posse ${best.i + 1}.`}</p>}
      <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={restart}>Jogar outra vez</button>
    </div>)
}

const worth = (e: End, mine: boolean) => (mine ? e.pts : e.kind === 'steal' || e.kind === 'block' ? 4 : 1)
const describe = (a: Attack) => { const x = [...a.dribbles, a.finish!].map(k => moveName(k, false).toLowerCase()).join(', '); return x[0].toUpperCase() + x.slice(1) }
function need(us: number, them: number, left: number, lead: number[]): string {
  const d = us - them + (lead[0] > lead[1] ? 1 : 0)          // empate é de quem venceu mais temporadas
  const pos = left === 1 ? '1 posse' : `${left} posses`
  return d <= 0 ? `Rafa já está na frente. Segure ele por ${pos}.` : `Rafa precisa de ${points(d)} em ${pos}.`
}

function Trilha({ label, ends, rival = false }: { label: string; ends: End[]; rival?: boolean }) {
  return (
    <div className={'pd-pips' + (rival ? ' pd-pips--rival' : '')}><span>{label}</span>
      {ends.map((e, i) => <i key={i} className={e.pts ? 'is-in' : ''}><b>{e.pts || '✕'}</b></i>)}
    </div>
  )
}

const SHOUT = (e: End, mine: boolean): string => e.kind === 'steal' ? (mine ? 'Rafa roubou' : 'Roubou!') : e.kind === 'block' ? (mine ? 'Rafa deu toco' : 'Toco!')
  : e.kind === 'foul' ? (mine ? 'Falta de Rafa' : 'Falta sua') : e.kind === 'made' ? (e.pts === 3 ? 'De três!' : 'Caiu!') : 'Errou'
const WHYEND = (e: End, mine: boolean): string => e.ft ? `Lances livres: ${e.pts} de 2` : e.kind === 'steal' || e.kind === 'block' ? 'Nenhum ponto'
  : e.bit ? (mine ? 'Rafa caiu na finta' : 'Você caiu na finta') : e.open ? (mine ? 'Você estava livre' : 'Ele estava livre') : 'Lance marcado'

/** Desfecho da posse: a bola viaja até o aro e só então o placar conta. */
function Desfecho({ end, three, mine, next, onNext }: { end: End; three: boolean; mine: boolean; next: string; onNext(): void }) {
  const flies = end.kind === 'made' || end.kind === 'miss'
  const [stage, setStage] = useState<'cena' | 'aro' | 'fim'>('cena')
  useEffect(() => {
    const a = setTimeout(() => setStage(flies ? 'aro' : 'fim'), flies ? 420 : 650)
    const b = flies ? setTimeout(() => setStage('fim'), 420 + 1350) : undefined
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [flies])
  const good = mine ? end.pts > 0 : end.pts === 0
  if (stage === 'cena') return null
  return (
    <div className="pd-end">
      {flies && <Aro end={end} three={three} />}
      {stage === 'fim' && <>
        <div role="status" className={'mg-shout' + (good ? '' : ' mg-shout--bad')}>{SHOUT(end, mine)}<small>{WHYEND(end, mine)}</small></div>
        <button type="button" autoFocus className="mg-btn mg-btn--red pd-next" onClick={onNext}>{next}</button>
      </>}
    </div>
  )
}

/** Montar jogando: cada toque é um movimento na quadra, na hora. */
function Montar({ n, max, you, attrs, blocked, last, onDone }: { n: number; max: number; you: ReturnType<typeof sideOf>; attrs: Attrs; blocked: Finish | null; last: boolean; onDone(a: Attack): void }) {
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
      <div className="mg-head"><h2 className="mg-title">Ataque {n + 1}</h2><span className="pd-count">{n + 1} de {N}</span>
        <p className="mg-head__hint">{d.length === 0 ? 'Toque nos dribles: você faz na hora. Rafa vai ver isto, deste ângulo.' : done ? 'É isso que Rafa vai ter de parar.' : d.length >= max ? 'Agora finalize.' : 'Mais um drible, ou finalize.'}</p></div>
      <Cena s={s} mine num={NUM} rivalNum={RNUM} trail={frames} faint />
      <ol className="pd-seq">
        {Array.from({ length: max }, (_, i) => <li key={i} className={d[i] ? 'is-on' : ''}>{d[i] ? moveName(d[i], false) : done ? '' : '·'}</li>)}
        <li className={'pd-seq__fin' + (done ? ' is-on' : '')}>{atk.finish ? moveName(atk.finish, false) : 'Finaliza'}</li>
      </ol>
      {done ? (
        <div className="pd-pad pd-pad--done">
          <button type="button" className="mg-btn" onClick={reset}>Refazer</button>
          <button type="button" className="mg-btn" disabled={!s.end} onClick={again}>Ver de novo</button>
          <button type="button" className="mg-btn mg-btn--red" onClick={() => onDone(atk)}>{last ? 'Revisar os cinco' : 'Próximo ataque'}</button>
        </div>
      ) : (<>
        <div className="pd-pad">
          {DRIBBLES.map(([k, l, sub]) => <button key={k} type="button" className="mg-btn" disabled={d.length >= max || d.at(-1) === k} onClick={() => setAtk({ ...atk, dribbles: [...d, k] })}>{l}<small>{sub}</small></button>)}
          <button type="button" className="mg-btn pd-undo" disabled={!d.length} onClick={reset}>Recomeçar</button>
        </div>
        <div className="pd-pad pd-pad--fin">
          {FINISHES.map(([k, l]) => <button key={k} type="button" className="mg-btn" disabled={!d.length || blocked === k} onClick={() => setAtk({ ...atk, finish: k })}>{l}<small>vale {PTS[k]} · {attrs[k === 'shoot' ? 'three' : k === 'pumpFake' ? 'clutch' : 'finishing']}</small></button>)}
        </div>
        {blocked && <p className="pd-note">Varie: os cinco ataques não podem terminar todos do mesmo jeito.</p>}
      </>)}
    </div>
  )
}

function Assistir({ play, last, onNext, onSkip }: { play: Play; last: boolean; onNext(): void; onSkip(): void }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI(x => Math.min(x + 1, play.frames.length - 1)), TICK)
    return () => clearInterval(id)
  }, [play])
  const s = play.frames[i]
  return (
    <div className="mg">
      <div className="mg-head"><h2 className="mg-title">Rafa defende</h2><p className="mg-head__hint">{describe(play.attack)}</p></div>
      <Cena s={s} mine num={NUM} rivalNum={RNUM}>
        {s.end && <Desfecho end={s.end} three={play.attack.finish === 'shoot'} mine next={last ? 'Minha vez de defender' : 'Próximo ataque'} onNext={onNext} />}
      </Cena>
      <button type="button" className="mg-skip" onClick={onSkip}>Pular para o resultado</button>
    </div>
  )
}

const PAD: [Gesture, string, string][] = [['left', 'Esquerda', '◀'], ['tap', 'Roubar', '▼'], ['up', 'Contestar', '▲'], ['right', 'Direita', '▶']]
const KEY: Record<string, Gesture> = { a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', w: 'up', arrowup: 'up', s: 'tap', arrowdown: 'tap', ' ': 'tap' }

function Defender({ attack, rafa, you, seed, last, hint, onNext }: { attack: Attack; rafa: ReturnType<typeof sideOf>; you: ReturnType<typeof sideOf>; seed: number; last: boolean; hint: string; onNext(e: End): void }) {
  const [s, setS] = useState(start)
  const cur = useRef(s), rng = useRef(createRng(seed)), stage = useRef<HTMLDivElement>(null)
  const put = useCallback((n: State) => { cur.current = n; setS(n) }, [])
  const send = useCallback((d: Do) => put(act(cur.current, d, rafa, you, rng.current)), [put, rafa, you])
  useEffect(() => {
    const id = setInterval(() => { if (!cur.current.end) put(step(cur.current, attack, rafa, you, rng.current)) }, TICK)
    return () => clearInterval(id)
  }, [attack, rafa, you, put])
  const live = !s.end
  const held = useRef<Set<Gesture>>(new Set()), burst = useRef(0)
  const walk = useCallback(() => { const h = held.current, l = h.has('left'), r = h.has('right'); send(l === r ? 'stop' : l ? 'left' : 'right') }, [send])
  const press = useCallback((g: Gesture) => { clearTimeout(burst.current); if (g === 'left' || g === 'right') { held.current.add(g); walk() } else send(g === 'up' ? 'contest' : 'steal') }, [send, walk])
  const lift = useCallback((g: Gesture) => { if (held.current.delete(g)) walk() }, [walk])
  // deslizar o dedo no palco: passo curto, como na Muralha
  const swipe = useCallback((g: Gesture) => { press(g); if (g === 'left' || g === 'right') burst.current = window.setTimeout(() => lift(g), 300) }, [press, lift])
  useSwipe(stage, swipe, live)
  useEffect(() => {
    if (!live) return
    const down = (e: KeyboardEvent) => { const g = KEY[e.key.toLowerCase()]; if (!g || (e.key === ' ' && e.target instanceof HTMLButtonElement)) return; e.preventDefault(); if (!e.repeat) press(g) }
    const up = (e: KeyboardEvent) => { const g = KEY[e.key.toLowerCase()]; if (g) lift(g) }
    const drop = () => { held.current.clear(); walk() }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', drop)
    return () => { clearTimeout(burst.current); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop) }
  }, [live, press, lift, walk])
  return (
    <div className="mg">
      <div className="mg-head"><h2 className="mg-title">Você defende</h2><p className="mg-head__hint">{hint}</p></div>
      <Cena s={s} mine={false} num={NUM} rivalNum={RNUM} stageRef={stage}>
        {s.n * DT < 0.7 && <div className="mg-shout mg-shout--over mg-shout--calm">Lá vem Rafa</div>}
        {s.end && <Desfecho end={s.end} three={attack.finish === 'shoot'} mine={false} next={last ? 'Ver o resultado' : 'Próxima posse'} onNext={() => onNext(s.end!)} />}
      </Cena>
      <div className="mg-df-pad">
        {PAD.map(([g, l, k]) => (
          <button key={g} type="button" disabled={!live} className={'mg-btn mg-df-padbtn' + (g === 'up' && s.armed > 0 ? ' mg-btn--on' : '')}
            onPointerDown={() => press(g)} onPointerUp={() => lift(g)} onPointerLeave={() => lift(g)} onPointerCancel={() => lift(g)}
            onClick={e => { if (e.detail === 0) { swipe(g) } }}>
            <kbd className="mg-df-padbtn__key">{k}</kbd><span>{l}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

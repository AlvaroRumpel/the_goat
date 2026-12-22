import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import type { MinigameProps } from './types'
import type { Rng } from '../../engine/types'
import { createRng } from '../../engine/rng'
import { t } from '../../i18n'
import { attrMods, difficulty, opponentFive, reboundChance, teammates } from '../../engine/minigames/common'
import { skillOf } from '../../engine/minigames/shot'
import {
  applyTemplate, callScreen, createPlaybook, feint, isSettled, moveTo, openness, pass, planPass, pumpFake,
  SCHEME_SIGNAL, setRoute, shoot, shotOptionFor, startRun, step, toggleScreen,
  type PassWhen, type PlaybookInput, type PlaybookState, type Pos, type Template,
} from '../../engine/minigames/playbook'
import { ageMultiplier } from '../../engine/season'
import { FreeThrows } from './FreeThrows'
import { Dust, type DustHandle } from '../components/Dust'
import { ballSvg } from '../figure/rig'
import { BASKET, COURT_LAYERS, D, S, W } from './Court'
import { Head } from './Head'
import { fracIn } from './shotScene'
import { fmt1, surname } from './fmt'

// JOGADA (prancheta) — meia-quadra vista de cima em SVG, cesta no topo: vocês são círculos
// laranja numerados, eles são X azul-claro, rotas a giz. O engine (playbook.ts) é a verdade: aqui só
// entram desenho de rotas, ações ao vivo, o laço de 20Hz e o desfecho, que OBEDECE `outcome`.
// Fases: read (2s) → draw (sem relógio) → run (12s, pausa é fase de desenho: só RODAR retoma) →
// shooting/turnover/done. Rebote ofensivo é resolvido na hora dentro de shoot, sem barra.
// Falta puxada na finta de arremesso vem com `quality: -1` (sentinela): montamos FreeThrows e
// só então despachamos — o reducer NUNCA recebe -1.

const DT = 0.05                                // 20 Hz
const SAMPLE = 0.6                             // metros entre pontos amostrados do arrasto
const TAP = 0.3                                // metros: abaixo disso é toque, não arrasto
const MAX_PTS = 6                              // o engine corta em 6 (setRoute)
const HEAD_MS = 800                            // manchete
const SHOT_MS = 500                            // bola até o aro
const OVERLAY_MS = 800                         // desfecho por cima
const R_US = 70, X_THEM = 42, R_HIT = 90, BALL_OFF = 52
const BALL = { __html: ballSvg(32) }
const BOUNCE_MS = 300                          // rebote: do aro até quem pegou
const PASS_WHENS: PassWhen[] = ['early', 'mid', 'late']

const TEMPLATE_IDS: Template[] = ['pnr', 'horns', 'doubleScreen', 'iso', 'fiveOut', 'transition']
const TURN_HEAD: Record<NonNullable<PlaybookState['turnover']>, string> = {
  intercept: 'mg.pb.head.intercept', strip: 'mg.pb.head.steal',
  charge: 'mg.pb.head.charge', clock: 'mg.pb.turnover.clock',
}
const SHOT_HEAD: Record<string, string> = {
  mgLayup: 'mg.type.layup', mgDunk: 'mg.type.dunk', mgMid: 'mg.type.mid',
  mgThree: 'mg.type.three', mgAssist: 'mg.type.assist',
}

// perdeu a bola = contorno e ✕; anúncio do arremesso = neutro (ainda não se sabe); o resto é a favor
const headTone = (key: string) => Object.values(TURN_HEAD).includes(key) ? ' mg-shout--bad' : key.startsWith('mg.pb.head.') ? '' : ' mg-shout--calm'

function ballPos(s: PlaybookState): Pos {
  const f = s.ball.flying
  if (!f) return s.attackers[s.ball.holder]
  const a = s.attackers[f.from], b = s.attackers[f.to]
  return { x: a.x + (b.x - a.x) * f.progress, y: a.y + (b.y - a.y) * f.progress }
}
const pathOf = (pts: Pos[]) => pts.map((p, i) => `${i ? 'L' : 'M'} ${(p.x * S).toFixed(1)} ${(p.y * S).toFixed(1)}`).join(' ')
// marca de bloqueio: traço de 80 unidades perpendicular ao fim da rota
function screenMark(pts: Pos[]) {
  const a = pts[pts.length - 2], b = pts[pts.length - 1]
  const dx = b.x - a.x, dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const px = -dy / len * 0.4, py = dx / len * 0.4
  return { x1: (b.x + px) * S, y1: (b.y + py) * S, x2: (b.x - px) * S, y2: (b.y - py) * S }
}

export function PlaybookGame({ seed, context, build, age, quarter, league, teamId, number, lang, onResolve, outcome }: MinigameProps) {
  const five = useMemo(() => opponentFive(league, context.opponentTeamId), [league, context.opponentTeamId])
  const mates = useMemo(() => teammates(league, teamId, number), [league, teamId, number])
  const input = useMemo<PlaybookInput>(() => {
    const mods = attrMods(build, age, quarter)
    const sk = (tp: 'layup' | 'mid' | 'three' | 'dunk') => skillOf(build, age, tp, mods.fatigue)
    return {
      kind: context.kind, five, mods, difficulty: difficulty(context.kind, five[0].ovr),
      skill: { layup: sk('layup'), mid: sk('mid'), three: sk('three'), dunk: sk('dunk') }, reboundChance: reboundChance(mods, five),
      mates,
    }
  }, [context.kind, five, mates, build, age, quarter])

  // seed local criado UMA vez (createPlaybook consome 1 call: o sorteio do esquema)
  const boot = useRef<{ rng: Rng; s0: PlaybookState } | null>(null)
  if (!boot.current) { const rng = createRng(seed); boot.current = { rng, s0: createPlaybook(rng, input) } }
  const rng = boot.current.rng

  const [st, setSt] = useState(boot.current.s0)
  const ref = useRef(st)
  const undoRef = useRef<PlaybookState[]>([])
  const svgRef = useRef<SVGSVGElement>(null)
  const stageRef = useRef<HTMLDivElement>(null), dust = useRef<DustHandle>(null)
  const resolved = useRef(false)
  const [heads, setHeads] = useState<string[]>([])
  const [draft, setDraft] = useState<{ idx: number; pts: Pos[]; cur: Pos } | null>(null)
  const [risky, setRisky] = useState(false)
  const [landed, setLanded] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const [ftDone, setFtDone] = useState(false)
  const [ftReady, setFtReady] = useState(false)
  // PASSAR: 'pick' = esperando o toque no companheiro; número = alvo escolhido, esperando CEDO/NORMAL/TARDE
  const [passPick, setPassPick] = useState<'pick' | number | null>(null)
  // rebote: bola vai ao aro (SHOT_MS) e quica até quem pegou (BOUNCE_MS)
  const [rb, setRb] = useState<'rim' | 'bounce' | null>(null)
  // true = a jogada corre; RODAR liga, o tick desliga sozinho quando isSettled (spec §D: pausa é fase de desenho)
  const [go, setGo] = useState(false)
  const goRef = useRef(go)
  goRef.current = go
  // onResolve muda de identidade a cada render do pai; fora das deps dos efeitos
  const onResolveRef = useRef(onResolve)
  onResolveRef.current = onResolve

  // ---------- avanço de estado (porta única: enfileira as manchetes) ----------
  const commit = (next: PlaybookState) => {
    const prev = ref.current
    if (next === prev) return
    ref.current = next
    setSt(next)
    const push = (k: string) => setHeads(h => [...h, k])
    if (next.lastScreenAt !== prev.lastScreenAt) push('mg.pb.head.screen')
    if (next.turnover && !prev.turnover) push(TURN_HEAD[next.turnover])
    if (next.rebounds !== prev.rebounds) { push('mg.pb.head.rebound'); undoRef.current = []; setRb('rim') } // 2ª posse: nada de DESFAZER pra antes dela
    if (next.phase === 'shooting' && prev.phase !== 'shooting') push(SHOT_HEAD[next.result!.optionId] ?? 'mg.shoot')
    if (next.phase === 'done' && prev.phase !== 'done') push('mg.pb.head.foul')
  }
  const act = (fn: (s: PlaybookState) => PlaybookState) => commit(fn(ref.current))
  const snapshot = () => { undoRef.current = [...undoRef.current.slice(-19), ref.current] }

  // ---------- laço de 20Hz (read conta os 2s; run roda a posse enquanto `go`) ----------
  // jogada parada (isSettled) = go desliga: relógio, defesa e pressão congelam até RODAR de novo
  useEffect(() => {
    if (st.phase !== 'read' && !(st.phase === 'run' && go)) return
    const id = setInterval(() => {
      const next = step(ref.current, DT, rng, input)
      commit(next)
      if (next.phase === 'run' && isSettled(next)) setGo(false)
    }, DT * 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.phase, go, rng, input])

  // ---------- rebote: aro → quem pegou ----------
  useEffect(() => {
    if (!rb) return
    const id = setTimeout(() => setRb(rb === 'rim' ? 'bounce' : null), rb === 'rim' ? SHOT_MS : BOUNCE_MS)
    return () => clearTimeout(id)
  }, [rb])

  // cesta: poeira no aro
  const scored = landed && !!outcome?.success
  useEffect(() => { if (scored) dust.current?.burst(...fracIn(svgRef.current, stageRef.current, BASKET.x, BASKET.y), 50) }, [scored])

  // ---------- manchete: fila de 0.8s ----------
  useEffect(() => {
    if (heads.length === 0) return
    const id = setTimeout(() => setHeads(h => h.slice(1)), HEAD_MS)
    return () => clearTimeout(id)
  }, [heads])

  // ---------- despacho (uma vez só; a falta espera os lances livres) ----------
  const foulPending = st.result?.optionId === 'mgFreeThrow' && st.result.quality < 0
  useEffect(() => {
    if (resolved.current || !st.result || foulPending) return
    resolved.current = true
    onResolveRef.current(st.result)
    const a = setTimeout(() => setLanded(true), SHOT_MS)
    const b = setTimeout(() => setShowResult(true), OVERLAY_MS)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [st.result, foulPending])

  // falta puxada: a manchete "FALTA!" fica na tela HEAD_MS antes dos lances livres entrarem
  useEffect(() => {
    if (!foulPending) return
    const id = setTimeout(() => setFtReady(true), HEAD_MS)
    return () => clearTimeout(id)
  }, [foulPending])

  // ---------- entrada ----------
  // via CTM: no palco flexível (tela cheia) o SVG fica letterboxado — o bounding box não é o viewBox
  const toCourt = (e: RPointerEvent): Pos | null => {
    const m = svgRef.current?.getScreenCTM()
    if (!m) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: p.x / S, y: p.y / S }
  }

  // ímã (draw E run): começa um rascunho de rota; o pointerup decide toque × arrasto
  const onMagnet = (i: number) => (e: RPointerEvent<SVGGElement>) => {
    e.stopPropagation()
    const s = ref.current
    if (s.phase !== 'draw' && s.phase !== 'run') return
    const p = toCourt(e)
    if (!p) return
    svgRef.current?.setPointerCapture(e.pointerId)
    setDraft({ idx: i, pts: [{ ...s.attackers[i] }], cur: p })
  }

  // quadra na fase run (ao vivo): rascunho com idx -1 — toque vira moveTo, arrasto é ignorado
  const onBoardDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (ref.current.phase !== 'run' || !goRef.current) return
    const p = toCourt(e)
    if (!p) return
    svgRef.current?.setPointerCapture(e.pointerId)
    setDraft({ idx: -1, pts: [p], cur: p })
  }

  const onBoardMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (!draft) return
    const p = toCourt(e)
    if (!p) return
    const last = draft.pts[draft.pts.length - 1]
    const grow = draft.idx >= 0 && draft.pts.length < MAX_PTS && Math.hypot(p.x - last.x, p.y - last.y) >= SAMPLE
    setDraft(d => d && { idx: d.idx, pts: grow ? [...d.pts, p] : d.pts, cur: p })
  }

  // cancelamento (toque perdido, alt-tab): rascunho meio-desenhado vai fora
  const onBoardCancel = (e: RPointerEvent<SVGSVGElement>) => {
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId)
    setDraft(null)
  }

  const onBoardUp = (e: RPointerEvent<SVGSVGElement>) => {
    if (!draft) return
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId)
    const { idx, pts, cur } = draft
    setDraft(null)
    const s = ref.current
    const dragged = pts.length >= 2 || Math.hypot(cur.x - pts[0].x, cur.y - pts[0].y) > TAP
    const route = pts.length >= 2 ? pts : [pts[0], cur]
    // PASSAR: toque num companheiro (qualquer ímã, inclusive você quando outro tem a bola) escolhe o alvo (draw e pausa)
    if (passPick === 'pick' && idx >= 0 && idx !== s.ball.holder && !dragged && (s.phase === 'draw' || (s.phase === 'run' && !goRef.current))) { setPassPick(idx); return }
    if (s.phase === 'run' && !goRef.current) {              // pausado: só desenho (spec D)
      if (idx < 0) return
      if (dragged) { snapshot(); return void act(x => setRoute(x, idx, route)) }
      if (s.routes[idx].points.length >= 2) { snapshot(); act(x => toggleScreen(x, idx)) }
      return
    }
    if (idx < 0) {                                    // quadra: só o toque conta (infiltração)
      if (!dragged) act(x => moveTo(x, cur.x, cur.y))
      return
    }
    if (s.phase === 'run') {
      // arrasto = redesenha a rota ao vivo (setRoute zera o routeProgress do ímã);
      // toque = passe pro companheiro
      if (dragged) return void act(x => setRoute(x, idx, route))
      const next = pass(s, idx, rng, input, risky)
      if (next !== s) setRisky(false)
      commit(next)
      return
    }
    // toque curto num ímã com rota = alterna "termina em BLOQUEIO"
    if (!dragged) {
      if (s.routes[idx].points.length >= 2) { snapshot(); act(x => toggleScreen(x, idx)) }
      return
    }
    snapshot()
    act(x => setRoute(x, idx, route))
  }

  const clearRoutes = () => {
    snapshot()
    let s = ref.current
    for (let i = 0; i < s.routes.length; i++) {
      s = setRoute(s, i, [])
      if (s.routes[i].screen) s = toggleScreen(s, i)
    }
    commit(planPass(s, null))
    setPassPick(null)
  }
  const plan = (when: PassWhen) => {
    if (typeof passPick !== 'number') return
    snapshot(); act(s => planPass(s, passPick, when)); setPassPick(null)
  }
  const undo = () => {
    const prev = undoRef.current.pop()
    if (!prev || prev.phase !== ref.current.phase) return   // nunca troca de fase (ex.: draw pré-RODAR)
    ref.current = prev
    setSt(prev)
  }

  const onFreeThrows = (q: number) => {
    if (resolved.current) return
    resolved.current = true
    setFtDone(true)
    onResolveRef.current({ optionId: 'mgFreeThrow', quality: q })
    setTimeout(() => setShowResult(true), OVERLAY_MS)
  }

  // falta puxada: os lances livres decidem a quality antes do despacho
  if (foulPending && ftReady && !ftDone) return <FreeThrows lang={lang} build={build} age={age} number={number} onDone={onFreeThrows} />

  // ---------- render ----------
  const phase = st.phase
  const drawing = phase === 'read' || phase === 'draw'
  const running = phase === 'run'
  const paused = running && !go
  const live = running && !st.ball.flying && go   // ações ao vivo (finta/bloqueio/passe/infiltração)
  const canShoot = running && !st.ball.flying      // ARREMESSAR funciona também na pausa
  const holder = st.ball.holder
  const opt = shotOptionFor(st)
  const open = st.ball.flying ? 0 : openness(st, holder)
  const ball = ballPos(st)

  // bola no arremesso: vai ao aro em 500ms; depois obedece `outcome` (entra / quica pra fora)
  let ballAt = { x: ball.x * S, y: ball.y * S }
  let ballCls = 'mg-pb__ball'
  if (phase === 'shooting') {
    ballAt = { x: BASKET.x, y: BASKET.y }
    ballCls += ' mg-pb__ball--shot'
    if (landed && outcome && !outcome.success) { ballAt = { x: BASKET.x + 140, y: BASKET.y + 260 }; ballCls += ' mg-pb__ball--bounce' }
    else if (landed && outcome?.success) ballAt = { x: BASKET.x, y: BASKET.y + 40 }
  } else if (rb === 'rim') { ballAt = { x: BASKET.x, y: BASKET.y }; ballCls += ' mg-pb__ball--shot' }
  else if (rb === 'bounce') { ballAt = { x: ballAt.x + BALL_OFF, y: ballAt.y - BALL_OFF }; ballCls += ' mg-pb__ball--bounce' }
  else if (!st.ball.flying) ballAt = { x: ballAt.x + BALL_OFF, y: ballAt.y - BALL_OFF }
  const pp = st.plannedPass ? { a: st.attackers[holder], b: st.attackers[st.plannedPass.to] } : null
  const hintKey = passPick === 'pick' ? 'mg.pb.passHint' : typeof passPick === 'number' ? 'mg.pb.passWhen' : paused ? 'mg.pb.pauseHint' : 'mg.pb.drawHint'

  const resultText = () => {
    if (!outcome) return null
    if (outcome.injury) return [t(lang, 'mg.result.injury'), t(lang, 'option.' + outcome.optionId)]
    if (st.turnover) return [t(lang, 'mg.result.turnover'), t(lang, 'mg.pb.turnover.' + st.turnover)]
    return [t(lang, outcome.success ? 'mg.result.hit' : 'mg.result.miss'), t(lang, 'option.' + outcome.optionId)]
  }
  const res = showResult ? resultText() : null
  const bad = !!outcome && (!outcome.success || outcome.injury)
  const canDunk = build.attributes.physical * ageMultiplier(age, build.attributes.physical) >= 75   // mesma régua do createScene

  return (
    <div className="mg mg-pb">
      <Head kind="playbook" lang={lang}>
        {drawing ? <span className="mg-pb__phase">{t(lang, 'mg.pb.phase.' + phase)}</span> : (
          <div className="mg-pb__top">
            <span className={'mg-pb__clock' + (st.clock < 3 ? ' mg-pb__clock--low' : '')}>{t(lang, 'mg.clock')} <b>{fmt1(lang, st.clock)}</b></span>
            <span className="mg-pb__open">{t(lang, 'mg.openness')}
              <span className="bar"><span className={'bar__fill' + (open < 0.35 ? ' bar__fill--bad' : '')} style={{ width: `${Math.round(open * 100)}%` }} /></span>
            </span>
          </div>
        )}
      </Head>

      <div className="mg-pb__stage" ref={stageRef}>
        <svg ref={svgRef} className="mg-pb__board" viewBox={`0 0 ${W} ${D}`} preserveAspectRatio="xMidYMin meet"
          onPointerDown={onBoardDown} onPointerMove={onBoardMove} onPointerUp={onBoardUp} onPointerCancel={onBoardCancel}>
          <defs><marker id="pb-seta" markerWidth="4" markerHeight="4" refX="1.5" refY="2" orient="auto"><path d="M0 0L4 2L0 4Z" className="mg-pb__arrow" /></marker></defs>
          {COURT_LAYERS}

          <g className="mg-pb__routes">
            {st.routes.map((r, i) => {
              if (r.points.length < 2) return null
              const m = r.screen ? screenMark(r.points) : null
              return (
                <g key={i}>
                  <path d={pathOf(r.points)} className="mg-pb__route" markerEnd={m ? undefined : 'url(#pb-seta)'} />
                  {m && <line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} className="mg-pb__screen" />}
                </g>
              )
            })}
            {draft && draft.idx >= 0 && (
              <path d={pathOf([...draft.pts, draft.cur])} className="mg-pb__route mg-pb__route--draft" />
            )}
            {pp && (
              <g>
                <line x1={pp.a.x * S} y1={pp.a.y * S} x2={pp.b.x * S} y2={pp.b.y * S} className="mg-pb__plan" />
                <text x={(pp.a.x + pp.b.x) / 2 * S} y={(pp.a.y + pp.b.y) / 2 * S - 20} className="mg-pb__plan-tag">{t(lang, 'mg.pb.pass.' + st.plannedPass!.when)}</text>
              </g>
            )}
          </g>

          {st.defenders.map((d, i) => (
            <path key={i} className="mg-pb__them" transform={`translate(${d.x * S} ${d.y * S})`}
              d={`M${-X_THEM} ${-X_THEM}L${X_THEM} ${X_THEM}M${X_THEM} ${-X_THEM}L${-X_THEM} ${X_THEM}`} />
          ))}

          {st.attackers.map((p, i) => (
            <g key={i} className={'mg-pb__us' + (phase === 'read' ? '' : ' mg-pb__us--live')}
              onPointerDown={phase === 'read' ? undefined : onMagnet(i)}>
              {phase !== 'read' && <circle cx={p.x * S} cy={p.y * S} r={R_HIT} className="mg-pb__hit" />}
              <circle cx={p.x * S} cy={p.y * S} r={R_US}
                className={'mg-pb__mag' + (i === holder ? ' mg-pb__mag--holder' : '')} />
              <text x={p.x * S} y={p.y * S + 22} className="mg-pb__num">{i === st.you ? (number ?? '★') : mates[i - 1].number}</text>
              <text x={p.x * S} y={p.y * S + R_US + 54} className="mg-pb__tag">{i === st.you ? t(lang, 'mg.you') : surname(mates[i - 1].name)}</text>
            </g>
          ))}

          <g className={ballCls} style={{ transform: `translate(${ballAt.x}px, ${ballAt.y}px)` }} dangerouslySetInnerHTML={BALL} />
        </svg>
        <Dust ref={dust} />
        {heads[0] && !(landed && outcome) && <div className={'mg-shout mg-shout--over' + headTone(heads[0])}>{t(lang, heads[0])}</div>}
      </div>

      {(drawing || paused) && (
        <>
          <p className="mg-pb__hint">{t(lang, hintKey)}</p>
          {typeof passPick === 'number' ? (
            <div className="mg-row">
              {PASS_WHENS.map(w => (
                <button key={w} type="button" className="mg-btn" onClick={() => plan(w)}>{t(lang, 'mg.pb.pass.' + w)}</button>
              ))}
            </div>
          ) : drawing && (
            <div className="mg-pb__chips">
              {TEMPLATE_IDS.map(tpl => (
                <button key={tpl} type="button" className="mg-btn mg-pb__chip" disabled={phase === 'read'}
                  onClick={() => { snapshot(); act(s => applyTemplate(s, tpl)); setPassPick(null) }}>
                  {t(lang, 'mg.pb.template.' + tpl)}
                </button>
              ))}
            </div>
          )}
          <div className="mg-row">
            {st.plannedPass ? (
              <button type="button" className="mg-btn mg-btn--on" onClick={() => { snapshot(); act(s => planPass(s, null)) }}>{t(lang, 'mg.pb.act.planCancel')}</button>
            ) : (
              <button type="button" className={'mg-btn' + (passPick !== null ? ' mg-btn--on' : '')} aria-pressed={passPick !== null} disabled={phase === 'read'}
                onClick={() => setPassPick(p => p === null ? 'pick' : null)}>{t(lang, 'mg.pb.act.plan')}</button>
            )}
            <button type="button" className="mg-btn" disabled={phase === 'read'} onClick={clearRoutes}>{t(lang, 'mg.pb.clear')}</button>
            <button type="button" className="mg-btn" disabled={phase === 'read' || undoRef.current.length === 0} onClick={undo}>{t(lang, 'mg.pb.undo')}</button>
            <button type="button" className={'mg-btn' + (drawing ? ' mg-btn--red' : '')} disabled={phase === 'read'} onClick={() => { undoRef.current = []; setPassPick(null); act(startRun); setGo(true) }}>{t(lang, 'mg.pb.run')}</button>
          </div>
        </>
      )}

      {running && (
        <>
          {!paused && (
            <div className="mg-row">
              <button type="button" className="mg-btn" disabled={!live} onClick={() => act(s => feint(s, rng, input))}>{t(lang, 'mg.pb.act.feint')}</button>
              <button type="button" className="mg-btn" disabled={!live} onClick={() => act(callScreen)}>{t(lang, 'mg.pb.act.screen')}</button>
              <button type="button" className="mg-btn" disabled={!live} onClick={() => act(s => pumpFake(s, rng, input))}>{t(lang, 'mg.pb.act.pump')}</button>
              <button type="button" className={'mg-btn' + (risky ? ' mg-btn--on' : '')} aria-pressed={risky}
                disabled={!live} onClick={() => setRisky(r => !r)}>{t(lang, 'mg.pb.act.risky')}</button>
            </div>
          )}
          <div className="mg-row">
            {opt === 'layup-or-dunk' ? (
              <>
                <button type="button" className="mg-btn mg-btn--red" disabled={!canShoot} onClick={() => act(s => shoot(s, rng, input, 'layup'))}>{t(lang, 'mg.type.layup')}</button>
                <button type="button" className="mg-btn" disabled={!canShoot} onClick={() => act(s => shoot(s, rng, input, 'floater'))}>{t(lang, 'mg.shot.type.floater')}</button>
                {canDunk && <button type="button" className="mg-btn" disabled={!canShoot} onClick={() => act(s => shoot(s, rng, input, 'dunk'))}>{t(lang, 'mg.type.dunk')}</button>}
              </>
            ) : (
              <button type="button" className="mg-btn mg-btn--red" disabled={!canShoot}
                onClick={() => act(s => shoot(s, rng, input))}>
                {t(lang, 'mg.shoot')}
                <span className="mg-pb__btn-sub">{t(lang, opt === 'mgAssist' ? 'mg.type.assist' : opt === 'mgThree' ? 'mg.type.three' : 'mg.type.mid')}</span>
              </button>
            )}
          </div>
        </>
      )}

      {res && (
        <div className={'mg-result' + (bad ? ' mg-result--bad' : '')}>
          <span className="mg-shout">{res[0]}</span>
          <span className="mg-result__sub">{res[1]}</span>
          <span className="mg-result__sub">{t(lang, SCHEME_SIGNAL[st.scheme])}</span>
        </div>
      )}
    </div>
  )
}

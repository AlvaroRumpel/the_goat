import { useEffect, useMemo, useRef, useState, type JSX, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import type { MinigameProps } from './types'
import { createRng } from '../../engine/rng'
import type { Lang } from '../../i18n'
import { t } from '../../i18n'
import { attrMods, opponentFive } from '../../engine/minigames/common'
import {
  ballPath, createScene, flightPoint, launchFromPull, RIM_H, shotQuality, simulateShot, skillOf, SPIN, stageFlight,
  type Flight, type Launch, type PathPoint, type ShotScene,
} from '../../engine/minigames/shot'
import { Dust, type DustHandle } from '../components/Dust'
import { Ball, Floor, fracIn, GY, H, HAND_X, Hoop, M, Marker, MARKER_X, py, Shooter } from './shotScene'
import { Head } from './Head'
import { fmtM, surname } from './fmt'

// ARREMESSO estilingue (spec 2026-09-03 arcade-ajustes §2): vista lateral a giz em SVG.
// Você à esquerda, aro à distância sorteada, defensor com a mão erguida entre vocês
// (só obstáculo). Arraste em qualquer ponto do palco e solte: a puxada vira o lançamento; o
// pontilhado mostra a fração `skill` do arco — a ÚNICA coisa em que skill entra. Sem ruído de
// mira; backspin fixo. O engine simula o voo e devolve a quality (geometria pura); a animação
// toca `ballPath` (aro, tabela, chão, mão, giro) de um voo que OBEDECE `outcome`.

const X0 = 1.2 * M                // sua mão (x = 0 m)
const W_MIN = 6 * M             // bandeja não vira zoom gigante
const PATH_HZ = 60, SETTLE_MS = 350, BANNER_MS = 1000
const GUIDE_STEPS = 16
const px = (xm: number) => X0 + xm * M

type Phase = 'aim' | 'flight' | 'done'
type UiFate = 'swish' | 'short' | 'long' | 'flat' | 'rimOut' | 'blocked'
const ZONE: Record<ShotScene['kind'], string> = { layup: 'finish', dunk: 'finish', mid: 'mid', three: 'three' }
interface Drag { sx: number; sy: number; cx: number; cy: number }

export function ShotGame({ seed, context, build, age, quarter, league, number, lang, onResolve, outcome }: MinigameProps): JSX.Element {
  const five = useMemo(() => opponentFive(league, context.opponentTeamId), [league, context.opponentTeamId])
  const mods = useMemo(() => attrMods(build, age, quarter), [build, age, quarter])
  // seed local: 3 calls na cena — criada UMA vez
  const [scene] = useState(() => createScene(createRng(seed), five, build, age))
  return (
    <ShotStage scene={scene} skill={skillOf(build, age, scene.kind, mods.fatigue)} rival={surname(scene.who.name)} number={number} lang={lang} outcome={outcome}
      head={<Head kind="shot" lang={lang} hint />} launch={soloLaunch} onShot={(f, holdMs) => onResolve({ optionId: scene.optionId, quality: shotQuality(f) }, holdMs)} />
  )
}

const soloLaunch = (dx: number, dy: number): Launch | null => { const l = launchFromPull(dx, dy); return l && { ...l, spin: SPIN } }

/** O palco: mira, voo e desfecho. Quem usa dá a cena, a puxada e o resultado. `quick` corta a bola perdida logo depois do aro. */
export function ShotStage({ scene, skill, rival, number, lang, outcome, head, quick = false, launch, onShot }: {
  scene: ShotScene; skill: number; rival: string | null; number: number | null; lang: Lang; outcome: { success: boolean; injury: boolean } | null
  head: ReactNode; quick?: boolean; launch(dx: number, dy: number): Launch | null; onShot(f: Flight, holdMs: number): void
}): JSX.Element {
  const W = Math.max(W_MIN, X0 + (scene.d + 1.2) * M)

  const [phase, setPhase] = useState<Phase>('aim')
  const [drag, setDrag] = useState<Drag | null>(null)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [, setFrame] = useState(0)
  const svgRef = useRef<SVGSVGElement>(null)
  const stageRef = useRef<HTMLDivElement>(null), dust = useRef<DustHandle>(null)
  const t0 = useRef(0), now = useRef(0), resolved = useRef(false)

  // pointer → metros (x pra direita, y pra cima), via CTM: o SVG fica letterboxado no palco
  const toM = (e: RPointerEvent) => {
    const m = svgRef.current?.getScreenCTM()
    if (!m) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: (p.x - X0) / M, y: (GY - p.y) / M }
  }
  // só o dedo que começou a puxada conta (um 2º toque não sequestra o arrasto)
  const pid = useRef<number | null>(null)
  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (phase !== 'aim' || pid.current !== null) return
    const p = toM(e); if (!p) return
    pid.current = e.pointerId
    svgRef.current?.setPointerCapture(e.pointerId)
    setDrag({ sx: p.x, sy: p.y, cx: p.x, cy: p.y })
  }
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (!drag || e.pointerId !== pid.current) return
    const p = toM(e); if (p) setDrag(d => d && { ...d, cx: p.x, cy: p.y })
  }
  const release = (e: RPointerEvent<SVGSVGElement>) => {
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId)
    pid.current = null
    setDrag(null)
  }
  // cancelamento (toque perdido, alt-tab): desfaz a puxada sem lançar
  const onCancel = (e: RPointerEvent<SVGSVGElement>) => { if (e.pointerId === pid.current) release(e) }
  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    if (!drag || e.pointerId !== pid.current) return
    release(e)
    const l = launch(drag.cx - drag.sx, drag.cy - drag.sy)
    if (!l || resolved.current) return
    resolved.current = true
    const f = simulateShot(scene, l)
    setFlight(f); t0.current = performance.now(); now.current = t0.current; setPhase('flight')
    // o pai segura o minigame até a bola parar no pior caso (acerto ou erro) + a faixa do desfecho
    const longest = Math.max(pathFor(scene, f, true, quick).length, pathFor(scene, f, false, quick).length) / PATH_HZ * 1000
    onShot(f, longest + SETTLE_MS + BANNER_MS)
  }

  // `outcome` chega um render depois do soltar: até lá toca o voo cru (o começo é igual)
  const path = useMemo(() => flight ? pathFor(scene, flight, outcome ? outcome.success : flight.fate === 'in', quick) : null, [flight, outcome, scene, quick])
  const flightMs = path ? path.length / PATH_HZ * 1000 : 0
  useEffect(() => {
    if (phase !== 'flight') return
    let raf = 0
    const loop = (ts: number) => {
      now.current = ts
      if (ts - t0.current >= flightMs + SETTLE_MS) { setPhase('done'); return }
      setFrame(f => f + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, flightMs])

  // desfecho obedece o engine; a geometria só escolhe a narração do erro
  const fate: UiFate | null = !flight || !outcome ? null
    : outcome.success ? 'swish' : flight.fate === 'blocked' ? 'blocked' : flight.fate === 'in' ? 'rimOut' : flight.fate
  const guide = drag ? guideDots(scene, launch(drag.cx - drag.sx, drag.cy - drag.sy), skill) : []
  const ball = ballAt(phase, drag, path, now.current - t0.current, scene)
  // na mira as mãos seguram a bola; depois de soltar ficam estendidas, acompanhando
  const hand = phase === 'aim' ? ball : { x: 0.2, y: scene.releaseH + 0.45 }

  // a bola atravessou o aro: a rede balança e sobe poeira, uma vez
  const in_ = outcome?.success && path ? path.findIndex(p => p.y < RIM_H && Math.abs(p.x - scene.d) < 0.3) : -1
  const hit = in_ > 0 && (phase === 'done' || (now.current - t0.current) / 1000 * PATH_HZ >= in_)
  useEffect(() => {
    if (hit) dust.current?.burst(...fracIn(svgRef.current, stageRef.current, px(scene.d), py(RIM_H - 0.3)), 50)
  }, [hit, scene])

  return (
    <div className="mg mg-shot">
      {head}
      <div className="mg-sh-stage" ref={stageRef}>
        <svg ref={svgRef} className="mg-sh-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
          <Floor w={W} />
          <Hoop x={px(scene.d)} hit={hit} />
          {rival && <Marker x={px(scene.gap + MARKER_X)} reach={scene.who.reach} />}
          <Shooter x={px(-HAND_X)} ball={hand} releaseH={scene.releaseH} num={number} />
          {guide.map((p, i) => <circle key={i} className="mg-sh__guide" cx={px(p.x)} cy={py(p.y)} r={2 - i * 0.06} />)}
          <Ball x={px(ball.x)} y={py(ball.y)} r={ball.r} />
        </svg>
        <Dust ref={dust} />
      </div>

      <div className="mg-card mg-sh-bar">
        <span>{t(lang, 'mg.shot.zone.' + ZONE[scene.kind])}, {fmtM(lang, scene.d)}</span>
        <span className="mg-sh-skill">{t(lang, 'mg.shot.skill')}
          <span className="bar"><span className="bar__fill" style={{ width: `${Math.round(skill * 100)}%` }} /></span>
        </span>
        {rival && <span className="mg-rival">{t(lang, 'mg.shot.defender', { name: rival, m: fmtM(lang, scene.gap) })}</span>}
      </div>

      {phase === 'done' && outcome && (
        <div className={'mg-result' + (!outcome.success || outcome.injury ? ' mg-result--bad' : '')}>
          <span className="mg-shout">{t(lang, outcome.injury ? 'mg.result.injury' : outcome.success ? 'mg.result.hit' : 'mg.result.miss')}</span>
          {fate && <span className="mg-result__sub">{t(lang, 'mg.shot.' + fate)}</span>}
        </div>
      )}
    </div>
  )
}

// caminho da bola pro desfecho `ok`; acerto: corta 0.5 s depois de sair pela rede (o erro quica até parar)
function pathFor(scene: ShotScene, flight: Flight, ok: boolean, quick: boolean): PathPoint[] {
  const p = ballPath(scene, stageFlight(scene, flight, ok), ok, PATH_HZ)
  const out = ok ? p.findIndex(q => q.y < RIM_H - 0.6 && Math.abs(q.x - scene.d) < 0.4) : -1
  return out > 0 ? p.slice(0, out + PATH_HZ / 2) : quick ? p.slice(0, Math.ceil((flight.tEnd + 0.7) * PATH_HZ)) : p
}

// guia da mira: arco previsto exato, só a fração `skill` do voo (0.25 → um quarto; 1 → até o aro)
function guideDots(scene: ShotScene, l: Launch | null, skill: number): Array<{ x: number; y: number }> {
  if (!l) return []
  const f = simulateShot(scene, l)
  const n = Math.round(GUIDE_STEPS * skill)
  return Array.from({ length: n }, (_, i) => flightPoint(f, (i + 1) / GUIDE_STEPS * f.tEnd)).filter(p => p.y > 0)
}

// bola: na mão (segue a puxada até 1 m); no voo, amostra do `ballPath` pelo tempo real
function ballAt(phase: Phase, drag: Drag | null, path: PathPoint[] | null, elapsed: number, scene: ShotScene): PathPoint {
  const hand = { x: 0, y: scene.releaseH, r: 0 }
  if (phase === 'aim' || !path) {
    if (!drag) return hand
    const dx = drag.cx - drag.sx, dy = drag.cy - drag.sy, len = Math.hypot(dx, dy), k = len > 1 ? 1 / len : 1
    return { x: hand.x + dx * k, y: Math.max(0.12, hand.y + dy * k), r: 0 }
  }
  return path[Math.min(path.length - 1, Math.max(0, Math.floor(elapsed / 1000 * PATH_HZ)))]
}

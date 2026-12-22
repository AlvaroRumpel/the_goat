import { useEffect, useMemo, useRef, type JSX } from 'react'
import type { MinigameProps } from './types'
import { t } from '../../i18n'
import { inFront, type DuelState, type Move } from '../../engine/minigames/defense'
import { Dust, type DustHandle } from '../components/Dust'
import { Man } from '../figure/Figure'
import { ballSvg, POSES, type FigureSpec, type Pose } from '../figure/rig'
import type { Gesture } from './useSwipe'
import { clamp01, useDuelFlow, type DuelFlow } from './defenseFlow'
import { duelView, VH, VW, type Spot } from './defenseView'
import { Head } from './Head'
import { fracIn } from './shotScene'
import { surname } from './fmt'

// MURALHA (design 2026-12-22, etapa 3): a câmera fica atrás de você. Ele (azul-claro) vem na sua
// direção; a faixa no chão entre os dois acende quando você está na frente (`inFront`). A bola dele
// é contorno azul e vira laranja acesa enquanto dá para roubar. Botões + setas/Espaço/↑ + swipe no
// palco. O engine (defense.ts) é a verdade; o desfecho OBEDECE `outcome`.

const END_KEY: Record<DuelState['phase'], string> = {
  live: 'clock', done: 'pass', steal: 'steal', block: 'block', shot: 'shot', drive: 'drive', foul: 'foul', clock: 'clock',
}
// gesto · tecla · rótulo
const KEYS: Array<[Gesture, string, string]> = [
  ['left', 'mg.def.key.left', 'mg.def.left'], ['tap', 'mg.def.key.down', 'mg.def.steal'],
  ['up', 'mg.def.key.up', 'mg.def.arm'], ['right', 'mg.def.key.right', 'mg.def.right'],
]
const HIS_POSE: Partial<Record<Move, Pose>> = { shoot: 'three', pumpFake: 'three', pass: 'passing' }
const BALL_R = 27
const HOT = { __html: ballSvg(BALL_R) }

export function DefenseGame(props: MinigameProps): JSX.Element {
  const flow = useDuelFlow(props)
  const { S: st, phase, showResult, star, tend } = flow
  const { lang, outcome, number } = props
  const svgRef = useRef<SVGSVGElement>(null), dust = useRef<DustHandle>(null)
  const pct = (n: number) => Math.round(n * 100) + '%'
  const contain = st.live > 0 ? clamp01(st.contain / st.live) : 0
  const whistle = outcome ? !outcome.success && (st.phase === 'steal' || st.phase === 'block') : false
  const endKey = whistle ? 'foul' : END_KEY[st.phase]
  const made = st.freeThrows ? st.freeThrows.filter(Boolean).length : 0

  // ele olha para onde vai; nos movimentos parados fica como estava
  const face = useRef(1)
  if (st.move && st.move.toX !== st.move.fromX) face.current = Math.sign(st.move.toX - st.move.fromX)
  const last = st.move?.kind ?? st.log.at(-1)
  const hisPose = (last && !st.rush && HIS_POSE[last]) || 'handles'
  const flip = face.current < 0
  const hisSpec = useMemo<FigureSpec>(() => ({ pose: hisPose, era: '2010s', side: 'rival', hair: 2, flip }), [hisPose, flip])
  const beaten = st.airborne > 0
  const yourPose: Pose = st.phase === 'block' || (beaten && st.bitFake) ? 'defense' : st.armed > 0 ? 'contest' : 'guard'
  const yourSpec = useMemo<FigureSpec>(() => ({ pose: yourPose, era: '2020s', side: 'you', num: number ?? undefined, back: true, wrist: true }), [yourPose, number])

  const { him, you } = duelView(st)
  const cover = inFront(st)
  const loose = st.exposed > 0 && phase === 'live'
  const won = phase === 'end' && (st.phase === 'steal' || st.phase === 'block') && (outcome?.success ?? true)
  const ball = ballAt(st, him, you, hisPose, flip, won)

  // roubo e toco levantam poeira onde a bola estava
  useEffect(() => {
    if (won) dust.current?.burst(...fracIn(svgRef.current, flow.stageRef.current, him.x, him.y - 90), 50)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won])

  const hisMan = <Man key="him" className="mg-df__pos" x={him.x} y={him.y} k={him.k} spec={hisSpec} />
  const yourMan = <Man key="you" className={'mg-df__pos' + (beaten ? ' mg-df__you--late' : '')} x={you.x} y={you.y - (beaten && st.bitFake ? 34 : 0)} k={you.k} spec={yourSpec} />
  const ballG = (
    <g key="ball" className={'mg-df__pos' + (phase === 'end' ? ' mg-df__pos--end' : '')} style={{ transform: `translate(${ball.x}px, ${ball.y}px) scale(${ball.k})` }}>
      {loose && <circle className="mg-df__halo" r={BALL_R + 13} />}
      {loose || won ? <g dangerouslySetInnerHTML={HOT} /> : <g className="mg-df__cold"><circle r={BALL_R} /><path d={`M${-BALL_R} 0H${BALL_R}M0 ${-BALL_R}V${BALL_R}`} /></g>}
    </g>
  )
  // de quem está mais longe para quem está mais perto; a bola que dá para roubar fica sempre à vista.
  // no desfecho a ordem não muda: trocar o nó de lugar mata a transição da bola
  const layers = st.attDist < 3 ? [yourMan, hisMan, ballG] : loose || st.phase === 'steal' ? [hisMan, yourMan, ballG] : [hisMan, ballG, yourMan]
  const tagX = Math.min(VW - 62, Math.max(62, him.x))

  return (
    <div className="mg mg-defense">
      <Head kind="defense" lang={lang} hint />
      <div className="mg-df-stage" ref={flow.stageRef}>
        <svg ref={svgRef} className="mg-df-svg" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <path className="mg-df__floor" d={`M${-4 * VW} 262H${5 * VW}M${-VW * 0.5} 396A${VW * 1.02} 118 0 0 1 ${VW * 1.5} 396`} />
          <path className={'mg-df__lane' + (cover ? ' mg-df__lane--on' : '')}
            d={`M${you.x - 46} ${you.y - 8}L${him.x - 34} ${him.y - 4}H${him.x + 34}L${you.x + 46} ${you.y - 8}Z`} />
          {layers}
          {st.move && phase === 'live' && <text className="mg-df__move" x={tagX} y={him.y - 400 * him.k}>{t(lang, 'mg.def.move.' + st.move.kind)}</text>}
        </svg>
        <Dust ref={dust} />
        <div className="mg-df-hud">
          <div className={'mg-card mg-df-card' + (phase === 'card' ? ' mg-df-card--big' : '')}>
            <b className="mg-rival">{surname(star.name)}</b>
            <span>{t(lang, 'mg.def.card.drive', { side: t(lang, 'mg.def.side.' + tend.side) })}<b>{pct(tend.drive)}</b></span>
            <span>{t(lang, 'mg.def.card.shoot')}<b>{pct(tend.shoot)}</b></span>
            <span>{t(lang, 'mg.def.card.pass')}<b>{pct(tend.pass)}</b></span>
            {st.log.length > 0 && <small>{t(lang, 'mg.def.last')}: {st.log.slice(-4).map(m => t(lang, 'mg.def.move.' + m)).join(', ')}</small>}
          </div>
          <div className="mg-card mg-df-meter">
            <span>{t(lang, 'mg.def.contain')}</span>
            <span className="bar"><span className="bar__fill" style={{ width: pct(contain) }} /></span>
            <span>{t(lang, 'mg.clock')} <b>{Math.max(0, Math.ceil(st.clock))}</b></span>
          </div>
        </div>
        {phase === 'card' && <div className="mg-shout mg-shout--over mg-shout--calm">{t(lang, 'mg.def.ready')}</div>}
        {phase === 'end' && !showResult && (
          <div className={'mg-shout mg-shout--over' + (won ? '' : ' mg-shout--bad')}>
            {t(lang, 'mg.def.end.' + endKey)}
            {st.fouled && <small>{t(lang, 'mg.def.ft', { made })}</small>}
            {st.bitFake && !st.fouled && <small>{t(lang, 'mg.def.bitFake')}</small>}
          </div>
        )}
      </div>
      <div className="mg-df-pad">
        {KEYS.map(([g, key, label]) => <GestBtn key={g} flow={flow} g={g} keyLabel={t(lang, key)} label={t(lang, label)} on={g === 'up' && st.armed > 0} />)}
      </div>
      {showResult && outcome && (
        <div className={'mg-result' + (outcome.success ? '' : ' mg-result--bad')}>
          <span className="mg-shout">{t(lang, outcome.success ? 'mg.result.stop' : 'mg.result.scored')}</span>
          <span className="mg-result__sub">{outcome.success ? t(lang, 'option.' + st.result!.optionId) : t(lang, 'mg.def.end.' + endKey)}</span>
          {st.bitFake && <span className="mg-result__sub">{t(lang, 'mg.def.bitFake')}</span>}
        </div>
      )}
    </div>
  )
}

// onde a bola está na cena: na mão dele, ou aonde o desfecho a levou
function ballAt(st: DuelState, him: Spot, you: Spot, pose: Pose, flip: boolean, won: boolean): Spot {
  if (st.phase === 'steal' && won) return { x: you.x + 96, y: you.y - 60, k: 0.6 }
  if (st.phase === 'block' && won) return { x: you.x + (flip ? -120 : 120), y: 236, k: 0.5 }
  if (st.phase === 'shot') return { x: VW / 2, y: -60, k: 0.7 }                    // passa por cima, rumo à cesta atrás de você
  if (st.phase === 'done') return { x: him.x < VW / 2 ? VW + 60 : -60, y: 200, k: 0.4 }
  const [bx, by] = POSES[pose].ball
  const k = him.k * (st.exposed > 0 ? 1.35 : 1)
  return { x: him.x + (flip ? 200 - bx : bx - 200) * him.k, y: him.y + (by - 470) * him.k, k }
}

// ESQ/DIR: segurar desliza (pointerdown liga, soltar/sair desliga); ROUBAR/CONTESTAR: gesto no
// pointerdown. Enter/Espaço tratados aqui e param a propagação pro listener global de teclado
// (defenseFlow) não contar o mesmo toque duas vezes.
function GestBtn({ flow, g, keyLabel, label, on }: { flow: DuelFlow; g: Gesture; keyLabel: string; label: string; on: boolean }): JSX.Element {
  const holds = g === 'left' || g === 'right'
  const release = holds ? () => flow.hold(0) : undefined
  // click sintético (leitor de tela, Enter em alguns AT) sem pointerdown antes: vale como gesto
  const viaPointer = useRef(false)
  return (
    <button type="button" className={'mg-btn mg-df-padbtn' + (g === 'tap' ? ' mg-btn--red' : '') + (on ? ' mg-btn--on' : '')} aria-pressed={g === 'up' ? on : undefined}
      disabled={flow.phase !== 'live'}
      onPointerDown={() => { viaPointer.current = true; holds ? flow.hold(g === 'left' ? -1 : 1) : flow.gesture(g) }}
      onClick={() => { if (viaPointer.current) { viaPointer.current = false; return } flow.gesture(g) }}
      onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
      onKeyDown={e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); e.stopPropagation(); flow.gesture(g) }}>
      <kbd className="mg-df-padbtn__key">{keyLabel}</kbd>
      <span>{label}</span>
    </button>
  )
}

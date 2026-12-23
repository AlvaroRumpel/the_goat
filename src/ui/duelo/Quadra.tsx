// A quadra do embate. Laranja é sempre você, azul é sempre o outro, e a câmera fica sempre atrás de você:
// defendendo, é a da Muralha; no replay, atrás de quem ataca. Só a montagem mostra você de frente, como o outro vai ver.
import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode, type Ref } from 'react'
import { t, type Lang } from '../../i18n'
import { Dust, type DustHandle } from '../components/Dust'
import { Man } from '../figure/Figure'
import { ballSvg, POSES, type FigureSpec, type Pose } from '../figure/rig'
import { attackView, duelView, VH, VW } from '../minigames/defenseView'
import { Ball, fracIn, Hoop } from '../minigames/shotScene'
import { DT, F, type End, type State } from '../../engine/duelo/clash'
import { moveName } from './parts'

const BALL = { __html: ballSvg(27) }

export function Quadra({ lang, s, mine, num, rivalNum, trail, faint = false, foe, stageRef, children }: {
  lang: Lang; s: State; mine: boolean; num: number; rivalNum: number; trail?: State[]; faint?: boolean; foe?: string; stageRef?: Ref<HTMLDivElement>; children?: ReactNode
}): JSX.Element {
  const svg = useRef<SVGSVGElement>(null), box = useRef<HTMLDivElement | null>(null), dust = useRef<DustHandle>(null)
  const m = s.move, p = m ? Math.min(1, (s.n * DT - m.at + DT) / m.dur) : 0, tm = m ? s.n * DT - m.at : 0
  const face = useRef(1)
  if (s.n === 0) face.current = 1
  if (m && m.to !== m.from) face.current = Math.sign(m.to - m.from)
  const flip = face.current < 0, dir = face.current

  const up = m?.kind === 'shoot' || (m?.kind === 'pumpFake' && (tm < F.fake || tm > F.fakeJump - 0.1))
  const driving = m?.kind === 'driveL' || m?.kind === 'driveR'
  const behind = mine && !faint                             // replay do meu ataque
  const attPose: Pose = up ? 'three' : driving && s.end ? 'finishing' : 'handles'
  const turned = m?.kind === 'spin' && p > 0.2 && p < 0.7
  const bit = s.why === 'bit' && s.stun > 0
  const defPose: Pose = s.end?.kind === 'block' || bit ? 'defense' : s.armed > 0 ? 'contest' : 'guard'
  const attSpec = useMemo<FigureSpec>(() => ({ pose: attPose, era: mine ? '2020s' : '2010s', side: mine ? 'you' : 'rival', num: mine ? num : rivalNum, hair: mine ? 0 : 2, flip, back: turned !== behind, sleeve: mine, wrist: mine }), [attPose, mine, num, rivalNum, flip, turned, behind])
  const defSpec = useMemo<FigureSpec>(() => ({ pose: defPose, era: mine ? '2010s' : '2020s', side: mine ? 'rival' : 'you', num: mine ? rivalNum : num, hair: behind ? 2 : 0, back: !behind, wrist: true }), [defPose, mine, num, rivalNum, behind])

  const { him, you } = (behind ? attackView : duelView)(s)
  const hy = him.y - s.lift * 46, dy = you.y - (bit || s.end?.kind === 'block' ? 34 : 0)
  const hot = s.exposed > 0 && !s.end
  const [bx, by] = POSES[attPose].ball
  let ox = (bx - 200) * dir, oy = by - 470
  if (attPose === 'handles') {                              // a bola conta o drible: cruza, passa por baixo, sobe
    oy = -70 - 60 * Math.abs(Math.cos(s.n * 0.42))
    if (m?.kind === 'crossL' || m?.kind === 'crossR') { ox = 92 * dir * (2 * p - 1); oy = -120 + 90 * Math.sin(Math.PI * p) }
    if (m?.kind === 'legs') { ox = 92 * dir * Math.cos(2 * Math.PI * p); oy = -110 + 84 * Math.sin(Math.PI * p) }
    if (m?.kind === 'hesi') oy = -150 - 60 * Math.sin(Math.PI * p)
    if (m?.kind === 'spin') { ox = 60 * dir * Math.cos(2 * Math.PI * p); oy = -130 }
  }
  let ball = { x: him.x + ox * him.k, y: hy + oy * him.k, k: him.k * (hot ? 1.3 : 1) }
  if (s.end?.kind === 'steal') ball = { x: you.x + 96, y: you.y - 60, k: 0.6 }
  else if (s.end?.kind === 'block') ball = { x: you.x + 120 * dir, y: 236, k: 0.5 }
  else if (s.end && s.end.kind !== 'foul') ball = { x: VW / 2, y: -80, k: 0.7 }
  const cold = !mine && !hot && s.end?.kind !== 'steal' && s.end?.kind !== 'block'

  const stopped = s.end?.kind === 'steal' || s.end?.kind === 'block'
  useEffect(() => {
    if (stopped) dust.current?.burst(...fracIn(svg.current, box.current, him.x, him.y - 250 * him.k), 50)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped])

  const line = trail?.map(f => { const v = duelView(f).him; return `${v.x.toFixed(0)} ${v.y.toFixed(0)}` }).join('L')
  const att = <Man key="att" className="mg-df__pos" x={him.x} y={hy} k={him.k} spec={attSpec} />
  const def = <Man key="def" className={'mg-df__pos' + (faint ? ' du-faint' : s.stun > 0 ? ' mg-df__you--late' : '')} x={you.x} y={dy} k={you.k} spec={defSpec} />
  const ballG = (
    <g key="ball" className={'mg-df__pos' + (s.end ? ' mg-df__pos--end' : '')} style={{ transform: `translate(${ball.x}px, ${ball.y}px) scale(${ball.k})` }}>
      {hot && <circle className="mg-df__halo" r={40} />}
      {cold ? <g className="mg-df__cold"><circle r={27} /><path d="M-27 0H27M0 -27V27" /></g> : <g dangerouslySetInnerHTML={BALL} />}
    </g>
  )
  const near = Math.abs(s.attX - s.defX) < 0.62, front = him.y > you.y ? him : you, far = front === him ? you : him
  return (
    <div className="mg-df-stage du-stage" ref={el => { box.current = el; if (typeof stageRef === 'function') stageRef(el); else if (stageRef) stageRef.current = el }}>
      <svg ref={svg} className="mg-df-svg" viewBox={`0 60 ${VW} ${VH - 60}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <path className="mg-df__floor" d={`M${-4 * VW} 262H${5 * VW}M${-VW * 0.5} 396A${VW * 1.02} 118 0 0 1 ${VW * 1.5} 396`} />
        {line && <path className="du-trail" d={'M' + line} />}
        <path className={'mg-df__lane' + (near && !mine ? ' mg-df__lane--on' : '')} d={`M${front.x - 46} ${front.y - 8}L${far.x - 34} ${far.y - 4}H${far.x + 34}L${front.x + 46} ${front.y - 8}Z`} />
        {behind ? (front === him ? [def, att, ballG] : [att, ballG, def]) : hot || stopped ? [att, def, ballG] : [att, ballG, def]}
        {m && !s.end && <text className={'mg-df__move' + (mine ? ' du-mine' : '')} x={behind ? VW / 2 : Math.min(VW - 62, Math.max(62, him.x))} y={behind ? 90 : him.y - 400 * him.k - 10}>{/* finta e arremesso começam iguais: para quem defende, o nome só sai depois */}
          {!mine && (m.kind === 'shoot' || m.kind === 'pumpFake') ? t(lang, 'duel.move.up') : moveName(lang, m.kind)}</text>}
        {s.why && s.stun > 0 && !s.end && <text className={'du-why' + (mine ? ' du-mine' : '')} x={Math.min(VW - 70, Math.max(70, you.x))} y={you.y - (behind ? 400 * you.k : 0) - 10}>{t(lang, 'duel.why.' + s.why)}</text>}
        {behind && foe && !s.end && !(s.why && s.stun > 0) && <text className="mg-df__move" x={Math.min(VW - 62, Math.max(62, you.x))} y={you.y - 400 * you.k - 10}>{foe}</text>}
      </svg>
      <Dust ref={dust} />
      {children}
    </div>
  )
}

// caminho da bola até o aro (aro em 0,73.5), por tipo de lance
const PATH = {
  made: { far: 'M-120 96Q-50 -60 0 66L0 128', near: 'M-52 128Q-20 20 9 46Q6 60 0 74L0 128' },
  miss: { far: 'M-120 96Q-50 -60 9 68Q26 26 -22 44Q-54 58 -66 128', near: 'M-52 128Q-20 20 10 44Q-4 66 -11 68Q-28 40 -58 128' },
}
/** O corte para a cesta: a bola viaja antes de o placar contar. */
function Aro({ end, three }: { end: End; three: boolean }): JSX.Element {
  const kind = end.kind === 'made' ? 'made' : 'miss'
  return (
    <div className="du-rim">
      <svg viewBox="-85 -12 130 130" aria-hidden="true">
        <Hoop x={0} hit={false} />
        <g className="du-rim__ball" style={{ offsetPath: `path('${PATH[kind][three ? 'far' : 'near']}')` }}><Ball x={0} y={0} /></g>
      </svg>
    </div>
  )
}

const FLIGHT = { away: 420, land: 1350, stop: 650 }
/** Desfecho da posse: a bola viaja até o aro e só então o placar conta. */
export function Desfecho({ lang, end, three, mine, foe, next, busy = false, onNext }: {
  lang: Lang; end: End; three: boolean; mine: boolean; foe: string; next: string; busy?: boolean; onNext(): void
}): JSX.Element | null {
  const flies = end.kind === 'made' || end.kind === 'miss'
  const [stage, setStage] = useState<'scene' | 'rim' | 'done'>('scene')
  useEffect(() => {
    const a = setTimeout(() => setStage(flies ? 'rim' : 'done'), flies ? FLIGHT.away : FLIGHT.stop)
    const b = flies ? setTimeout(() => setStage('done'), FLIGHT.away + FLIGHT.land) : undefined
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [flies])
  if (stage === 'scene') return null
  return (
    <div className="du-end">
      {flies && <Aro end={end} three={three} />}
      {stage === 'done' && <>
        <div role="status" className={'mg-shout' + (mine === end.pts > 0 ? '' : ' mg-shout--bad')}>{shout(lang, end, mine, foe)}<small>{cap(why(lang, end, mine, foe))}</small></div>
        <button type="button" autoFocus disabled={busy} className="mg-btn mg-btn--red du-next" onClick={onNext}>{next}</button>
      </>}
    </div>
  )
}
const cap = (x: string) => x[0].toUpperCase() + x.slice(1)
export const shout = (lang: Lang, e: End, mine: boolean, foe: string): string =>
  e.kind === 'made' ? t(lang, e.pts === 3 ? 'duel.end.three' : 'duel.end.made') : e.kind === 'miss' ? t(lang, 'duel.end.miss')
  : t(lang, `duel.end.${e.kind}.${mine ? 'foe' : 'you'}`, { foe })
export const why = (lang: Lang, e: End, mine: boolean, foe: string): string =>
  e.ft ? t(lang, 'duel.end.ft', { n: e.pts }) : e.kind === 'steal' || e.kind === 'block' ? t(lang, 'duel.end.none')
  : e.bit ? t(lang, mine ? 'duel.end.bit.foe' : 'duel.end.bit.you', { foe }) : e.open ? t(lang, mine ? 'duel.end.open.you' : 'duel.end.open.foe', { foe }) : t(lang, 'duel.end.marked')

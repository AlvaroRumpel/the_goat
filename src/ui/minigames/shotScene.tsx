import { useMemo, type JSX } from 'react'
import { BALL_R, BOARD_HI, BOARD_LO, BOARD_X, RIM_H, RIM_R } from '../../engine/minigames/shot'
import { armTo, ballSvg, POSES, type FigureSpec, type Pt } from '../figure/rig'
import { Man } from '../figure/Figure'

// Cena lateral a giz (arremesso + lances livres): M unidades por metro, chão em GY.
// Bonecos, tabela e aro em metros reais: a mão desenhada é a mão que a física usa.

export const M = 30, GY = 5.5 * M, H = 5.8 * M
export const py = (h: number) => GY - h * M
const U = 196                                  // unidades do boneco por metro (em pé ≈ 1,97 m)
const REACH = 2.25                             // m: mão erguida em pé; acima disso é salto

/** Você. `ball` em metros a partir da sua mão de soltura (x) e do chão (y); as duas mãos vão nela. */
export function Shooter({ x, ball, releaseH, num }: { x: number; ball: { x: number; y: number }; releaseH: number; num: number | null }): JSX.Element {
  const lift = Math.max(0, releaseH - REACH)
  const px = 200 + (ball.x + HAND_X) * U, py_ = 470 - (ball.y - lift) * U
  const spec = useMemo<FigureSpec>(() => ({
    pose: { ...POSES.three, near: armTo(POSES.three.s1, [px, py_]), far: armTo(POSES.three.s2, [px + 8, py_ + 6]) },
    era: '2020s', side: 'you', num: num ?? undefined, sleeve: true, wrist: true,
  }), [px, py_, num])
  return <><Shadow x={x} /><Man x={x} y={py(lift)} k={M / U} spec={spec} className="mg-man" /></>
}
export const HAND_X = 0.3                      // m: a mão solta à frente dos pés

/** Marcador: a ponta da mão fica exatamente em (gap, reach), que é onde o toco acontece. */
const BIG = 1.1
export function Marker({ x, reach }: { x: number; reach: number }): JSX.Element {
  const lift = reach - REACH * BIG
  return <><Shadow x={x} /><Man x={x} y={py(lift)} k={M * BIG / U} spec={MARKER} className="mg-man" /></>
}
export const MARKER_X = 0.35                   // m: corpo atrás da própria mão
const TIP: Pt = [200 + MARKER_X * U / BIG, 470 - REACH * U + 12]
const MARKER: FigureSpec = { pose: { ...POSES.defense, far: armTo(POSES.defense.s2, TIP) }, era: '2000s', side: 'rival', hair: 2, flip: true }

const Shadow = ({ x }: { x: number }) => <ellipse className="mg-sh__shadow" cx={x} cy={GY + 1.5} rx={0.42 * M} ry={1.6} />

// aro (centro em `x` px) + tabela 0,375 m atrás + braço/poste + rede com malha
export function Hoop({ x, hit = false }: { x: number; hit?: boolean }): JSX.Element {
  const rimY = py(RIM_H), bx = x + BOARD_X * M, pole = bx + 0.55 * M, armY = py(RIM_H + 0.35)
  const r = RIM_R * M, netB = py(RIM_H - 0.45)
  return (
    <g>
      <path className="mg-sh__rig" d={`M ${pole} ${GY} V ${armY} H ${bx}`} />
      <line className="mg-sh__board" x1={bx} y1={py(BOARD_HI)} x2={bx} y2={py(BOARD_LO)} />
      <path className={'mg-sh__net' + (hit ? ' mg-sh__net--hit' : '')} style={{ transformOrigin: `${x}px ${rimY}px` }} d={
        `M ${x - r} ${rimY} L ${x - 0.13 * M} ${netB} L ${x - 0.04 * M} ${rimY} L ${x + 0.05 * M} ${netB} L ${x + 0.14 * M} ${rimY} L ${x + 0.13 * M} ${netB}` +
        ` M ${x + r} ${rimY} L ${x + 0.13 * M} ${netB} L ${x + 0.04 * M} ${rimY} L ${x - 0.05 * M} ${netB} L ${x - 0.14 * M} ${rimY} L ${x - 0.13 * M} ${netB}`} />
      <line className="mg-sh__rim" x1={x - r} y1={rimY} x2={bx} y2={rimY} />
    </g>
  )
}

// `r` = rotação em rad (backspin: bola indo pra direita gira anti-horário → rotate negativo no SVG)
const BALL = { __html: ballSvg(BALL_R * M) }
export function Ball({ x, y, r = 0 }: { x: number; y: number; r?: number }): JSX.Element {
  return <g transform={`translate(${x} ${y}) rotate(${-r * 180 / Math.PI})`} dangerouslySetInnerHTML={BALL} />
}

// linha de fundo: atravessa a tela inteira, a cena não tem borda
export function Floor({ w }: { w: number }): JSX.Element {
  return <line className="mg-sh__floor" x1={-20 * M} y1={GY} x2={w + 20 * M} y2={GY} />
}

/** Ponto da cena → fração (0 a 1) da área de `box`, para a poeira cair no lugar certo. */
export function fracIn(svg: SVGSVGElement | null, box: Element | null, x: number, y: number): [number, number] {
  const m = svg?.getScreenCTM(), b = box?.getBoundingClientRect()
  if (!m || !b) return [0.5, 0.5]
  const p = new DOMPoint(x, y).matrixTransform(m)
  return [(p.x - b.left) / b.width, (p.y - b.top) / b.height]
}

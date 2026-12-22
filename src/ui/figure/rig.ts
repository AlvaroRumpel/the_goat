import type { Era } from '../../engine/types'

// Boneco articulado desenhado a giz. Pose, época e acessórios; sem retrato de ninguém.
// Coordenadas no espaço de FIGURE_VIEWBOX. Puro: devolve o miolo do <svg>.

export const FIGURE_VIEWBOX = '0 -40 400 540'

export type Pose = 'finishing' | 'handles' | 'three' | 'physical' | 'defense' | 'guard' | 'passing' | 'rebounding' | 'clutch' | 'contest' | 'cheer' | 'low' | 'stand'

export interface FigureSpec {
  pose: Pose | PoseData
  era: Era
  side: 'you' | 'rival'
  num?: number
  bulk?: number          // 1 = normal
  band?: boolean
  sleeve?: boolean
  wrist?: boolean
  hair?: 0 | 1 | 2       // um dos três cortes da época
  flip?: boolean
  back?: boolean         // de costas
  ball?: boolean
}

export type Pt = readonly [number, number]
export interface Arm { e: Pt; w: Pt }                 // cotovelo, punho
interface Leg { k: Pt; a: Pt; t: number }      // joelho, tornozelo, ângulo do pé
export interface PoseData {
  head: Pt; tilt: number; neck: Pt; s1: Pt; s2: Pt; h1: Pt; h2: Pt
  far: Arm; near: Arm; lf: Leg; ln: Leg
  ball: Pt; hold: 'far' | 'near' | null        // mão que segura; decide se a bola fica na frente
}

export const POSES: Record<Pose, PoseData> = {
  // enterrada
  finishing: { head: [214, 128], tilt: 8, neck: [205, 160], s1: [180, 178], s2: [228, 172], h1: [172, 292], h2: [206, 290],
    far: { e: [268, 122], w: [292, 58] }, near: { e: [138, 214], w: [96, 186] },
    lf: { k: [270, 318], a: [236, 386], t: 62 }, ln: { k: [140, 368], a: [82, 418], t: 118 }, ball: [306, 36], hold: 'far' },
  // drible baixo
  handles: { head: [236, 132], tilt: 14, neck: [220, 162], s1: [186, 182], s2: [238, 184], h1: [150, 292], h2: [188, 296],
    far: { e: [286, 222], w: [322, 176] }, near: { e: [206, 252], w: [262, 292] },
    lf: { k: [262, 346], a: [272, 448], t: 4 }, ln: { k: [104, 366], a: [48, 444], t: 24 }, ball: [292, 348], hold: 'near' },
  // arremesso
  three: { head: [200, 118], tilt: -4, neck: [194, 152], s1: [174, 172], s2: [216, 168], h1: [172, 292], h2: [204, 292],
    far: { e: [262, 142], w: [246, 78] }, near: { e: [226, 128], w: [234, 62] },
    lf: { k: [222, 372], a: [196, 452], t: 58 }, ln: { k: [184, 380], a: [150, 456], t: 66 }, ball: [252, 28], hold: 'near' },
  // gancho por cima do marcador
  physical: { head: [192, 132], tilt: -8, neck: [196, 162], s1: [178, 182], s2: [220, 170], h1: [182, 296], h2: [212, 292],
    far: { e: [250, 104], w: [246, 34] }, near: { e: [130, 206], w: [92, 170] },
    lf: { k: [274, 330], a: [250, 404], t: 50 }, ln: { k: [186, 382], a: [168, 470], t: 60 }, ball: [238, 2], hold: 'far' },
  // toco
  defense: { head: [204, 134], tilt: 0, neck: [202, 164], s1: [172, 182], s2: [234, 180], h1: [182, 296], h2: [222, 296],
    far: { e: [282, 126], w: [306, 58] }, near: { e: [134, 122], w: [120, 50] },
    lf: { k: [258, 374], a: [296, 444], t: 40 }, ln: { k: [156, 376], a: [104, 438], t: 130 }, ball: [330, 26], hold: null },
  // guarda aberta: marcador nos minigames e lenda no Modo GOAT
  guard: { head: [204, 146], tilt: 0, neck: [202, 172], s1: [168, 190], s2: [238, 190], h1: [180, 300], h2: [224, 300],
    far: { e: [300, 214], w: [352, 172] }, near: { e: [106, 214], w: [54, 172] },
    lf: { k: [292, 372], a: [286, 462], t: 10 }, ln: { k: [112, 372], a: [118, 462], t: 170 }, ball: [0, 0], hold: null },
  // passe de peito
  passing: { head: [214, 134], tilt: 10, neck: [202, 164], s1: [172, 184], s2: [222, 180], h1: [160, 296], h2: [194, 296],
    far: { e: [272, 218], w: [326, 184] }, near: { e: [222, 244], w: [304, 212] },
    lf: { k: [258, 356], a: [284, 448], t: 4 }, ln: { k: [126, 374], a: [70, 446], t: 26 }, ball: [352, 190], hold: 'far' },
  // rebote: no alto, duas mãos na bola
  rebounding: { head: [202, 138], tilt: -8, neck: [200, 168], s1: [170, 184], s2: [232, 184], h1: [180, 300], h2: [220, 300],
    far: { e: [272, 116], w: [234, 48] }, near: { e: [130, 116], w: [168, 48] },
    lf: { k: [272, 356], a: [250, 436], t: 62 }, ln: { k: [138, 366], a: [98, 430], t: 118 }, ball: [201, 14], hold: 'far' },
  // arremesso caindo para trás
  clutch: { head: [162, 132], tilt: -16, neck: [168, 163], s1: [146, 186], s2: [192, 174], h1: [184, 296], h2: [214, 288],
    far: { e: [240, 138], w: [226, 72] }, near: { e: [200, 132], w: [206, 62] },
    lf: { k: [296, 316], a: [326, 398], t: 12 }, ln: { k: [208, 384], a: [172, 458], t: 58 }, ball: [226, 26], hold: 'near' },
  // guarda com a mão em cima (Muralha)
  contest: { head: [204, 146], tilt: 0, neck: [202, 172], s1: [168, 190], s2: [238, 190], h1: [180, 300], h2: [224, 300],
    far: { e: [284, 128], w: [292, 56] }, near: { e: [106, 214], w: [54, 172] },
    lf: { k: [292, 372], a: [286, 462], t: 10 }, ln: { k: [112, 372], a: [118, 462], t: 170 }, ball: [0, 0], hold: null },
  // vitória: braços abertos no alto
  cheer: { head: [204, 126], tilt: -8, neck: [202, 160], s1: [168, 180], s2: [236, 180], h1: [180, 296], h2: [224, 296],
    far: { e: [290, 136], w: [312, 74] }, near: { e: [114, 136], w: [92, 74] },
    lf: { k: [264, 372], a: [280, 462], t: 8 }, ln: { k: [142, 372], a: [126, 462], t: 172 }, ball: [0, 0], hold: null },
  // derrota: guarda baixa, cabeça caída
  low: { head: [222, 160], tilt: 28, neck: [206, 182], s1: [172, 200], s2: [234, 198], h1: [180, 308], h2: [222, 308],
    far: { e: [254, 262], w: [246, 326] }, near: { e: [150, 266], w: [156, 332] },
    lf: { k: [238, 386], a: [242, 464], t: 6 }, ln: { k: [166, 386], a: [158, 464], t: 174 }, ball: [0, 0], hold: null },
  // parado de frente, bola no quadril: o número aparece inteiro
  stand: { head: [202, 126], tilt: 0, neck: [202, 160], s1: [166, 180], s2: [238, 180], h1: [178, 298], h2: [226, 298],
    far: { e: [292, 228], w: [286, 288] }, near: { e: [132, 240], w: [128, 304] },
    lf: { k: [246, 382], a: [252, 464], t: 6 }, ln: { k: [158, 382], a: [152, 464], t: 174 }, ball: [272, 300], hold: 'near' },
}

const UPPER = 68, FORE = 66, PALM = 34        // ombro→cotovelo, cotovelo→punho, punho→palma

/** Braço que leva a palma até `palm`; além do alcance, aponta esticado. */
export function armTo(s: Pt, palm: Pt): Arm {
  const dx = palm[0] - s[0], dy = palm[1] - s[1], len = Math.hypot(dx, dy)
  const [ux, uy] = len < 1 ? [0, -1] : [dx / len, dy / len]     // palma no ombro: braço dobrado para cima
  const d = Math.min(UPPER + FORE - 1, Math.max(24, len - PALM))
  const a = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a))
  return { e: [s[0] + ux * a - uy * h, s[1] + uy * a + ux * h], w: [s[0] + ux * d, s[1] + uy * d] }
}

type Hair = 'curto' | 'lado' | 'raspada' | 'afro' | 'tranca' | 'degrade'
interface EraData { len: number; bag: number; sock: number; hair: [Hair, Hair, Hair]; belt?: boolean }
// len: quanto do calção desce até o joelho; bag: largura; sock: altura da meia
const ERA: Record<Era, EraData> = {
  '50s': { len: 0.24, bag: 0.94, sock: 0.6, hair: ['lado', 'curto', 'raspada'], belt: true },
  '60s': { len: 0.3, bag: 1, sock: 0.34, hair: ['curto', 'raspada', 'lado'] },
  '70s': { len: 0.26, bag: 1, sock: 0.62, hair: ['afro', 'curto', 'afro'] },
  '80s': { len: 0.3, bag: 1.02, sock: 0.4, hair: ['curto', 'lado', 'raspada'] },
  '90s': { len: 0.86, bag: 1.46, sock: 0.36, hair: ['raspada', 'curto', 'degrade'] },
  '2000s': { len: 0.94, bag: 1.4, sock: 0.22, hair: ['tranca', 'raspada', 'curto'] },
  '2010s': { len: 0.8, bag: 1.16, sock: 0.3, hair: ['curto', 'degrade', 'raspada'] },
  '2020s': { len: 0.6, bag: 1.06, sock: 0.3, hair: ['degrade', 'tranca', 'curto'] },
}

const CHALK = 'var(--text)'
const BODY = '#26292E'
const HAIR = '#0E0F11'

const f = (n: number) => n.toFixed(1)
const xy = (p: Pt) => `${f(p[0])} ${f(p[1])}`
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

// cápsula afinada entre dois pontos
function cap(a: Pt, b: Pt, ra: number, rb: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const an = Math.atan2(dy, dx), th = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / (Math.hypot(dx, dy) || 1))))
  const p = (c: Pt, r: number, t: number) => xy([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)])
  const big = th > Math.PI / 2
  return `M${p(a, ra, an + th)}L${p(b, rb, an + th)}A${f(rb)} ${f(rb)} 0 ${big ? 1 : 0} 0 ${p(b, rb, an - th)}L${p(a, ra, an - th)}A${f(ra)} ${f(ra)} 0 ${big ? 0 : 1} 0 ${p(a, ra, an + th)}Z`
}

/** Bola de giz centrada em 0,0. */
export function ballSvg(r: number) {
  const x = f(r * 0.736), y = f(r * 0.677), s = f(r * 0.85), c = f(r)
  return `<circle r="${c}" fill="var(--accent)"/><path d="M-${c} 0H${c}M0 -${c}V${c}M-${x} -${y}A${s} ${s} 0 0 1 -${x} ${y}M${x} -${y}A${s} ${s} 0 0 0 ${x} ${y}" fill="none" stroke="${CHALK}" stroke-width="${f(r * 0.11)}"/>`
}

export function figureSvg(spec: FigureSpec): string {
  const { pose, era, side, num, bulk = 1, hair = 0, back } = spec
  const P = typeof pose === 'string' ? POSES[pose] : pose, E = ERA[era]
  const line = side === 'rival' ? 'var(--rival)' : CHALK
  const kit = side === 'rival' ? BODY : 'var(--accent)'
  let i = 0
  // pathLength=1 + --i: o gesto de desenhar (asfalto.css) anima cada traço em sequência
  const shape = (d: string, fill: string, w = 4.5) =>
    `<path class="ink" style="--i:${i++}" d="${d}" fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>`
  const R = (r: number) => r * bulk

  const arm = (s: Pt, a: Arm, near: boolean) => {
    const sleeve = spec.sleeve && near
    return shape(cap(s, a.e, R(17), R(12)), BODY) + shape(cap(a.e, a.w, R(13), R(7.5)), sleeve ? line : BODY) +
      shape(cap(lerp(a.e, a.w, 0.98), lerp(a.e, a.w, 1.1), R(9), R(8)), BODY) + shape(cap(a.w, lerp(a.e, a.w, 1.26), R(6), R(4)), BODY) +
      (spec.wrist && !sleeve ? `<path d="${cap(lerp(a.e, a.w, 0.8), lerp(a.e, a.w, 0.93), R(9.6), R(8.8))}" fill="${line}"/>` : '')
  }
  const leg = (h: Pt, l: Leg) => {
    const mirror = l.t > 90
    return shape(cap(h, l.k, R(27), R(17)), BODY) + shape(cap(l.k, l.a, R(17), R(9)), BODY) +
      shape(cap(lerp(l.a, l.k, E.sock), l.a, R(9 + 11.1 * E.sock), R(10)), BODY) +
      `<g transform="translate(${xy(l.a)}) rotate(${mirror ? l.t - 180 : l.t}) scale(${mirror ? -1.08 : 1.08} 1.08)">` +
      shape('M-13 -12C-17 -2 -17 8 -14 12L34 12C41 11 40 3 33 0C24 -3 15 -8 11 -15Z', line) + '</g>'
  }
  const shorts = (h: Pt, l: Leg) => {
    const end = lerp(h, l.k, E.len), a = Math.atan2(end[1] - h[1], end[0] - h[0]), w = 28 * E.bag * bulk, hip = 27 * bulk
    const q = (c: Pt, r: number, s: number): Pt => [c[0] + Math.cos(a + s * Math.PI / 2) * r, c[1] + Math.sin(a + s * Math.PI / 2) * r]
    const p1 = q(h, hip, 1), p2 = q(end, w, 1), p3 = q(end, w, -1), p4 = q(h, hip, -1)
    return shape(`M${xy(p1)}L${xy(p2)}L${xy(p3)}L${xy(p4)}A${f(hip)} ${f(hip)} 0 0 0 ${xy(p1)}Z`, kit) +
      `<path d="M${xy(lerp(p2, p1, 0.12))}L${xy(lerp(p3, p4, 0.12))}" stroke="${line}" stroke-width="4"/>`
  }

  const { s1, s2, h1, h2, neck } = P
  const torso = `M${f(s1[0] - 10)} ${f(s1[1] - 8)}Q${f(neck[0])} ${f(neck[1] + 12)} ${f(s2[0] + 10)} ${f(s2[1] - 8)}Q${f(s2[0] + 16 * bulk)} ${f(s2[1] + 36)} ${f(h2[0] + 27 * bulk)} ${f(h2[1] + 6)}L${f(h1[0] - 27 * bulk)} ${f(h1[1] + 6)}Q${f(s1[0] - 20 * bulk)} ${f(s1[1] + 46)} ${f(s1[0] - 10)} ${f(s1[1] - 8)}Z`
  const mid = lerp(lerp(s1, s2, 0.5), lerp(h1, h2, 0.5), 0.47)
  const lean = Math.atan2((h1[0] + h2[0] - s1[0] - s2[0]) / 2, (h1[1] + h2[1] - s1[1] - s2[1]) / 2) * -57.3

  const skull = shape('M-22 -4C-24 -32 16 -37 21 -12L25 1C26 4 21 5 20 6L20 14C18 24 8 27 -1 23C-10 20 -19 12 -22 -4Z', BODY)
  const cut = (d: string) => shape(d, HAIR, 4)
  const HAIRS: Record<Hair, () => string> = {
    curto: () => skull + cut('M-23 0C-28 -38 18 -44 22 -13C10 -20 -2 -18 -8 -10C-9 -3 -14 3 -23 0Z'),
    lado: () => skull + cut('M-23 2C-30 -36 14 -46 25 -20C16 -16 4 -24 -7 -13C-9 -4 -15 4 -23 2Z'),
    raspada: () => skull,
    afro: () => cut('M-30 8C-48 -10 -38 -48 -6 -50C24 -52 40 -26 22 -12C12 -18 0 -16 -7 -8C-8 2 -18 14 -30 8Z') + skull +
      cut('M-24 0C-30 -36 14 -42 21 -14C8 -20 -4 -16 -9 -8C-10 0 -16 6 -24 0Z'),
    tranca: () => skull + cut('M-23 2C-29 -38 18 -43 22 -13C8 -20 -4 -17 -9 -7C-10 0 -16 6 -23 2Z') +
      `<path d="M-22 -4C-34 4 -36 16 -34 27M-19 2C-28 10 -29 20 -27 31M-14 4C-22 14 -21 23 -20 33" stroke="${line}" stroke-width="6" stroke-linecap="round" fill="none"/>`,
    degrade: () => skull + cut('M-17 -20C-18 -46 20 -46 22 -14C10 -21 -6 -24 -17 -20Z'),
  }
  const head = back
    ? shape('M-22 2C-27 -38 27 -38 22 2C22 18 12 25 0 25C-12 25 -22 18 -22 2Z', E.hair[hair] === 'raspada' ? BODY : HAIR)
    : HAIRS[E.hair[hair]]() + `<path d="M-6 0C-11 -4 -12 6 -6 7" fill="none" stroke="${line}" stroke-width="3"/>`
  const band = spec.band ? `<path d="M-25 -12C-8 -21 8 -22 23 -14L24 -5C8 -13 -8 -11 -25 -2Z" fill="${line}"/>` : ''

  const ball = spec.ball && pose !== 'guard' ? `<g class="fig-ball" transform="translate(${xy(P.ball)})">${ballSvg(27)}</g>` : ''
  const front = P.hold === 'near'
  const body = (front ? '' : ball) + arm(s2, P.far, false) + leg(h2, P.lf) + shorts(h2, P.lf) + leg(h1, P.ln) + shorts(h1, P.ln) +
    shape(cap(neck, P.head, R(13), 13), BODY) + shape(torso, kit) +
    `<path d="M${f(neck[0] - 15)} ${f(neck[1] + 3)}Q${f(neck[0] + 2)} ${f(neck[1] + 30)} ${f(neck[0] + 19)} ${f(neck[1] + 1)}" fill="${BODY}" stroke="${line}" stroke-width="4"/>` +
    `<path d="M${f(h1[0] - 27 * bulk)} ${f(h1[1] + 2)}L${f(h2[0] + 27 * bulk)} ${f(h2[1] + 2)}" stroke="${line}" stroke-width="${E.belt ? 11 : 6}"/>` +
    (num === undefined ? '' :
      `<text x="${f(mid[0])}" y="${f(mid[1] + 17)}" transform="rotate(${f(lean)} ${xy(mid)})${spec.flip ? ` translate(${f(mid[0] * 2)} 0) scale(-1 1)` : ''}" text-anchor="middle" class="fig-num" fill="${side === 'rival' ? line : 'var(--on-accent)'}">${num}</text>`) +
    `<g transform="translate(${xy(P.head)}) rotate(${P.tilt}) scale(1.06)">${head}${band}</g>` +
    (front ? ball : '') + arm(s1, P.near, true)
  return spec.flip ? `<g transform="translate(400 0) scale(-1 1)">${body}</g>` : body
}

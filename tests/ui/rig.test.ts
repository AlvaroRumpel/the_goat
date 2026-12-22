import { expect, test } from 'vitest'
import { POSES, armTo, figureSvg, type Pose } from '../../src/ui/figure/rig'
import type { Era } from '../../src/engine/types'

const ERAS: Era[] = ['50s', '60s', '70s', '80s', '90s', '2000s', '2010s', '2020s']
const poses: Pose[] = ['finishing', 'handles', 'three', 'physical', 'defense', 'guard', 'passing', 'rebounding', 'clutch', 'contest', 'cheer', 'low', 'stand']

test('as treze poses existem', () => {
  expect(Object.keys(POSES).sort()).toEqual([...poses].sort())
})

test.each(poses.flatMap(p => ERAS.map(e => [p, e] as const)))('%s/%s desenha sem número quebrado', (pose, era) => {
  for (const hair of [0, 1, 2] as const) {
    const svg = figureSvg({ pose, era, side: 'you', num: 8, hair, ball: true, band: true, wrist: true, sleeve: true })
    expect(svg).not.toMatch(/NaN|undefined|Infinity/)
    expect(svg).toContain('pathLength="1"')
  }
})

test('sem num não há texto', () => {
  expect(figureSvg({ pose: 'three', era: '90s', side: 'you' })).not.toContain('<text')
  expect(figureSvg({ pose: 'three', era: '90s', side: 'you', num: 0 })).toContain('>0</text>')
})

test('dois bonecos na mesma página não dividem id', () => {
  expect(figureSvg({ pose: 'three', era: '90s', side: 'you', ball: true })).not.toMatch(/\bid="|url\(#/)
})

test('laranja só no seu lado, azul só no adversário', () => {
  const seu = figureSvg({ pose: 'defense', era: '90s', side: 'you' })
  const dele = figureSvg({ pose: 'defense', era: '90s', side: 'rival' })
  expect(seu).toContain('var(--accent)')
  expect(seu).not.toContain('var(--rival)')
  expect(dele).toContain('var(--rival)')
  expect(dele).not.toContain('var(--accent)')
})

test('armTo leva a palma até o alvo, sem quebrar nem soltar do ombro', () => {
  const s = [200, 180] as const
  const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
  for (let g = 0; g < 360; g += 15) for (const r of [0, 10, 90, 150, 400]) {
    const palm = [s[0] + r * Math.cos(g / 57.3), s[1] + r * Math.sin(g / 57.3)] as const
    const { e, w } = armTo(s, palm)
    expect([...e, ...w].every(Number.isFinite)).toBe(true)
    expect(dist(s, e)).toBeCloseTo(68, 0)
    expect(dist(e, w)).toBeCloseTo(66, 0)
    if (r === 90 || r === 150) expect(dist(w, palm)).toBeCloseTo(34, 0)
  }
})

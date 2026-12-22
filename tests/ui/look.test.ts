import { expect, test } from 'vitest'
import { legendLook, playerLook, topSlot } from '../../src/ui/figure/look'
import { figureSvg } from '../../src/ui/figure/rig'
import { PLAYERS } from '../../src/data/players'
import { SLOT_ORDER, type Build, type SlotId } from '../../src/engine/types'

const todos = (v: number, extra: Partial<Record<SlotId, number>> = {}) =>
  ({ ...Object.fromEntries(SLOT_ORDER.map(s => [s, v])), ...extra }) as Record<SlotId, number>

test('atributo mais alto; empate segue SLOT_ORDER', () => {
  expect(topSlot(todos(80))).toBe('three')
  expect(topSlot(todos(80, { rebounding: 81 }))).toBe('rebounding')
})

test('lenda: pose do atributo mais alto, época dela, sem número', () => {
  for (const p of PLAYERS) {
    const l = legendLook(p)
    expect(l.pose).toBe(topSlot(p.attrs))
    expect(l.era).toBe(p.era)
    expect(l.num).toBeUndefined()
    expect(l.side).toBe('you')
  }
})

test('mesma lenda, mesmo visual', () => {
  expect(PLAYERS.map(p => legendLook(p))).toEqual(PLAYERS.map(p => legendLook({ ...p })))
})

test('Modo GOAT não entrega o atributo', () => {
  expect(new Set(PLAYERS.map(p => legendLook(p, true).pose))).toEqual(new Set(['guard']))
  // o corpo grosso também entregaria o físico
  expect(new Set(PLAYERS.map(p => legendLook(p, true).bulk))).toEqual(new Set([1]))
})

test('variedade: pelo menos 150 visuais em 200 lendas', () => {
  expect(new Set(PLAYERS.map(p => JSON.stringify(legendLook(p)))).size).toBeGreaterThanOrEqual(150)
})

test('manga só de 2000 em diante', () => {
  const antigas = PLAYERS.filter(p => ['50s', '60s', '70s', '80s', '90s'].includes(p.era))
  expect(antigas.some(p => legendLook(p).sleeve)).toBe(false)
})

test('seu jogador: 2020, seu número, corpo pelo físico', () => {
  const b: Build = { attributes: todos(60, { passing: 90, physical: 99 }), picks: [], archetype: 'PG', overall: 70 }
  expect(playerLook(b, 23)).toMatchObject({ pose: 'physical', era: '2020s', side: 'you', num: 23, bulk: 1.15 })
  expect(playerLook(b, null).num).toBeUndefined()
})

test('toda lenda desenha', () => {
  for (const p of PLAYERS) expect(figureSvg(legendLook(p))).toContain('<path')
})

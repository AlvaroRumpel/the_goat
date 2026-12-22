import { expect, test } from 'vitest'
import { duelView, VH, VW } from '../../src/ui/minigames/defenseView'

const at = (attX: number, defX: number, attDist = 7.5) => duelView({ attX, defX, attDist })

test('esquerda no motor é esquerda na tela, para os dois', () => {
  expect(at(-1, 0).him.x).toBeLessThan(VW / 2)
  expect(at(1, 0).him.x).toBeGreaterThan(VW / 2)
  expect(at(0, -1).you.x).toBeLessThan(VW / 2)
})

test('alinhados no motor, alinhados na tela, em qualquer distância até a cesta', () => {
  for (const x of [-2.5, -0.4, 0, 2]) for (const d of [7.5, 5, 4, 2.5, 1.2]) {
    const v = at(x, x, d)
    expect(v.him.x).toBeCloseTo(v.you.x)
  }
})

test('passar por ele no meio da infiltração não o faz pular de lado', () => {
  expect(at(1, 0.99, 2).him.x).toBeCloseTo(at(1, 1.01, 2).him.x)
})

test('mais perto: maior e mais baixo; infiltrou: maior que você', () => {
  const longe = at(0, 0, 7.5).him, perto = at(0, 0, 4).him, passou = at(1, 0, 1.2)
  expect(perto.k).toBeGreaterThan(longe.k)
  expect(perto.y).toBeGreaterThan(longe.y)
  expect(passou.him.k).toBeGreaterThan(passou.you.k)
})

test('nos cantos da quadra o corpo ainda está na cena', () => {
  for (const x of [-2.5, 2.5]) for (const d of [7.5, 4, 1.2]) for (const p of Object.values(at(x, x, d))) {
    expect(p.x).toBeGreaterThan(40)
    expect(p.x).toBeLessThan(VW - 40)
    expect(p.y).toBeLessThanOrEqual(VH)
  }
})

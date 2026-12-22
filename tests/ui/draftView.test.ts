import { expect, test } from 'vitest'
import { PLAYERS, playerById } from '../../src/data/players'
import { draftAttrs, malusAmount, weakestSlot } from '../../src/engine/draft'
import { SLOT_ORDER, type Build, type DraftPick, type SlotId } from '../../src/engine/types'
import { archetypeView, draftTiles, nameSize } from '../../src/ui/draftView'

const [first] = PLAYERS

test('sem roubos: oito peças, nenhuma muda de valor, preço vem do motor', () => {
  const tiles = draftTiles(first, [])
  expect(tiles.map(t => t.slot)).toEqual([...SLOT_ORDER])
  for (const t of tiles) {
    expect(t.mine).toBe(false)
    expect(t.becomes).toBeNull()
    expect(t.value).toBe(first.attrs[t.slot])
    expect(t.price).toBe(malusAmount(t.value))
    expect(t.priceSlot).toBe(weakestSlot(first, t.slot))
  }
})

test('desconto já devido aparece na peça de rebote, com piso 40', () => {
  // quem tem rebote como ponto fraco cobra no rebote
  const thief = PLAYERS.find(p => weakestSlot(p, 'three') === 'rebounding')!
  const picks: DraftPick[] = [{ playerId: thief.id, slot: 'three' }]
  const owed = draftAttrs(picks).pending.rebounding
  expect(owed).toBeGreaterThan(0)
  const strong = PLAYERS.find(p => p.attrs.rebounding >= 60)!
  const tile = draftTiles(strong, picks).find(t => t.slot === 'rebounding')!
  expect(tile.becomes).toBe(tile.value - owed)

  const low = { ...strong, attrs: { ...strong.attrs, rebounding: 40 } }
  expect(draftTiles(low, picks).find(t => t.slot === 'rebounding')!.becomes).toBeNull()
  const almost = { ...strong, attrs: { ...strong.attrs, rebounding: 41 } }
  expect(draftTiles(almost, picks).find(t => t.slot === 'rebounding')!.becomes).toBe(40)
})

test('peça roubada mostra o valor que ficou comigo', () => {
  const picks: DraftPick[] = [{ playerId: first.id, slot: 'passing' }]
  const tile = draftTiles(PLAYERS[1], picks).find(t => t.slot === 'passing')!
  expect(tile.mine).toBe(true)
  expect(tile.becomes).toBeNull()
  expect(tile.value).toBe(draftAttrs(picks).owned.passing)
})

const build = (values: number[]): Build => ({
  attributes: Object.fromEntries(SLOT_ORDER.map((s, i) => [s, values[i]])) as Record<SlotId, number>,
  picks: SLOT_ORDER.map((slot, i) => ({ slot, playerId: PLAYERS[i].id })),
  archetype: 'SG', overall: 80,
})

test('arquétipo: três melhores, empate na ordem dos atributos, com a lenda de origem', () => {
  const v = archetypeView(build([90, 95, 90, 95, 80, 70, 71, 72]))
  expect(v.best.map(b => b.slot)).toEqual([SLOT_ORDER[1], SLOT_ORDER[3], SLOT_ORDER[0]])
  expect(v.best[0]).toEqual({ slot: SLOT_ORDER[1], value: 95, from: playerById(PLAYERS[1].id).name })
  expect(v.price).toEqual([])
  expect(v.more).toBe(0)
})

test('arquétipo: o preço cita os dois menores abaixo de 70 e conta o resto', () => {
  const v = archetypeView(build([69, 95, 50, 95, 62, 70, 41, 72]))
  expect(v.price.map(p => p.value)).toEqual([41, 50])
  expect(v.more).toBe(2)
  expect(archetypeView(build([57, 95, 90, 95, 82, 70, 81, 72]))).toMatchObject({ price: [{ value: 57 }], more: 0 })
})

test('nome em spray: cresce até 64, nunca passa da largura, quebra linha antes de ficar abaixo de 28', () => {
  expect(nameSize('Bird', 316)).toBe(64)
  for (const p of PLAYERS) for (const word of p.name.split(' ')) expect(nameSize(word, 316), word).toBeGreaterThanOrEqual(28)
})

import { expect, test } from 'vitest'
import { wallMarks } from '../../src/ui/seasonView'

const jogo = (gameIndex: number, won: boolean) => ({ gameIndex, won, opponentTeamId: 'bos', ourScore: 100, oppScore: 99, playerPts: 10 })
const slot = (gameIndex: number) => ({ gameIndex, opponentTeamId: 'bos' })
const cal = { ticker: [jogo(1, true), { ...jogo(2, false), keyGame: 'rivalry' }, jogo(3, true)], slots: [slot(2), slot(5)], nextSlot: 1 } as never

test('a parede tem uma marca por jogo da temporada', () => {
  const m = wallMarks(cal)
  expect(m).toHaveLength(82)
  expect(m.slice(0, 6)).toEqual(['win', 'loss key', 'win', '', 'next', ''])
})

test('jogo ainda escondido pela animação não entrega o resultado', () => {
  expect(wallMarks(cal, 2).slice(0, 5)).toEqual(['win', '', '', '', 'next'])
})

test('sem jogo-chave pela frente, nada fica marcado como próximo', () => {
  expect(wallMarks({ ticker: [], slots: [slot(2)], nextSlot: 1 } as never)).not.toContain('next')
})

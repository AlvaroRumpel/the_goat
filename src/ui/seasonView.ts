import type { SeasonCalendar } from '../state'

/** Uma marca por jogo da temporada regular: 'win' ou 'loss' (com ' key' se foi jogo-chave), 'next' no próximo jogo-chave, '' no que falta. */
export function wallMarks(cal: Pick<SeasonCalendar, 'ticker' | 'slots' | 'nextSlot'>, hidden = 0): string[] {
  const marks = Array<string>(82).fill('')
  for (const g of cal.ticker.slice(0, cal.ticker.length - hidden)) marks[g.gameIndex - 1] = (g.won ? 'win' : 'loss') + (g.keyGame ? ' key' : '')
  const next = cal.slots[cal.nextSlot]
  if (next) marks[next.gameIndex - 1] = 'next'
  return marks
}

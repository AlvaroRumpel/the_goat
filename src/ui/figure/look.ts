import { SLOT_ORDER, type Build, type Player, type SlotId } from '../../engine/types'
import type { FigureSpec } from './rig'

export const topSlot = (attrs: Record<SlotId, number>): SlotId =>
  SLOT_ORDER.reduce((best, s) => (attrs[s] > attrs[best] ? s : best))

const bulkOf = (physical: number) => Math.round((0.9 + ((physical - 40) / 59) * 0.25) * 100) / 100

const MODERN = ['2000s', '2010s', '2020s']

/** Visual de uma lenda: sempre o mesmo para o mesmo id. `hidden` (Modo GOAT) esconde o que entregaria os atributos. */
export function legendLook(p: Player, hidden = false): FigureSpec {
  let h = 7
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  h = (h ^ (h >>> 13)) >>> 0
  const bit = (n: number) => ((h >>> n) & 1) === 1
  return {
    pose: hidden ? 'guard' : topSlot(p.attrs),
    era: p.era,
    side: 'you',
    bulk: hidden ? 1 : bulkOf(p.attrs.physical),
    hair: (h % 3) as 0 | 1 | 2,
    flip: bit(3),
    band: bit(4) && bit(5),
    wrist: bit(6),
    sleeve: MODERN.includes(p.era) && bit(7),
    ball: true,
  }
}

export function playerLook(b: Pick<Build, 'attributes'>, num: number | null): FigureSpec {
  return {
    pose: topSlot(b.attributes), era: '2020s', side: 'you', num: num ?? undefined,
    bulk: bulkOf(b.attributes.physical), sleeve: true, wrist: true, ball: true,
  }
}

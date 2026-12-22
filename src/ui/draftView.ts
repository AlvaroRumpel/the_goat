import { draftAttrs, malusAmount, weakestSlot } from '../engine/draft'
import { playerById } from '../data/players'
import { SLOT_ORDER, type Build, type DraftPick, type Player, type SlotId } from '../engine/types'

// Contas de exibição do draft e do arquétipo. Puro; a regra continua em engine/draft.ts.

export interface Tile { slot: SlotId; mine: boolean; value: number; becomes: number | null; priceSlot: SlotId; price: number }

export function draftTiles(player: Player, picks: DraftPick[]): Tile[] {
  const { owned, pending } = draftAttrs(picks)
  return SLOT_ORDER.map(slot => {
    const own = owned[slot]
    const value = own ?? player.attrs[slot]
    const after = Math.max(40, value - pending[slot])
    return {
      slot, mine: own !== undefined, value, becomes: after === value ? null : after,
      priceSlot: weakestSlot(player, slot), price: malusAmount(player.attrs[slot]),
    }
  })
}

export interface ArchetypeView { best: { slot: SlotId; value: number; from: string }[]; price: { slot: SlotId; value: number }[]; more: number }

export function archetypeView(build: Build): ArchetypeView {
  // sort é estável: empate fica na ordem de SLOT_ORDER
  const all = SLOT_ORDER.map(slot => ({ slot, value: build.attributes[slot] }))
  const low = all.filter(a => a.value < 70).sort((a, b) => a.value - b.value)
  return {
    best: [...all].sort((a, b) => b.value - a.value).slice(0, 3)
      .map(a => ({ ...a, from: playerById(build.picks.find(p => p.slot === a.slot)!.playerId).name })),
    price: low.slice(0, 2),
    more: Math.max(0, low.length - 2),
  }
}

/** Tamanho do spray para o texto caber em `width`. No mínimo 28 px: daí para baixo a linha quebra. */
export const nameSize = (text: string, width: number, max = 64) =>
  Math.max(28, Math.min(max, Math.floor((width / text.length) * 1.36)))

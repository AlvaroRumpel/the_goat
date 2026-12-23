import type { DuelState } from '../../engine/minigames/defense'

// Câmera da MURALHA: atrás de você, olhando para ele. Puro: metros do motor → cena 390×400.
// Os dois usam a MESMA escala em x (sem perspectiva lateral) de propósito: alinhado na tela é
// exatamente `inFront` no motor. Só tamanho e altura contam a distância.

export const VW = 390, VH = 400
const PX = 54                                   // unidades por metro; ±2,5 m cabe
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export interface Spot { x: number; y: number; k: number }   // pés em (x, y); k = escala do boneco

export function duelView(s: Pick<DuelState, 'attX' | 'defX' | 'attDist'>): { him: Spot; you: Spot } {
  const near = clamp01((7.5 - s.attDist) / 3.5)             // 7,5 m → 4 m: ele vem vindo
  const past = clamp01((4 - s.attDist) / 2.8)               // 4 m → 1,2 m: passou por você
  return {
    him: { x: VW / 2 + s.attX * PX, y: 272 + 44 * near + 80 * past, k: 0.36 + 0.1 * near + 0.16 * past },
    you: { x: VW / 2 + s.defX * PX, y: 392, k: 0.52 },
  }
}

/** A mesma posse vista por trás de quem ATACA (`him`): no replay do duelo você também é o da frente.
 *  O x não espelha: esquerda na montagem continua esquerda aqui. */
export function attackView(s: Pick<DuelState, 'attX' | 'defX' | 'attDist'>): { him: Spot; you: Spot } {
  const v = duelView(s), near = clamp01((7.5 - s.attDist) / 3.5), past = clamp01((4 - s.attDist) / 2.8)
  return {
    him: { x: v.him.x, y: 392 - 108 * past, k: 0.52 - 0.14 * past },
    you: { x: v.you.x, y: 272 + 44 * near, k: 0.36 + 0.1 * near },
  }
}

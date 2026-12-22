import type { JSX } from 'react'
import { COURT } from '../../engine/minigames/playbook'

// Meia-quadra da prancheta vista de cima (linhas de giz).
// Elementos constantes: React pula o subtree no re-render de 20Hz.
export const S = 100                                  // metros → unidades do viewBox
export const W = COURT.w * S, D = COURT.d * S         // 1524 × 1400
export const BASKET = { x: COURT.basket.x * S, y: COURT.basket.y * S }
const PAINT = { x: (COURT.basket.x - COURT.paintW / 2) * S, w: COURT.paintW * S, h: COURT.paintD * S }
const ARC_PATH = `M ${COURT.cornerX * S} 0 V ${COURT.cornerY * S} A ${COURT.arc * S} ${COURT.arc * S} 0 0 0 ${(COURT.w - COURT.cornerX) * S} ${COURT.cornerY * S} V 0`

export const COURT_LAYERS: JSX.Element = (
  <g className="mg-pb__lines">
    <line x1={-W} y1={4} x2={2 * W} y2={4} />
    <rect x={PAINT.x} y={0} width={PAINT.w} height={PAINT.h} />
    <circle cx={BASKET.x} cy={PAINT.h} r={180} />
    <path d={ARC_PATH} />
    <line x1={BASKET.x - 90} y1={BASKET.y - 37.5} x2={BASKET.x + 90} y2={BASKET.y - 37.5} />
    <circle cx={BASKET.x} cy={BASKET.y} r={22.5} className="mg-pb__rim" />
  </g>
)

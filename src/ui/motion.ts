// Chave das animações decorativas. Fora do save: sobrevive a "Nova carreira". Ligada por
// padrão para todos, mesmo com prefers-reduced-motion (o Windows do dono reporta reduce).
// Não alcança useMotion.ts nem usePlayReveal.ts: contagens e ritmo do jogo são conteúdo.
const KEY = 'thegoat:motion'
export const MOTION_EVENT = 'thegoat:motion'

export function motionOn(): boolean {
  try { return localStorage.getItem(KEY) !== '0' } catch { return true }
}

function apply(on: boolean) {
  document.documentElement.dataset.motion = on ? 'on' : 'off'
  window.dispatchEvent(new Event(MOTION_EVENT))
}

export const applyMotion = () => apply(motionOn())

export function setMotion(on: boolean) {
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* bloqueado: vale só nesta visita */ }
  apply(on)
}

/** O que está valendo na página agora (o CSS lê o mesmo atributo). */
export const motionActive = () => document.documentElement.dataset.motion !== 'off'

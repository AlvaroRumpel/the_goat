import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { applyMotion, motionOn, setMotion } from '../../src/ui/motion'

let guardado: Record<string, string>
const raiz = { dataset: {} as Record<string, string> }

beforeEach(() => {
  guardado = {}
  raiz.dataset = {}
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => { guardado[k] = v } })
  vi.stubGlobal('document', { documentElement: raiz })
  vi.stubGlobal('window', new EventTarget())
})
afterEach(() => vi.unstubAllGlobals())

test('ligada por padrão', () => {
  expect(motionOn()).toBe(true)
  applyMotion()
  expect(raiz.dataset.motion).toBe('on')
})

test('desligar grava e vale na próxima visita', () => {
  setMotion(false)
  expect(guardado['thegoat:motion']).toBe('0')
  expect(raiz.dataset.motion).toBe('off')
  expect(motionOn()).toBe(false)
})

test('armazenamento bloqueado: abre ligada e o botão ainda funciona', () => {
  const recusa = () => { throw new Error('SecurityError') }
  vi.stubGlobal('localStorage', { getItem: recusa, setItem: recusa })
  expect(motionOn()).toBe(true)
  setMotion(false)
  expect(raiz.dataset.motion).toBe('off')
})

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { MOTION_EVENT, motionActive } from '../motion'

export interface DustHandle { burst: (fx: number, fy: number, n?: number) => void }  // posição em fração (0 a 1) da área

interface Grain { x: number; y: number; vx: number; vy: number; g: number; s: number; life: number; fade: number; lamp: boolean }

const MAX = 60, IDLE = 14

/** Poeira de giz. Preenche o pai (que precisa ser posicionado) e nunca recebe toque. */
export function Dust({ idle = false, ref }: { idle?: boolean; ref?: Ref<DustHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const grains = useRef<Grain[]>([])
  const wake = useRef(() => {})

  useImperativeHandle(ref, () => ({
    burst(fx, fy, n = 40) {
      const c = canvas.current
      if (!c || !motionActive()) return
      const x = c.clientWidth * fx, y = c.clientHeight * fy
      const room = Math.min(n, MAX - grains.current.length)
      for (let i = 0; i < room; i++) {
        const a = Math.random() * 6.28, v = 6 * (0.25 + Math.random())
        // fade: some em até 1,2s (72 quadros de 16,7ms)
        grains.current.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, g: 0.22, s: 1.5 + Math.random() * 5, life: 1, fade: 0.014 + Math.random() * 0.016, lamp: i % 3 === 0 })
      }
      wake.current()
    },
  }), [])

  useEffect(() => {
    const c = canvas.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    let raf = 0, last = 0, next = 0
    const cs = getComputedStyle(c)
    const chalk = cs.color, lamp = cs.getPropertyValue('--lamp')
    const awake = () => motionActive() && !document.hidden && (idle || grains.current.length > 0)

    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(3, last ? (now - last) / 16.7 : 1)
      last = now
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1)
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      if (idle && now > next && grains.current.length < IDLE) {
        next = now + 350
        grains.current.push({ x: Math.random() * w, y: h * (0.4 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 0.5, vy: -0.2 - Math.random() * 0.4, g: 0, s: 1.5 + Math.random() * 2.5, life: 1, fade: 0.005, lamp: true })
      }
      grains.current = grains.current.filter(p => p.life > 0 && p.y < h + 10)
      for (const p of grains.current) {
        const drag = p.g ? 0.965 ** dt : 1
        p.vx *= drag; p.vy = p.vy * drag + p.g * dt
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.fade * dt
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2.2)) * (p.g ? 1 : 0.6)
        ctx.fillStyle = p.lamp ? lamp : chalk
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s / 2, 0, 6.29); ctx.fill()
      }
      if (awake()) raf = requestAnimationFrame(frame)
      else last = 0
    }
    wake.current = () => { if (!raf && awake()) raf = requestAnimationFrame(frame) }
    const onChange = () => {
      if (!motionActive()) { cancelAnimationFrame(raf); raf = 0; last = 0; grains.current = []; ctx.clearRect(0, 0, c.width, c.height) }
      wake.current()
    }
    onChange()
    window.addEventListener(MOTION_EVENT, onChange)
    document.addEventListener('visibilitychange', onChange)
    return () => {
      cancelAnimationFrame(raf)
      wake.current = () => {}
      window.removeEventListener(MOTION_EVENT, onChange)
      document.removeEventListener('visibilitychange', onChange)
    }
  }, [idle])

  return <canvas ref={canvas} className="dust" aria-hidden="true" />
}

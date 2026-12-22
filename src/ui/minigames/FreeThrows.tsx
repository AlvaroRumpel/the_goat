import { useEffect, useMemo, useRef, useState } from 'react'
import type { Build } from '../../engine/types'
import type { Lang } from '../../i18n'
import { t } from '../../i18n'
import { ballPath, freeThrowQuality, idealSpeed, rad, RIM_H, simulateShot, SPIN, type ShotScene } from '../../engine/minigames/shot'
import { Dust, type DustHandle } from '../components/Dust'
import { Ball, Floor, fracIn, H, HAND_X, Hoop, M, py, Shooter } from './shotScene'

// LANCES LIVRES (spec B): dois toques em ARREMESSAR, cada um anima a bola (arco ideal, passa
// pela rede, quica); quality = skill(três) sem defensor. Sem medidor, sem timing. Usado pela
// prancheta na falta puxada.

const X0 = 1.2 * M, W = X0 + 5.8 * M
const px = (xm: number) => X0 + xm * M
const FT_D = 4.57, FT_H = 2.05 // linha do lance livre; altura de saída parada
const PATH_HZ = 60
// cena sem defensor (reach −1 = mão nunca no caminho); `who` só precisa de `reach` aqui
const FT_SCENE = { d: FT_D, releaseH: FT_H, gap: 0, who: { reach: -1 }, kind: 'mid', optionId: 'mgMid' } as ShotScene
const HAND = { x: 0, y: FT_H }, FOLLOW = { x: 0.2, y: FT_H + 0.45 }
const FT_FULL = ballPath(FT_SCENE, simulateShot(FT_SCENE, { angle: rad(55), speed: idealSpeed(rad(55), FT_D, FT_H), spin: SPIN }), true, PATH_HZ)
const FT_PATH = FT_FULL.slice(0, FT_FULL.findIndex(p => p.y < RIM_H - 0.6 && Math.abs(p.x - FT_D) < 0.4) + PATH_HZ / 2)   // até 0.5 s depois da rede (perto do aro: a saída é mais baixa que a rede)
const FT_IN = FT_PATH.findIndex(p => p.y < RIM_H && Math.abs(p.x - FT_D) < 0.3) / PATH_HZ * 1000
export const FLIGHT_MS = FT_PATH.length / PATH_HZ * 1000

export function FreeThrows({ lang, build, age, number, onDone }: { lang: Lang; build: Build; age: number; number: number | null; onDone(q: number): void }) {
  const q = useMemo(() => freeThrowQuality(build, age), [build, age])
  const [shot, setShot] = useState(0)                      // 0..2 lances soltos
  const [flying, setFlying] = useState(false)
  const [, setFrame] = useState(0)
  const t0 = useRef(0), now = useRef(0)
  const sent = useRef(false)
  const stage = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), dust = useRef<DustHandle>(null)

  useEffect(() => {
    if (!flying) return
    let raf = 0
    const loop = (ts: number) => {
      now.current = ts
      if (ts - t0.current >= FLIGHT_MS) {
        setFlying(false)
        if (shot >= 2 && !sent.current) { sent.current = true; onDone(q) }
        return
      }
      setFrame(f => f + 1); raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying])

  const tap = () => { if (flying || shot >= 2) return; setShot(s => s + 1); t0.current = performance.now(); now.current = t0.current; setFlying(true) }
  const ball = flying ? FT_PATH[Math.min(FT_PATH.length - 1, Math.floor((now.current - t0.current) / 1000 * PATH_HZ))] : { x: 0, y: FT_H, r: 0 }

  const hit = flying && now.current - t0.current >= FT_IN
  useEffect(() => { if (hit) dust.current?.burst(...fracIn(svg.current, stage.current, px(FT_D), py(RIM_H - 0.3)), 30) }, [hit])

  return (
    <div className="mg mg-shot mg-ft">
      <div className="mg-head"><h2 className="mg-title mg-title--long">{t(lang, 'mg.ft.title')}</h2></div>
      <div className="mg-sh-stage" ref={stage}>
        <svg ref={svg} className="mg-sh-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <Floor w={W} />
          <Hoop x={px(FT_D)} hit={hit} />
          <Shooter x={px(-HAND_X)} ball={flying ? FOLLOW : HAND} releaseH={FT_H} num={number} />
          <Ball x={px(ball.x)} y={py(ball.y)} r={ball.r} />
        </svg>
        <Dust ref={dust} />
      </div>
      <div className="mg-ft__bar">
        <div className="mg-card mg-sh-bar">
          <span>{t(lang, 'mg.ft.n', { n: Math.max(1, shot + (flying || shot >= 2 ? 0 : 1)) })}</span>
          <span>{t(lang, 'mg.shot.skill')} <b>{Math.round(q * 100)}%</b></span>
        </div>
        <button type="button" className="mg-btn mg-btn--red" disabled={flying || shot >= 2} onClick={tap}>{t(lang, 'mg.shoot')}</button>
      </div>
    </div>
  )
}

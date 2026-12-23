import { expect, test } from 'vitest'
import { idealSpeed, rad, simulateShot, type Launch, type ShotScene } from '../src/engine/minigames/shot'
import { aim, BALLS, madeIt, shotScenes } from '../src/engine/duelo/shots'
import { playTeams } from '../src/engine/duelo/rules'

const duelShot = (s: ShotScene, l: Launch) => { const flight = simulateShot(s, l); return { flight, made: madeIt(flight) } }

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 1)
const angles = [50, 55, 60, 65, 70]

test('as cinco bolas são as mesmas para os dois, cada vez mais longe; só a segunda rodada tem marcador', () => {
  for (const seed of seeds) for (const round of [0, 1]) {
    const s = shotScenes(seed, round)
    expect(shotScenes(seed, round)).toEqual(s)
    expect(s).toHaveLength(BALLS)
    expect(s.every((x, i) => i === 0 || x.d > s[i - 1].d)).toBe(true)
    expect(s.every(x => (x.who.reach > 0) === (round === 1))).toBe(true)
    expect(s.at(-1)!.kind).toBe('three')
  }
  expect(shotScenes(1, 0)).not.toEqual(shotScenes(2, 0))
})

test('toda bola tem jeito de cair, com folga para a mão', () => {
  for (const seed of seeds) for (const round of [0, 1]) for (const s of shotScenes(seed, round)) {
    const good = angles.filter(a => [0.98, 1, 1.02].every(k => duelShot(s, { angle: rad(a), speed: idealSpeed(rad(a), s.d, s.releaseH) * k }).made))
    expect(good.length, `d=${s.d} gap=${s.gap}`).toBeGreaterThan(0)
  }
})

test('mirou longe, reto ou na mão do marcador: não cai', () => {
  const [free] = shotScenes(5, 0).slice(-1), marked = shotScenes(5, 1)[2], v = idealSpeed(rad(55), free.d, free.releaseH)
  expect(duelShot(free, { angle: rad(55), speed: v }).made).toBe(true)
  expect(duelShot(free, { angle: rad(55), speed: v * 1.1 }).made).toBe(false)
  expect(duelShot(free, { angle: rad(55), speed: v * 0.9 }).made).toBe(false)
  expect(duelShot(marked, { angle: rad(20), speed: 12 })).toMatchObject({ made: false, flight: { fate: 'blocked' } })
})

test('o puxão do duelo é mais comprido que o do jogo solo, para o dedo acertar', () => {
  expect(aim(-2, -2)!.speed).toBeCloseTo(2 * Math.SQRT2 * 2.2)
  expect(aim(0.05, 0)).toBeNull()
})

test('jogada: dois times diferentes, os mesmos para os dois jogadores', () => {
  for (const seed of seeds) { const [us, them] = playTeams(seed); expect(us).not.toBe(them); expect(playTeams(seed)).toEqual([us, them]) }
})

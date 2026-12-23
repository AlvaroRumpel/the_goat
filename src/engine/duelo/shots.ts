// Rodadas de arremesso do duelo: cinco bolas iguais para os dois, resolvidas só pela mira.
// Mexeu em cena ou tolerância: suba DUEL_VER (rules.ts).
import { createRng } from '../rng'
import type { OppPlayer } from '../minigames/common'
import { ARC, entryFactor, FINISH_D, launchFromPull, PULL_GAIN, skillOf, SPIN, type Flight, type Launch, type ShotKind, type ShotScene } from '../minigames/shot'
import type { Build } from '../types'
import type { Attrs } from './clash'

export const BALLS = 5, ROUNDS = 2
const SPOTS = [[1.5, 3, 4.5, 6, 7.4], [2.8, 4, 5.2, 6.4, 7.4]]      // rodada livre e rodada marcada, em metros
const GAIN = 2.2                    // m/s por metro puxado: quase metade do solo, que ali tem o sorteio para perdoar
const REACH = 2.7, ROOM = 0.35      // mão do marcador; quanto a bola pode passar do centro do aro e ainda cair
const FLAT = 0.3                    // entrada mais rasa que isto bate no aro

export function shotScenes(seed: number, round: number): ShotScene[] {
  const rng = createRng((seed ^ (0x73686f74 + round)) >>> 0)
  return SPOTS[round].map(base => {
    const d = base + rng.next() * 0.5, gap = 1 + rng.next() * 0.5, releaseH = 2 + rng.next() * 0.3
    const kind: ShotKind = d < FINISH_D ? 'layup' : d < ARC ? 'mid' : 'three'
    const who = { reach: round === 1 ? REACH : -1 } as OppPlayer      // sem marcador = nada no caminho
    return { d, releaseH, gap, who, kind, optionId: '' }
  })
}

/** (dx, dy) em metros da quadra, como no solo. */
export const aim = (dx: number, dy: number): Launch | null => {
  const l = launchFromPull(dx * GAIN / PULL_GAIN, dy * GAIN / PULL_GAIN)
  return l && { ...l, spin: SPIN }
}

export const madeIt = (f: Flight): boolean => f.fate !== 'blocked' && Math.abs(f.err) <= ROOM && entryFactor(f.entry) >= FLAT

/** Tamanho da guia da mira, 0.25 a 1: é só nela que o atributo entra. Mesma idade cheia do embate. */
export const guideOf = (attrs: Attrs, kind: ShotKind): number => skillOf({ attributes: attrs } as Build, 26, kind)

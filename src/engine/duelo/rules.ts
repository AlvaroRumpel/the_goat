// Regras do duelo fora do embate (spec 2026-12-22-duelo-1v1, §3 a §5.5).
import { TEAMS } from '../../data/teams'
import { createRng } from '../rng'
import type { Award, Offer, PlayoffRun, Team, TeamProfile } from '../types'

/** Sobe quando motor ou dados mudarem o resultado de um duelo (tests/duelo-run.test.ts cobra). */
export const DUEL_VER = 2
export const DUEL_AGE = 22, SEASONS = 3, POSSESSIONS = 3
export type SideNo = 0 | 1

export interface NoteInput { ppg: number; apg: number; rpg: number; wins: number; run: PlayoffRun; awards: Award[] }
const RUNS: PlayoffRun[] = ['missed', 'r1', 'semi', 'conf', 'finals', 'champion']
/** Quem foi melhor na temporada. Só existe no duelo; constantes medidas em 2026-12-22 (§4). */
export const seasonNote = (s: NoteInput): number =>
  s.ppg + s.apg + 2 * s.rpg + (s.wins / 82 - 0.5) * 75 + 4 * RUNS.indexOf(s.run) +
  s.awards.filter(a => a !== 'roy' && a !== 'ring').length

export function leadOf(a: number[], b: number[]): [number, number] {
  return [a.filter((x, i) => x > b[i]).length, b.filter((x, i) => x > a[i]).length]
}

export interface FinalScore { a: number; b: number; winner: SideNo | null; by: 'points' | 'seasons' | 'notes' | 'draw' }
export function finalScore(notesA: number[], notesB: number[], ptsA: number, ptsB: number): FinalScore {
  const [la, lb] = leadOf(notesA, notesB), a = la + ptsA, b = lb + ptsB
  const sum = (x: number[]) => x.reduce((n, v) => n + v, 0)
  const won = (d: number, by: FinalScore['by']): FinalScore | null => (d ? { a, b, winner: d > 0 ? 0 : 1, by } : null)
  return won(a - b, 'points') ?? won(la - lb, 'seasons') ?? won(sum(notesA) - sum(notesB), 'notes') ?? { a, b, winner: null, by: 'draw' }
}

/** Seed das temporadas de cada lado; a do duelo vale para as cartas e o embate. */
export const sideSeed = (seed: number, side: SideNo): number =>
  Math.imul(seed ^ 0x9e3779b9, side ? 0x85ebca6b : 0xc2b2ae35) >>> 1

/** Na jogada de tática os dois comandam o mesmo time, contra o mesmo time. */
export function playTeams(seed: number): [string, string] {
  const rng = createRng((seed ^ 0x706c6179) >>> 0), us = rng.pick(TEAMS).id
  return [us, rng.pick(TEAMS.filter(t => t.id !== us)).id]
}

// os mesmos cortes de makeOffers (engine/offers.ts) antes da primeira temporada
const POOLS: [TeamProfile, (t: Team) => boolean][] = [
  ['contender', t => t.strength >= 74], ['rebuild', t => t.strength <= 64], ['bigmarket', t => t.bigMarket],
]
/** Três ofertas por lado, sem time em comum entre os dois. */
export function duelOffers(seed: number, side: SideNo): Offer[] {
  const rng = createRng((seed ^ 0x6f666572) >>> 0), used = new Set<string>()
  return POOLS.map(([profile, fits]) => {
    const two = [0, 1].map(() => {
      const id = rng.pick(TEAMS.filter(t => fits(t) && !used.has(t.id))).id
      used.add(id)
      return id
    })
    return { teamId: two[side], profile }
  })
}

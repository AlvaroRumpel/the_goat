import { createRng } from '../../src/engine/rng'
import { defaultOption } from '../../src/engine/moments'
import { makeOffers } from '../../src/engine/offers'
import { computeVerdict } from '../../src/engine/verdict'
import { initGrowth } from '../../src/engine/growth'
import { initLeague } from '../../src/data/league'
import { PLAYERS, playerById } from '../../src/data/players'
import { gameReducer, initialState } from '../../src/state'
import type { Action, GameState } from '../../src/state'
import { SLOT_ORDER, type Build, type Focus, type Rng, type SlotId, type Tier } from '../../src/engine/types'
import { beginCareer } from './career'

// Harness DIRIGIDO PELO REDUCER (src/state.ts): nada é replicado aqui. Cada temporada
// é a mesma sequência de dispatches que a UI faz — PLAY_SEASON → jogos-chave →
// [tradeDecision] → playoffs jogo a jogo → ADVANCE. Antes da Task 8 o harness chamava
// simBracket direto, calibrando um caminho que quem classifica nunca percorre.

export type Policy = 'auto' | 'bold'

function flatBuild(overall: number): Build {
  const attrs = Object.fromEntries(SLOT_ORDER.map(s => [s, overall])) as Record<SlotId, number>
  return { attributes: attrs, picks: [], archetype: 'SF', overall }
}

function countedRng(seed: number): { rng: Rng; calls: () => number } {
  const inner = createRng(seed)
  let n = 0
  const next = () => { n++; return inner.next() }
  return {
    rng: {
      next,
      int: (min, max) => min + Math.floor(next() * (max - min + 1)),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      chance: (p) => next() < p,
    },
    calls: () => n,
  }
}

// Equivalente a CONFIRM_BUILD + CHOOSE_OFFER, mas com a build injetada: a calibração
// varre overall, não o draft. Consome as mesmas calls que makeOffers no reducer.
export function flatStart(overall: number, seed: number): GameState {
  const build = flatBuild(overall)
  const { rng, calls } = countedRng(seed)
  const offers = makeOffers(rng)
  return {
    ...initialState(), seed, rngCalls: calls(), build, growth: initGrowth(build, 19), league: initLeague(),
    age: 19, offers, currentOffer: offers[0], contractYearsLeft: 4, phase: 'preseason',
  }
}

// Draft como um jogador atento: rouba o atributo em que a lenda mais supera a média do jogo
// e gasta um sorteio extra quando a carta não oferece nada de 84+. Mediana de overall 82,
// a mesma dos drafts reais (PostHog, 2026-12: mediana 82, máximo 89).
const SLOT_MEAN = Object.fromEntries(
  SLOT_ORDER.map(s => [s, PLAYERS.reduce((n, p) => n + p.attrs[s], 0) / PLAYERS.length]),
) as Record<SlotId, number>

export function draftedStart(seed: number): GameState {
  let s = beginCareer({ seed })
  while (s.phase === 'attrDraft') {
    const { attrs } = playerById(s.currentPlayerId!)
    const open = SLOT_ORDER.filter(slot => !s.picks.some(p => p.slot === slot))
    const slot = open.reduce((a, b) => (attrs[b] - SLOT_MEAN[b] > attrs[a] - SLOT_MEAN[a] ? b : a))
    s = attrs[slot] < 84 && s.rerollsLeft > 0
      ? gameReducer(s, { type: 'DRAFT_REROLL' })
      : gameReducer(s, { type: 'DRAFT_STEAL', slot })
  }
  s = gameReducer(s, { type: 'CONFIRM_BUILD' })
  return gameReducer(s, { type: 'CHOOSE_OFFER', offer: s.offers[0] })
}

// auto = sempre a opção segura (idêntico a SKIP_GAME); bold = sempre a opção ousada.
function gameAction(s: GameState, policy: Policy): Action {
  if (policy === 'auto') return { type: 'SKIP_GAME' }
  const m = s.pendingGame!.moments[s.pendingGame!.momentIndex]
  const option = m.options.find(o => o.risk === 'bold') ?? defaultOption(m)
  return { type: 'DECIDE_MOMENT', optionId: option.id }
}

function playSeason(s: GameState, policy: Policy, focus: Focus): GameState {
  s = gameReducer(s, { type: 'PLAY_SEASON', focus })
  let guard = 0
  while (s.phase !== 'seasonResult' && guard++ < 400) {
    if (s.phase === 'eventDecision') s = gameReducer(s, { type: 'EVENT_DECISION', choice: 'b' })
    else if (s.phase === 'tradeDecision') s = gameReducer(s, { type: 'TRADE_DECISION', accept: false })
    else if (s.phase === 'seasonAdvance') s = gameReducer(s, { type: 'TAKE_NEXT_GAME' })
    else if (s.phase === 'gameResult') s = gameReducer(s, { type: 'CONTINUE' })
    else if (s.pendingGame) s = gameReducer(s, gameAction(s, policy))
    else if (s.phase === 'playoffGame') s = gameReducer(s, { type: 'ADVANCE_GAME' })
    else break
  }
  return s
}

// política fixa do spec: até os 40, um foco só, sem trades, 1ª oferta na free agency.
export function simCareer(start: GameState, policy: Policy, focus: Focus) {
  let s = start
  let guard = 0
  while (s.phase !== 'verdict' && guard++ < 60) {
    if (s.phase === 'preseason') s = playSeason(s, policy, focus)
    else if (s.phase === 'seasonResult') s = gameReducer(s, { type: 'ADVANCE' })
    else if (s.phase === 'freeAgency') s = gameReducer(s, { type: 'CHOOSE_OFFER', offer: s.offers[0] })
    else if (s.phase === 'retireDecision') s = gameReducer(s, { type: 'RETIRE_DECISION', retire: false })
    else break
  }
  if (s.phase !== 'verdict') throw new Error('simCareer truncado: guard de 60 iterações estourou')
  const seasons = s.career.seasons
  const peakSeasons = seasons.filter(x => x.age >= 26 && x.age <= 29)
  const avg = (f: (x: typeof seasons[number]) => number) =>
    peakSeasons.length ? peakSeasons.reduce((n, x) => n + f(x), 0) / peakSeasons.length : 0
  const verdict = computeVerdict(s.career)
  return {
    verdict,
    peak: { ppg: avg(x => x.ppg), rpg: avg(x => x.rpg), apg: avg(x => x.apg) },
    hadAllstar: seasons.some(x => x.awards.includes('allstar')),
    hadDpoy: seasons.some(x => x.awards.includes('dpoy')),
    hadRoy: seasons.some(x => x.awards.includes('roy')),
    iconicCount: seasons.reduce((n, x) => n + (x.iconicMoments?.length ?? 0), 0),
    titleRate: seasons.filter(x => x.seed !== null).length
      ? seasons.filter(x => x.wonTitle).length / seasons.filter(x => x.seed !== null).length
      : 0,
  }
}

// N=200 é o tamanho do baseline (docs/superpowers/plans/2026-07-28-calibracao-baseline-liga.md).
// A trava do dono goatRate(99) < 0.02 precisa de mais resolução: em N=200 o statistic
// anda de 0.005 em 0.005 e mesmo o engine pré-Task-8 (taxa real 0.0133) reprova em ~1/3
// dos blocos de seed. O teste do 99 roda com N maior — mesma trava, medida melhor.
export const N_GOAT = 600

export function distribution(overall: number, policy: Policy = 'auto', N = 200, focus: Focus = 'scoring') {
  return summarize(Array.from({ length: N }, (_, i) => simCareer(flatStart(overall, 1000 + i), policy, focus)))
}

export function summarize(results: ReturnType<typeof simCareer>[]) {
  const N = results.length
  const verdicts = results.map(r => r.verdict)
  const rings = verdicts.map(v => v.counts.ring).sort((a, b) => a - b)
  const tiers = verdicts.map(v => v.tier)
  const rate = (t: Tier) => tiers.filter(x => x === t).length / N
  const mean = (f: (r: typeof results[number]) => number) =>
    Math.round((results.reduce((n, r) => n + f(r), 0) / N) * 100) / 100
  return {
    ringsMedian: rings[Math.floor(N / 2)],
    ringsP90: rings[Math.floor(N * 0.9)],
    mvpRate: verdicts.filter(v => v.counts.mvp > 0).length / N,
    legendRate: rate('legend') + rate('goat'),
    goatRate: rate('goat'),
    tiers: Object.fromEntries(
      (['peladeiro', 'rolePlayer', 'starter', 'allstar', 'superstar', 'legend', 'goat'] as Tier[])
        .map(t => [t, rate(t)]),
    ),
    avgPoints: Math.round(verdicts.reduce((n, v) => n + v.totals.points, 0) / N),
    peakPpg: Math.round((results.reduce((n, r) => n + r.peak.ppg, 0) / N) * 10) / 10,
    peakRpg: Math.round((results.reduce((n, r) => n + r.peak.rpg, 0) / N) * 10) / 10,
    peakApg: Math.round((results.reduce((n, r) => n + r.peak.apg, 0) / N) * 10) / 10,
    allstarRate: Math.round((results.filter(r => r.hadAllstar).length / N) * 1000) / 1000,
    dpoyRate: results.filter(r => r.hadDpoy).length / N,
    royRate: results.filter(r => r.hadRoy).length / N,
    // médias de contagem — diagnóstico de calibração (o que empurra o score)
    avgMvp: mean(r => r.verdict.counts.mvp),
    avgDpoy: mean(r => r.verdict.counts.dpoy),
    ringsAvg: mean(r => r.verdict.counts.ring),
    iconicAvg: mean(r => r.iconicCount),
    iconicPointsAvg: mean(r => r.verdict.iconicPoints),
    titleRateInPlayoffs: mean(r => r.titleRate),
    scoreP90: verdicts.map(v => v.score).sort((a, b) => a - b)[Math.floor(N * 0.9)],
  }
}

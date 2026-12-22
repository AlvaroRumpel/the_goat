import { PLAYERS } from '../data/players'
import { computeOverall } from './draft'
import { ageMultiplier, effectiveOverall } from './season'
import {
  SLOT_ORDER, type Build, type Focus, type Growth, type Headline, type LeagueState, type SeasonResult, type SlotId,
} from './types'

// Evolução e potencial (spec 2026-12-22). Zero rng: depende só da build, dos focos e dos
// resultados. Valor de hoje de um atributo = ceil (teto) × form (fração já desenvolvida).

// Constantes calibráveis. 2 treinados × 2.5 + 6 outros × 0.5 = 8: o crescimento médio do
// ano é o mesmo da curva de idade, o treino só decide para onde ele vai.
const TRAINED_W = 2.5
const OTHER_W = 0.5
const CEIL_GOOD = 2
const CEIL_BAD = -1
const CEIL_MAX_UP = 8
const CEIL_MAX_DOWN = 4
const MENTOR_MAX_AGE = 25
const MENTOR_BONUS = 2
const LAST_AGE = 40          // ADVANCE aos 40 leva ao veredito
export const PEAK_AGE = 26   // ageMultiplier chega a 1.0; última temporada em que o teto muda

export const FOCUS_ATTRS: Record<Focus, [SlotId, SlotId]> = {
  scoring: ['three', 'finishing'],
  defense: ['defense', 'rebounding'],
  leadership: ['passing', 'handles'],
  health: ['physical', 'clutch'],
}

export type SeasonGrade = 'good' | 'bad' | 'neutral'

const bySlot = (f: (s: SlotId) => number) =>
  Object.fromEntries(SLOT_ORDER.map(s => [s, f(s)])) as Record<SlotId, number>

const uniformForm = (age: number, physical: number) => {
  const m = ageMultiplier(age, physical)
  return bySlot(() => m)
}

export function initGrowth(build: Build, age: number): Growth {
  return { ceil: { ...build.attributes }, form: uniformForm(age, build.attributes.physical) }
}

/** O que a tela mostra hoje: teto × forma. */
export const shownAttrs = (g: Growth): Record<SlotId, number> => bySlot(s => Math.round(g.ceil[s] * g.form[s]))

export function seasonGrade(s: Pick<SeasonResult, 'awards' | 'playoffRun'>): SeasonGrade {
  if (s.awards.length > 0) return 'good'
  if (s.playoffRun === 'missed') return 'bad'
  return s.playoffRun === 'r1' ? 'neutral' : 'good'
}

// Fecha a temporada jogada aos `age`: devolve o Growth de `age + 1`. `build` é a do draft
// (base dos limites do teto). focus null = save antigo sem o foco gravado.
export function advanceGrowth(
  g: Growth, build: Build, age: number, focus: Focus | null, grade: SeasonGrade,
): Growth {
  const trained: SlotId[] = focus ? FOCUS_ATTRS[focus] : []
  const step = age > PEAK_AGE || grade === 'neutral' ? 0 : grade === 'good' ? CEIL_GOOD : CEIL_BAD
  const ceil = { ...g.ceil }
  if (step !== 0) {
    for (const s of trained) {
      const base = build.attributes[s]
      ceil[s] = Math.min(99, base + CEIL_MAX_UP, Math.max(40, base - CEIL_MAX_DOWN, ceil[s] + step))
    }
  }
  if (age + 1 > PEAK_AGE) return { ceil, form: uniformForm(age + 1, ceil.physical) }

  const form = { ...g.form }
  const weight = (s: SlotId) => (!focus ? 1 : trained.includes(s) ? TRAINED_W : OTHER_W)
  let budget = SLOT_ORDER.length * ageMultiplier(age + 1, ceil.physical)
    - SLOT_ORDER.reduce((n, s) => n + form[s], 0)
  // cada volta enche ao menos um atributo ou gasta tudo: no máximo 8 voltas
  while (budget > 1e-9) {
    const open = SLOT_ORDER.filter(s => form[s] < 1)
    if (open.length === 0) break
    const total = open.reduce((n, s) => n + weight(s), 0)
    const share = budget / total
    for (const s of open) {
      const next = Math.min(1, form[s] + share * weight(s))
      budget -= next - form[s]
      form[s] = next
    }
  }
  return { ceil, form }
}

// Build que o motor consome: season.ts/moments.ts multiplicam cada atributo por
// ageMultiplier, então dividir aqui faz o produto dar ceil × form SEM tocar nas fórmulas.
// A conta fecha em toda idade: até os 29 o multiplicador não depende do físico, e depois
// dos 26 a forma é uniforme (o físico devolvido é o próprio teto).
export function currentBuild(build: Build, g: Growth, age: number): Build {
  const m = ageMultiplier(age, g.ceil.physical)
  // 9 casas: sem isto 87 volta 86.99999999 e uma média .5 arredonda o overall para baixo
  const attributes = bySlot(s => Math.round((g.ceil[s] * g.form[s] / m) * 1e9) / 1e9)
  return { ...build, attributes, overall: computeOverall(attributes) }
}

// Liderança: jovens do seu time evoluem além da offseason normal, de forma permanente.
// `before` = liga antes do advanceOffseason; `after` = depois (idades já atualizadas).
export function mentorTeammates(
  before: LeagueState, after: LeagueState, teamId: string,
): { league: LeagueState; headline: Headline | null } {
  const was = new Map(before.players.map(p => [p.id, p.ovr]))
  let headline: Extract<Headline, { kind: 'mentor' }> | null = null
  const players = after.players.map(p => {
    if (p.teamId !== teamId || p.rookie || p.age > MENTOR_MAX_AGE) return p
    const to = Math.min(99, p.ovr + MENTOR_BONUS)
    const from = was.get(p.id) ?? p.ovr
    if (to - from > (headline ? headline.to - headline.from : 0)) headline = { kind: 'mentor', playerName: p.name, from, to }
    return { ...p, ovr: to }
  })
  return { league: { ...after, players }, headline }
}

export type EvolutionNews =
  | { kind: 'passedLegend'; slot: SlotId; playerName: string }
  | { kind: 'reachedCeil' | 'ceilUp' | 'ceilDown'; slot: SlotId }
  | { kind: 'projection'; slot: SlotId; value: number }
  | { kind: 'prime' | 'decline' | 'last' }

export interface EvolutionReport {
  trained: { slot: SlotId; before: number; after: number; ceilBefore: number; ceilAfter: number }[]
  restDelta: number            // média arredondada dos não treinados
  ovrBefore: number; ovrAfter: number
  news: EvolutionNews
}

const shown = (g: Growth, s: SlotId) => Math.round(g.ceil[s] * g.form[s])

function overallAt(build: Build, g: Growth, age: number): number {
  const b = currentBuild(build, g, age)
  return effectiveOverall(b.overall, age, b.attributes.physical)
}

// O que a temporada recém-jogada muda no jogador, para a tela de balanço (antes do ADVANCE).
// Usa o mesmo advanceGrowth do reducer: o que aparece é o que será aplicado.
export function evolutionReport(build: Build, g: Growth, age: number, season: SeasonResult): EvolutionReport {
  const focus = season.focus ?? null
  const trained: SlotId[] = focus ? FOCUS_ATTRS[focus] : []
  const last = age >= LAST_AGE
  const next = last ? g : advanceGrowth(g, build, age, focus, seasonGrade(season))
  const rest = SLOT_ORDER.filter(s => !trained.includes(s))
  return {
    trained: trained.map(slot => ({
      slot, before: shown(g, slot), after: shown(next, slot), ceilBefore: g.ceil[slot], ceilAfter: next.ceil[slot],
    })),
    restDelta: Math.round(
      rest.reduce((n, s) => n + next.ceil[s] * next.form[s] - g.ceil[s] * g.form[s], 0) / rest.length,
    ),
    ovrBefore: overallAt(build, g, age),
    ovrAfter: last ? overallAt(build, g, age) : overallAt(build, next, age + 1),
    news: last ? { kind: 'last' } : pickNews(build, g, next, age, focus, trained),
  }
}

// Uma notícia por temporada, a mais importante primeiro (spec §7).
function pickNews(
  build: Build, g: Growth, next: Growth, age: number, focus: Focus | null, trained: SlotId[],
): EvolutionNews {
  for (const pick of build.picks) {
    // saves de antes de 2026-08-11 podem ter lendas que já saíram do jogo: sem notícia, sem erro
    const legend = PLAYERS.find(p => p.id === pick.playerId)
    if (!legend) continue
    const original = legend.attrs[pick.slot]
    if (shown(g, pick.slot) <= original && shown(next, pick.slot) > original) {
      return { kind: 'passedLegend', slot: pick.slot, playerName: legend.name }
    }
  }
  const FULL = 1 - 1e-9
  const reached = trained.find(s => g.form[s] < FULL && next.form[s] >= FULL)
  if (reached) return { kind: 'reachedCeil', slot: reached }
  const up = trained.find(s => next.ceil[s] > g.ceil[s])
  if (up) return { kind: 'ceilUp', slot: up }
  const down = trained.find(s => next.ceil[s] < g.ceil[s])
  if (down) return { kind: 'ceilDown', slot: down }

  // "mais um ano assim": mesmo foco, teto parado; vale o atributo que mais cresceria
  if (age + 1 < PEAK_AGE) {
    const later = advanceGrowth(next, build, age + 1, focus, 'neutral')
    const gain = (s: SlotId) => shown(later, s) - shown(next, s)
    const slot = [...trained, ...SLOT_ORDER].reduce((best, s) => (gain(s) > gain(best) ? s : best))
    if (gain(slot) > 0) return { kind: 'projection', slot, value: shown(later, slot) }
  }
  return { kind: ageMultiplier(age + 1, next.ceil.physical) < 1 && age >= PEAK_AGE ? 'decline' : 'prime' }
}

// Pré-temporada: o que o foco renderia este ano, com o teto parado. null depois do auge.
export function previewTraining(
  build: Build, g: Growth, age: number, focus: Focus,
): { slot: SlotId; now: number; next: number; ceil: number }[] | null {
  if (age >= PEAK_AGE) return null
  const after = advanceGrowth(g, build, age, focus, 'neutral')
  return FOCUS_ATTRS[focus].map(slot => ({ slot, now: shown(g, slot), next: shown(after, slot), ceil: g.ceil[slot] }))
}

import { globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { gameReducer, initialState } from '../../src/state'
import { journeyEvents, track } from '../../src/ui/analytics'
import { SLOT_ORDER } from '../../src/engine/types'

const names = (evs: [string, unknown][]) => evs.map(([e]) => e)

it('journeyEvents marca início de carreira e fim do draft', () => {
  let s = gameReducer(initialState(), { type: 'START_SETUP' })
  s = gameReducer(s, { type: 'SET_MODE', mode: 'arcade' })
  const beforeBegin = s
  s = gameReducer(s, { type: 'BEGIN_CAREER', seed: 7, name: 'A B', number: 1 })
  expect(names(journeyEvents(beforeBegin, s))).toEqual(['phase_view', 'career_start'])
  expect(journeyEvents(beforeBegin, s)[1][1]).toMatchObject({ mode: 'arcade' })

  SLOT_ORDER.forEach((slot, i) => {
    const prev = s
    s = gameReducer(s, { type: 'DRAFT_STEAL', slot })
    const evs = journeyEvents(prev, s)
    expect(evs[0]).toEqual(['draft_round', expect.objectContaining({ round: i + 1, slot, mode: 'arcade' })])
    // última rodada também vira a fase
    expect(names(evs)).toEqual(i === SLOT_ORDER.length - 1 ? ['draft_round', 'phase_view'] : ['draft_round'])
  })
  const draftDone = s
  s = gameReducer(s, { type: 'CONFIRM_BUILD' })
  expect(names(journeyEvents(draftDone, s))).toEqual(['phase_view', 'draft_done'])
})

it('journeyEvents: sem mudança de fase nem idioma, nada', () => {
  const s = initialState()
  expect(journeyEvents(s, s)).toEqual([])
  expect(names(journeyEvents(s, { ...s, lang: 'en' }))).toEqual(['lang_switch'])
})

it('season_done leva o foco treinado e o overall da temporada', () => {
  const s = initialState()
  const season = { madePlayoffs: true, wonTitle: false, focus: 'defense', ovr: 71 }
  const next = (z: object) => ({ ...s, phase: 'seasonResult', career: { ...s.career, seasons: [z] } }) as never
  const done = (z: object) => journeyEvents(s, next(z)).find(([e]) => e === 'season_done')![1]
  expect(done(season)).toMatchObject({ focus: 'defense', ovr: 71 })
  expect(done({ ...season, focus: undefined, ovr: undefined })).toMatchObject({ focus: null, ovr: null })
})

it('track sem VITE_POSTHOG_KEY é no-op', () => {
  expect(() => track('x')).not.toThrow()
})

it('eventos do duelo não levam código, chave nem nome', () => {
  const calls = globSync('src/**/*.{ts,tsx}').flatMap(f => [...readFileSync(f, 'utf8').matchAll(/track\('duel_[^\n]*/g)].map(m => m[0]))
  expect(calls.length).toBeGreaterThan(5)
  expect(calls.filter(c => /\b(code|key|name|url|seed)\b/.test(c))).toEqual([])
})

it('gravação de sessão esconde o texto das telas do duelo', () => {
  const src = readFileSync('src/ui/analytics.ts', 'utf8')
  expect(src).toContain("maskTextSelector: '[data-private], [data-private] *'")
})

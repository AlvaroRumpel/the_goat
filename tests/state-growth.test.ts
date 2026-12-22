import { beforeEach, describe, expect, test, vi } from 'vitest'
import { activeBuild, gameReducer, loadState, saveState, STORAGE_KEY } from '../src/state'
import type { GameState } from '../src/state'
import { advanceGrowth, initGrowth, seasonGrade } from '../src/engine/growth'
import { effectiveOverall } from '../src/engine/season'
import { SLOT_ORDER, type Build } from '../src/engine/types'
import { beginCareer, playToBuild, playToSeasonResult, skipGames } from './helpers/career'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
})
beforeEach(() => store.clear())

// grava como um save anterior à evolução: sem growth e sem focus/ovr nas temporadas
function legacy(s: GameState, over: Partial<GameState> = {}): GameState {
  const raw = JSON.parse(JSON.stringify({ ...s, ...over }))
  delete raw.growth
  for (const season of raw.career.seasons) { delete season.focus; delete season.ovr }
  store.set(STORAGE_KEY, JSON.stringify(raw))
  return loadState()!
}
const advance = (s: GameState) => gameReducer(s, { type: 'ADVANCE' })

describe('evolução no reducer', () => {
  test('CONFIRM_BUILD cria o crescimento aos 19', () => {
    const s = playToBuild()
    expect(s.growth).toEqual(initGrowth(s.build!, 19))
  })
  test('temporada grava foco e overall; ADVANCE evolui e a build do draft não muda', () => {
    const done = playToSeasonResult('defense')
    expect(done.phase).toBe('seasonResult')
    expect(done.pendingFocus).toBeNull()
    const season = done.career.seasons[0]
    expect(season.focus).toBe('defense')
    expect(season.ovr).toBe(effectiveOverall(done.build!.overall, 19, done.build!.attributes.physical))
    const next = advance(done)
    expect(next.growth!.form.defense).toBeGreaterThan(next.growth!.form.three)
    expect(next.build).toEqual(done.build)
    expect(activeBuild(next).attributes.defense).toBeGreaterThan(next.build!.attributes.defense)
  })
  test('ADVANCE aplica idade, foco e resultado da temporada jogada', () => {
    const graded = new Set<string>()
    for (let seed = 1; seed <= 40 && !(graded.has('good') && graded.has('bad')); seed++) {
      const done = playToSeasonResult('defense', seed)
      const grade = seasonGrade(done.career.seasons[0])
      graded.add(grade)
      expect(advance(done).growth).toEqual(advanceGrowth(done.growth!, done.build!, 19, 'defense', grade))
    }
    expect(graded).toContain('good')
    expect(graded).toContain('bad')
  })
  test('o jogo usa a build evoluída, não a do draft', () => {
    let pre = playToBuild()
    pre = gameReducer(pre, { type: 'CHOOSE_OFFER', offer: pre.offers[0] })
    // build forte: uma fraca fica presa no piso de 4 pontos e esconde a diferença
    const attributes = Object.fromEntries(SLOT_ORDER.map(x => [x, 88])) as Build['attributes']
    pre = { ...pre, build: { ...pre.build!, attributes, overall: 88 } }
    const flat = initGrowth(pre.build!, 19)
    const play = (mult: number) => {
      const form = Object.fromEntries(SLOT_ORDER.map(x => [x, flat.form[x] * mult])) as typeof flat.form
      let s = gameReducer({ ...pre, growth: { ...flat, form } }, { type: 'PLAY_SEASON', focus: 'health' })
      if (s.phase === 'eventDecision') s = gameReducer(s, { type: 'EVENT_DECISION', choice: 'b' })
      s = skipGames(s)
      if (s.phase === 'tradeDecision') s = skipGames(gameReducer(s, { type: 'TRADE_DECISION', accept: false }))
      return s.career.seasons[0]
    }
    const [low, high] = [play(1), play(1.28)]   // calouro × mesmo jogador no auge
    expect(high.ovr!).toBeGreaterThan(low.ovr! + 10)
    expect(high.ppg).toBeGreaterThan(low.ppg + 5)
    expect(high.rpg).toBeGreaterThan(low.rpg)
  })
  test('crescimento não consome rng', () => {
    const s = playToSeasonResult('scoring')
    const a = advance(s)
    const b = advance({ ...s, growth: null })
    expect(a.rngCalls).toBe(b.rngCalls)
    expect(a.growth).not.toBeNull()
  })
  test('liderança: jovens do time final sobem 2 além da offseason, e só eles', () => {
    const s = playToSeasonResult('leadership')
    const plain = { ...s, career: { ...s.career, seasons: s.career.seasons.map(x => ({ ...x, focus: 'scoring' as const })) } }
    const team = 'okc', other = 'lal'
    const at = (st: GameState) => advance({ ...st, currentOffer: { ...st.currentOffer!, teamId: team } })
    const [led, base] = [at(s), at(plain)]
    let boosted = 0
    led.league!.players.forEach((p, i) => {
      const q = base.league!.players[i]
      const eligible = q.teamId === team && !q.rookie && q.age <= 25
      expect(p.ovr).toBe(eligible ? Math.min(99, q.ovr + 2) : q.ovr)
      if (eligible) boosted++
    })
    expect(led.league!.players.some(p => p.teamId === other)).toBe(true)
    expect(led.headlines.filter(h => h.kind === 'mentor')).toHaveLength(boosted > 0 ? 1 : 0)
    expect(base.headlines.some(h => h.kind === 'mentor')).toBe(false)
  })
})

describe('troca no deadline com foco Liderança', () => {
  test('o time que conta é o final', () => {
    for (let seed = 1; seed <= 200; seed++) {
      let s = playToBuild(seed)
      s = gameReducer(s, { type: 'CHOOSE_OFFER', offer: s.offers[0] })
      const from = s.currentOffer!.teamId
      // canTrade exige 2+ temporadas de carreira
      const past = { ...playToSeasonResult('scoring').career.seasons[0], wonTitle: false }
      s = { ...s, age: 21, career: { ...s.career, seasons: [past, past] } }
      s = gameReducer(s, { type: 'PLAY_SEASON', focus: 'leadership' })
      if (s.phase === 'eventDecision') s = gameReducer(s, { type: 'EVENT_DECISION', choice: 'b' })
      s = skipGames(s)
      if (s.phase !== 'tradeDecision') continue
      s = skipGames(gameReducer(s, { type: 'TRADE_DECISION', accept: true }))
      const to = s.currentOffer!.teamId
      expect(to).not.toBe(from)
      const season = s.career.seasons.at(-1)!
      const flat = advance({ ...s, career: { ...s.career, seasons: [...s.career.seasons.slice(0, -1), { ...season, focus: 'scoring' }] } })
      const led = advance(s)
      const raised = led.league!.players.filter((p, i) => p.ovr > flat.league!.players[i].ovr)
      if (raised.length === 0) continue
      expect(new Set(raised.map(p => p.teamId))).toEqual(new Set([to]))
      return
    }
    throw new Error('nenhuma seed com troca e jovem no time final')
  })
})

describe('migração do save v7', () => {
  test('veterano de 31 anos carrega com o mesmo overall de antes', () => {
    const s = playToSeasonResult()
    for (const physical of [40, 77, 86, 99]) {
      const build = { ...s.build!, attributes: { ...s.build!.attributes, physical } }
      const loaded = legacy(s, { age: 31, build })
      expect(loaded.growth).toEqual(initGrowth(build, 31))
      const b = activeBuild(loaded)
      expect(b.attributes).toEqual(build.attributes)
    }
    const loaded = legacy(s, { age: 31 })
    const b = activeBuild(loaded)
    expect(effectiveOverall(b.overall, 31, b.attributes.physical))
      .toBe(effectiveOverall(s.build!.overall, 31, s.build!.attributes.physical))
  })
  test('save antigo no meio dos playoffs (sem foco) joga até a próxima temporada', () => {
    for (let seed = 1; seed <= 60; seed++) {
      let s = playToBuild(seed)
      s = gameReducer(s, { type: 'CHOOSE_OFFER', offer: s.offers[0] })
      s = gameReducer(s, { type: 'PLAY_SEASON', focus: 'scoring' })
      let guard = 0
      while (s.phase !== 'playoffGame' && s.phase !== 'seasonResult' && guard++ < 200) {
        if (s.phase === 'eventDecision') s = gameReducer(s, { type: 'EVENT_DECISION', choice: 'b' })
        else if (s.phase === 'seasonAdvance') s = gameReducer(s, { type: 'TAKE_NEXT_GAME' })
        else if (s.phase === 'gameResult') s = gameReducer(s, { type: 'CONTINUE' })
        else s = gameReducer(s, { type: 'SKIP_GAME' })
      }
      if (s.phase !== 'playoffGame') continue
      s = skipGames(legacy(s, { pendingFocus: null }))
      expect(s.phase).toBe('seasonResult')
      expect(s.career.seasons[0]).not.toHaveProperty('focus')
      const next = advance(s)
      expect(next.growth!.ceil).toEqual(s.build!.attributes)
      expect(next.growth!.form.three).toBeGreaterThan(s.growth!.form.three)
      return
    }
    throw new Error('nenhuma seed chegou aos playoffs')
  })
  test('save ainda no draft continua sem crescimento', () => {
    expect(legacy(beginCareer({ seed: 5 })).growth).toBeNull()
  })
  test('save novo volta idêntico', () => {
    const s = advance(playToSeasonResult('health'))
    saveState(s)
    expect(loadState()).toEqual(s)
  })
})

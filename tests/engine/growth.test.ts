import { describe, expect, test } from 'vitest'
import { advanceGrowth, currentBuild, initGrowth, mentorTeammates, seasonGrade, type SeasonGrade } from '../../src/engine/growth'
import { computeOverall } from '../../src/engine/draft'
import { ageMultiplier } from '../../src/engine/season'
import { SLOT_ORDER, type Build, type Focus, type Growth, type LeaguePlayer, type LeagueState, type SlotId } from '../../src/engine/types'

const B: Build = {
  attributes: { three: 87, finishing: 99, passing: 91, handles: 91, defense: 96, rebounding: 80, physical: 86, clutch: 88 },
  picks: [], archetype: 'SF', overall: 90,
}

// n temporadas seguidas com o mesmo foco e o mesmo resultado, a partir dos 19
function run(focus: Focus | null, grade: SeasonGrade, n: number): Growth {
  let g = initGrowth(B, 19)
  for (let i = 0; i < n; i++) g = advanceGrowth(g, B, 19 + i, focus, grade)
  return g
}
const val = (g: Growth, s: SlotId) => Math.round(g.ceil[s] * g.form[s])

describe('crescimento por atributo', () => {
  test('soma da forma segue ageMultiplier em qualquer foco', () => {
    for (const f of ['scoring', 'defense', 'leadership', 'health', null] as const) {
      for (let n = 0; n <= 7; n++) {
        const g = run(f, 'neutral', n)
        expect(SLOT_ORDER.reduce((x, s) => x + g.form[s], 0)).toBeCloseTo(8 * ageMultiplier(19 + n, 86), 9)
      }
    }
  })
  test('aos 26 todos estão em 1', () => {
    const g = run('defense', 'neutral', 7)
    for (const s of SLOT_ORDER) expect(g.form[s]).toBeCloseTo(1, 9)
  })
  test('três temporadas boas (tabela do spec §5)', () => {
    expect([0, 1, 2, 3].map(n => val(run('scoring', 'good', n), 'three'))).toEqual([68, 76, 85, 93])
    expect(run('scoring', 'good', 3).ceil.three).toBe(93)
    expect([0, 1, 2, 3].map(n => val(run('defense', 'good', n), 'defense'))).toEqual([75, 84, 93, 99])
  })
  test('depois do auge o declínio é igual para todos, no ritmo do físico', () => {
    const g = run('scoring', 'neutral', 14)   // 33 anos
    for (const s of SLOT_ORDER) expect(g.form[s]).toBeCloseTo(ageMultiplier(33, 86), 9)
  })
})

describe('potencial', () => {
  test('limites do teto: +8, −4 e 99', () => {
    expect(run('scoring', 'good', 8).ceil).toMatchObject({ three: 95, finishing: 99 })
    expect(run('scoring', 'bad', 8).ceil.three).toBe(83)
  })
  test('teto muda aos 26 e para aos 27', () => {
    const at = (age: number) => advanceGrowth(initGrowth(B, age), B, age, 'scoring', 'good').ceil.three
    expect([at(26), at(27)]).toEqual([89, 87])
  })
  test('só o par treinado muda de teto', () => {
    const { ceil } = run('defense', 'good', 1)
    expect(ceil).toEqual({ ...B.attributes, defense: 98, rebounding: 82 })
  })
  test('foco nulo: cresce igual e não mexe no teto', () => {
    const g = advanceGrowth(initGrowth(B, 19), B, 19, null, 'good')
    expect(g.ceil).toEqual(B.attributes)
    expect(new Set(SLOT_ORDER.map(s => g.form[s].toFixed(9))).size).toBe(1)
  })
  test('seasonGrade', () => {
    expect(seasonGrade({ awards: ['roy'], playoffRun: 'missed' })).toBe('good')
    expect(seasonGrade({ awards: [], playoffRun: 'semi' })).toBe('good')
    expect(seasonGrade({ awards: [], playoffRun: 'r1' })).toBe('neutral')
    expect(seasonGrade({ awards: [], playoffRun: 'missed' })).toBe('bad')
  })
})

describe('currentBuild', () => {
  test('× ageMultiplier = ceil × form, dos 19 aos 40', () => {
    let g = initGrowth(B, 19)
    for (let age = 19; age <= 40; age++) {
      const c = currentBuild(B, g, age)
      const m = ageMultiplier(age, c.attributes.physical)
      for (const s of SLOT_ORDER) expect(c.attributes[s] * m).toBeCloseTo(g.ceil[s] * g.form[s], 6)
      g = advanceGrowth(g, B, age, 'health', 'good')
    }
  })
  test('initGrowth reproduz a build em qualquer idade', () => {
    for (const age of [19, 25, 31, 40]) {
      const c = currentBuild(B, initGrowth(B, age), age)
      expect(c.overall).toBe(90)
      expect(c.archetype).toBe('SF')
      for (const s of SLOT_ORDER) expect(c.attributes[s]).toBeCloseTo(B.attributes[s], 9)
    }
  })
})

describe('currentBuild sem ruído de ponto flutuante', () => {
  // média terminada em .5: um 86.99999999 derrubaria o overall de quem carrega um save antigo
  test('build recém-criada volta exata, em qualquer valor e idade', () => {
    for (let base = 40; base <= 98; base++) {
      const attributes = Object.fromEntries(SLOT_ORDER.map((s, i) => [s, base + (i % 2)])) as Record<SlotId, number>
      const build: Build = { ...B, attributes, overall: computeOverall(attributes) }
      for (let age = 19; age <= 40; age++) {
        const c = currentBuild(build, initGrowth(build, age), age)
        expect(c.attributes).toEqual(attributes)
        expect(c.overall).toBe(build.overall)
      }
    }
  })
})

describe('mentorTeammates', () => {
  const pl = (id: string, age: number, ovr: number, over: Partial<LeaguePlayer> = {}): LeaguePlayer =>
    ({ id, name: id, pos: 'SF', age, ovr, tags: [], teamId: 'okc', rookie: false, prevPpg: 10, ...over })
  const league = (players: LeaguePlayer[]): LeagueState => ({ players, year: 2027 })
  const ovrs = (l: LeagueState) => Object.fromEntries(l.players.map(p => [p.id, p.ovr]))

  test('só jovem do seu time, não rookie, ganha +2, com teto de 99', () => {
    const before = league([
      pl('a24', 23, 70), pl('a25', 24, 70), pl('a26', 25, 70),
      pl('teto', 20, 98), pl('fora', 20, 70, { teamId: 'lal' }),
    ])
    const after = league([
      pl('a24', 24, 70), pl('a25', 25, 70), pl('a26', 26, 70),
      pl('teto', 21, 98), pl('fora', 21, 70, { teamId: 'lal' }), pl('novato', 20, 60, { rookie: true }),
    ])
    const copy = structuredClone(after)
    const r = mentorTeammates(before, after, 'okc')
    expect(ovrs(r.league)).toEqual({ a24: 72, a25: 72, a26: 70, teto: 99, fora: 70, novato: 60 })
    expect(after).toEqual(copy)   // não muta a entrada
  })
  test('manchete traz quem mais evoluiu, offseason incluída', () => {
    const before = league([pl('a', 21, 70), pl('b', 22, 71)])
    const after = league([pl('a', 22, 70), pl('b', 23, 72)])
    expect(mentorTeammates(before, after, 'okc').headline).toEqual({ kind: 'mentor', playerName: 'b', from: 71, to: 74 })
  })
  test('sem jovem no time: nada muda e não há manchete', () => {
    const after = league([pl('vet', 30, 80)])
    expect(mentorTeammates(after, after, 'okc')).toEqual({ league: after, headline: null })
  })
})

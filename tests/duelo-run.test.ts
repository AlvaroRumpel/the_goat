import { afterEach, expect, test, vi } from 'vitest'
import { playRun, replayRun, runDone, startRun, summarize, type Run } from '../src/duelo/run'
import { DUEL_VER, duelOffers, finalScore, seasonNote, type SideNo } from '../src/engine/duelo/rules'
import { botAttacks, botDefense, points, runPossession, seedOf, sideOf } from '../src/engine/duelo/clash'
import { evolutionReport } from '../src/engine/growth'
import { duelRun } from './helpers/duelo'

afterEach(() => vi.unstubAllGlobals())
const side = (i: number) => (i % 2) as SideNo

test('os dois lados recebem as mesmas cartas; resortear só pula para a próxima', () => {
  const cards = (s: SideNo, reroll: boolean) => {
    const ids: (string | null)[] = []
    duelRun(77, s, { reroll, seen: r => { if (r.game.phase === 'attrDraft' && ids.at(-1) !== r.game.currentPlayerId) ids.push(r.game.currentPlayerId) } })
    return ids
  }
  const a = cards(0, false), b = cards(1, true)
  expect(b.slice(0, a.length)).toEqual(a)
  expect(b).toHaveLength(a.length + 1)
})

test('começa aos 22, com as ofertas do seu lado, e fecha 3 temporadas já com o crescimento da terceira', () => {
  let draft: Run | null = null
  const r = duelRun(42, 0, { seen: x => { if (x.game.phase === 'nbaDraft') draft = x } })
  expect(draft!.game).toMatchObject({ age: 22, rngCalls: 0, offers: duelOffers(42, 0) })
  expect(runDone(r)).toBe(true)
  expect(r.game.age).toBe(24)
  expect(r.seasons).toHaveLength(3)
  expect(r.seasons[1].before).toEqual(r.seasons[0].after)
  expect(r.seasons[2].before).toEqual(r.seasons[1].after)
  expect(summarize(r).attrs).toEqual(r.seasons[2].after)
  expect(r.seasons[2].after).not.toEqual(r.seasons[2].before)
  const rep = evolutionReport(r.game.build!, r.game.growth!, 24, r.game.career.seasons[2])
  for (const x of rep.trained) expect([r.seasons[2].before[x.slot], r.seasons[2].after[x.slot]]).toEqual([x.before, x.after])
})

test('a temporada guarda vitórias da tabela final e a nota do §4', () => {
  for (const x of duelRun(42, 1).seasons) {
    expect(x.wins).toBeGreaterThanOrEqual(0)
    expect(x.wins).toBeLessThanOrEqual(82)
    expect(x.note).toBeCloseTo(seasonNote(x))
  }
})

test('troca de time nunca aparece, e o resultado não fica preso', () => {
  for (let i = 0; i < 60; i++) expect(runDone(duelRun(i * 31 + 1, side(i), { seen: r => { expect(r.game.phase).not.toBe('tradeDecision') } }))).toBe(true)
})

test('refazer pelas escolhas dá o mesmo resumo', () => {
  for (let i = 0; i < 15; i++) {
    const r = duelRun(i, side(i), { reroll: i % 3 === 0, event: i % 2 ? 'a' : 'b' })
    expect(replayRun(i, side(i), r.choices)).toEqual(summarize(r))
  }
})

test('fechar e abrir o navegador em qualquer ponto não muda nada', () => {
  const back = duelRun(9, 1, { seen: r => JSON.parse(JSON.stringify(r)) as Run })
  expect(summarize(back)).toEqual(summarize(duelRun(9, 1)))
})

test('ação fora de hora devolve o mesmo objeto', () => {
  const r = startRun(5, { name: 'Ana Lima', number: 7 }, 'pt')
  for (const a of [{ type: 'ADVANCE' }, { type: 'PLAY_SEASON', focus: 'scoring' }, { type: 'RESET' }, { type: 'CONFIRM_BUILD' }] as const) expect(playRun(r, 0, a)).toBe(r)
  const end = duelRun(5, 0)
  expect(playRun(end, 0, { type: 'ADVANCE' })).toBe(end)
})

test('oferta que não está na mesa é recusada', () => {
  let at: Run | null = null
  duelRun(5, 0, { seen: r => { if (r.game.phase === 'nbaDraft') at = r } })
  expect(playRun(at!, 0, { type: 'CHOOSE_OFFER', offer: duelOffers(5, 1)[0] })).toBe(at)
})

test('o duelo não grava na carreira solo', () => {
  const store: Record<string, string> = { 'thegoat:v7': 'intocado' }
  const setItem = vi.fn((k: string, v: string) => { store[k] = v })
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem, removeItem: (k: string) => { delete store[k] } })
  duelRun(3, 0)
  expect(setItem).not.toHaveBeenCalled()
  expect(store).toEqual({ 'thegoat:v7': 'intocado' })
})

// Mudou motor ou dados? Suba DUEL_VER e rode de novo: nasce um arquivo novo. NÃO regrave este com -u:
// duelos abertos confiam na versão para saber se podem animar uma posse antiga.
test('duelo gravado: resultado novo exige DUEL_VER novo', async () => {
  const seed = 20261222, A = duelRun(seed, 0), B = duelRun(seed, 1, { foci: ['leadership', 'scoring', 'scoring'], offer: 0 })
  const sa = summarize(A), sb = summarize(B)
  const clash = (s: SideNo, atk: typeof sa.attrs, def: typeof sa.attrs) => botAttacks(seedOf(seed, s, 99)).map((attack, n) => {
    const sd = seedOf(seed, s, n), p = runPossession(attack, sideOf(atk), sideOf(def), sd, botDefense(sd))
    return { attack, cmds: p.cmds, end: p.end }
  })
  const pa = clash(0, sa.attrs, sb.attrs), pb = clash(1, sb.attrs, sa.attrs)
  const score = finalScore(sa.seasons.map(s => s.note), sb.seasons.map(s => s.note), points(pa), points(pb))
  await expect(JSON.stringify({ a: { choices: A.choices, summary: sa }, b: { choices: B.choices, summary: sb }, pa, pb, score }, null, 1))
    .toMatchFileSnapshot(`./fixtures/duelo-v${DUEL_VER}.json`)
})

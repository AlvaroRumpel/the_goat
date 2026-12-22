import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { gameReducer, initialState, loadState } from '../src/state'
import { duelApi } from '../src/duelo/api'
import { inviteUrl, parseLink, personalUrl, takeLink } from '../src/duelo/link'
import { boardOf, duelStep, playOf, resultOf, type DuelStep } from '../src/duelo/step'
import { canStore, clearPending, dropDuel, duelLang, listDuels, loadDuel, newKey, pendingKey, saveDuel, setDuelLang, type DuelLocal } from '../src/duelo/store'
import { startRun } from '../src/duelo/run'
import { KEY_RE, type DuelView } from '../src/duelo/wire'
import { points } from '../src/engine/duelo/clash'
import { duelRun } from './helpers/duelo'
import { defenseOf, prepOf, SEED } from './helpers/duelo-server'

const mem = (fail = false) => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => { m.delete(k) },
    setItem: (k: string, v: string) => { if (fail) throw new Error('QuotaExceededError'); m.set(k, String(v)) },
    key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size },
  }
}
beforeEach(() => { vi.stubGlobal('localStorage', mem()); vi.stubGlobal('sessionStorage', mem()); vi.stubGlobal('location', { origin: 'https://x.test', search: '', hash: '' }) })
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

const K = 'ab'.repeat(32)
const local = (o: Partial<DuelLocal> = {}): DuelLocal => ({
  code: 'ABC234', key: K, seed: SEED, side: 0, me: { name: 'Ana', number: 7 }, foe: null, run: startRun(SEED, { name: 'Ana', number: 7 }, 'pt'),
  attacks: [], prep: null, invited: true, compared: false, watched: 0, over: false, at: 1, ...o,
})
const defs = (side: 0 | 1, n: number) => Array.from({ length: n }, (_, i) => defenseOf(side, i))
const view = (o: { mine?: number; his?: number; ready?: boolean; foe?: boolean; prep?: boolean } = {}): DuelView => {
  const { mine = 0, his = 0, ready = true, foe = true, prep = true } = o, { attacks, ...open } = prepOf(1)
  return {
    code: 'ABC234', seed: SEED, now: 1, expires: 2, done: mine === 5 && his === 5, botAt: null,
    me: { name: 'Ana', number: 7, side: 0, prep: prep ? prepOf(0) : null, defs: defs(0, mine), redos: [] },
    foe: foe ? { name: 'Rafa', number: 8, side: 1, ready, defended: his, redos: [], prep: ready ? open : null, attacks: ready ? attacks.slice(0, mine) : [], defs: his === 5 ? defs(1, 5) : null } : null,
  }
}

describe('link', () => {
  test('código em qualquer caixa, com e sem chave; o resto é null', () => {
    expect(parseLink('#duelo=abc234')).toEqual({ code: 'ABC234', key: null })
    expect(parseLink(`#duelo=ABC234.${K}`)).toEqual({ code: 'ABC234', key: K })
    for (const h of ['', '#', '#duelo=', '#duelo=ABC', '#duelo=ABC0O1', '#duelo=ABC234.curta', '#outro=ABC234', '#duelo=ABC234&x=1']) expect(parseLink(h)).toBeNull()
  })
  test('ida e volta', () => {
    expect(inviteUrl('ABC234')).toBe('https://x.test/#duelo=ABC234')
    expect(parseLink(new URL(personalUrl('ABC234', K)).hash)).toEqual({ code: 'ABC234', key: K })
  })
  test('o link guardado no início da página é lido uma vez, da aba ou da janela', () => {
    sessionStorage.setItem('thegoat:duelo-link', '#duelo=ABC234')
    expect(takeLink()).toEqual({ code: 'ABC234', key: null })
    expect(takeLink()).toBeNull()
    vi.stubGlobal('sessionStorage', undefined)
    vi.stubGlobal('window', { __duelo: '#duelo=XYZ789' })
    expect(takeLink()).toMatchObject({ code: 'XYZ789' })
    expect(takeLink()).toBeNull()
  })
})

describe('save', () => {
  test('ida e volta, lista do mais novo para o mais velho, apagar', () => {
    saveDuel(local({ at: 1 })); saveDuel(local({ code: 'XYZ789', at: 9 }))
    expect(loadDuel('ABC234')).toEqual(local({ at: 1 }))
    expect(listDuels().map(d => d.code)).toEqual(['XYZ789', 'ABC234'])
    dropDuel('XYZ789')
    expect(listDuels()).toHaveLength(1)
  })
  test('save estragado é ignorado, sem derrubar a lista', () => {
    localStorage.setItem('thegoat:duelo:ABC234', '{"code"'); localStorage.setItem('thegoat:duelo:XYZ789', '{}')
    expect(loadDuel('ABC234')).toBeNull()
    expect(listDuels()).toEqual([])
  })
  test('armazenamento recusado: avisa em vez de quebrar', () => {
    expect(canStore()).toBe(true)
    vi.stubGlobal('localStorage', mem(true))
    expect(canStore()).toBe(false)
    expect(saveDuel(local())).toBe(false)
    vi.stubGlobal('localStorage', undefined)
    expect(canStore()).toBe(false)
    expect(listDuels()).toEqual([])
  })
  test('a chave nasce antes do envio e é a mesma até dar certo', () => {
    const k = pendingKey('new')
    expect(k).toMatch(KEY_RE)
    expect(pendingKey('new')).toBe(k)
    expect(pendingKey('ABC234')).not.toBe(k)
    clearPending('new')
    expect(pendingKey('new')).not.toBe(k)
    expect(newKey()).not.toBe(newKey())
    expect(listDuels()).toEqual([])            // chave pendente não aparece como duelo
  })
  test('duelo não toca em thegoat:v7; recomeçar a carreira não apaga duelos', () => {
    localStorage.setItem('thegoat:v7', 'intocado')
    saveDuel(local()); dropDuel('XYZ789')
    expect(localStorage.getItem('thegoat:v7')).toBe('intocado')
    loadState(); gameReducer(initialState(), { type: 'RESET' })
    expect(loadDuel('ABC234')).not.toBeNull()
  })
  test('idioma: endereço, depois escolha no duelo, depois carreira salva, depois navegador', () => {
    vi.stubGlobal('navigator', { language: 'en-US' })
    expect(duelLang()).toBe('en')
    vi.stubGlobal('navigator', { language: 'pt-PT' })
    expect(duelLang()).toBe('pt')
    localStorage.setItem('thegoat:v7', JSON.stringify({ lang: 'en' }))
    expect(duelLang()).toBe('en')
    setDuelLang('pt')
    expect(duelLang()).toBe('pt')
    vi.stubGlobal('location', { origin: '', search: '?lang=en', hash: '' })
    expect(duelLang()).toBe('en')
  })
})

describe('qual tela agora', () => {
  const at = (phase: string) => ({ run: { ...local().run!, game: { ...local().run!.game, phase: phase as never } } })
  const done = { run: null, prep: prepOf(0) }
  const table: [string, Partial<DuelLocal>, DuelView | null, DuelStep][] = [
    ['acabou de criar', { invited: false }, view({ foe: false, prep: false }), 'invite'],
    ['montando, sem internet', {}, null, 'draft'],
    ['terminou a montagem', at('draftDone'), null, 'draft'],
    ['escolhe time', at('nbaDraft'), null, 'team'],
    ['treino', at('preseason'), null, 'season'],
    ['evento', at('eventDecision'), null, 'season'],
    ['balanço', at('seasonResult'), null, 'season'],
    ['três temporadas fechadas', { run: duelRun(SEED, 0) }, null, 'attacks'],
    ['travou e o envio falhou', done, view({ foe: false, prep: false }), 'send'],
    ['ninguém entrou', done, view({ foe: false }), 'wait'],
    ['o outro ainda joga', done, view({ ready: false }), 'wait'],
    ['os dois prontos', done, view(), 'compare'],
    ['minha vez, ele ainda não defendeu', { ...done, compared: true }, view(), 'defend'],
    ['minha vez, ele já defendeu', { ...done, compared: true }, view({ his: 5 }), 'watch'],
    ['já vi tudo', { ...done, compared: true, watched: 5 }, view({ his: 5, mine: 3 }), 'defend'],
    ['terminei, ele não', { ...done, compared: true }, view({ mine: 5, his: 2 }), 'wait'],
    ['acabou, falta ver como ele defendeu', { ...done, compared: true, watched: 2 }, view({ mine: 5, his: 5 }), 'watch'],
    ['resultado', { ...done, compared: true, watched: 5 }, view({ mine: 5, his: 5 }), 'result'],
    ['venceu', { ...done, over: true }, null, 'over'],
    ['outro aparelho, preparo só no servidor', { run: null }, view({ ready: false }), 'wait'],
    ['outro aparelho, nada enviado', { run: null }, view({ prep: false }), 'draft'],
  ]
  test.each(table)('%s', (_n, l, v, step) => expect(duelStep(local(l), v)).toBe(step))
  test('a aba atrasada segue o servidor: três defesas gravadas mandam para a quarta posse', () => {
    const v = view({ mine: 3 })
    expect(duelStep(local({ ...done, compared: true }), v)).toBe('defend')
    expect(v.me.defs).toHaveLength(3)
  })
})

test('placar: vantagem mais o que já foi visto, e o resultado sempre do meu lado', () => {
  const v = view({ mine: 5, his: 5 }), me = prepOf(0).summary.seasons.map(s => s.note), him = prepOf(1).summary.seasons.map(s => s.note)
  const lead = [me.filter((n, i) => n > him[i]).length, me.filter((n, i) => n < him[i]).length]
  expect(boardOf(v, 0)).toEqual({ lead, us: lead[0], them: lead[1] + points(v.me.defs) })
  expect(boardOf(v, 5).us).toBe(lead[0] + points(v.foe!.defs!))
  const r = resultOf(v)
  expect([r.score.a, r.score.b]).toEqual([boardOf(v, 5).us, boardOf(v, 5).them])
  expect(r.notes).toEqual([me, him])
})

test('replay só anima quando a versão é a mesma e o resultado bate', () => {
  const [A, D] = [prepOf(1).summary.attrs, prepOf(0).summary.attrs], atk = prepOf(1).attacks[0], d = defenseOf(0, 0)
  const go = (o = {}) => playOf(atk, A, D, SEED, 1, 0, { ...d, ...o })
  expect(go()!.end).toEqual(d.end)
  expect(go({ ver: d.ver + 1 })).toBeNull()
  expect(go({ end: { ...d.end, kind: 'steal', pts: 0, open: !d.end.open } })).toBeNull()
})

describe('chamadas', () => {
  const reply = (body: unknown, status = 200) => vi.fn(async (..._a: [string, RequestInit]) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))
  test('manda a chave no cabeçalho, nunca no endereço', async () => {
    const f = reply({ code: 'ABC234' }); vi.stubGlobal('fetch', f)
    expect(await duelApi.join('ABC234', K, { name: 'Ana', number: 7 })).toEqual({ ok: true, data: { code: 'ABC234' } })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe('/api/duelo/ABC234/entrar')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer ' + K)
    expect(init.method).toBe('POST')
    expect(String(init.body)).not.toContain(K)
  })
  test('erros do contrato, resposta estranha e rede caída', async () => {
    vi.stubGlobal('fetch', reply({ error: 'expired' }, 410)); expect(await duelApi.read('ABC234', K)).toEqual({ ok: false, error: 'expired' })
    vi.stubGlobal('fetch', reply('<html>limite</html>', 429)); expect(await duelApi.read('ABC234', K)).toEqual({ ok: false, error: 'busy' })
    vi.stubGlobal('fetch', reply({ error: 'inventado' }, 500)); expect(await duelApi.read('ABC234', K)).toEqual({ ok: false, error: 'busy' })
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') }); expect(await duelApi.read('ABC234', K)).toEqual({ ok: false, error: 'offline' })
  })
})

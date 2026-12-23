import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { gameReducer, initialState, loadState } from '../src/state'
import { duelApi } from '../src/duelo/api'
import { inviteUrl, parseLink, personalUrl, takeLink, typedLink } from '../src/duelo/link'
import { boardOf, botRest, duelStep, localOf, playOf, resultOf, syncLocal, targetOf, type DuelStep } from '../src/duelo/step'
import { checkWaiting } from '../src/duelo/check'
import { canStore, clearPending, dropDuel, duelLang, freshest, keepKey, listDuels, loadDuel, newKey, pendingKey, rematchKey, saveDuel, setDuelLang, wantsRematch, type DuelLocal } from '../src/duelo/store'
import { startRun } from '../src/duelo/run'
import { KEY_RE, parseDefense, type DuelView } from '../src/duelo/wire'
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
const hits = (n: number) => Array.from({ length: n }, () => true)
const defs = (side: 0 | 1, n: number) => Array.from({ length: n }, (_, i) => defenseOf(side, i))
const view = (o: { mine?: number; his?: number; ready?: boolean; foe?: boolean; prep?: boolean } = {}): DuelView => {
  const { mine = 0, his = 0, ready = true, foe = true, prep = true } = o, { attacks, ...open } = prepOf(1)
  return {
    code: 'ABC234', seed: SEED, now: 1, expires: 2, done: mine === 3 && his === 3, botAt: null, vs: null, next: null,
    me: { name: 'Ana', number: 7, side: 0, prep: prep ? prepOf(0) : null, defs: defs(0, mine), redos: [] },
    foe: foe ? { name: 'Rafa', number: 8, side: 1, ready, defended: his, redos: [], prep: ready ? open : null, attacks: ready ? attacks.slice(0, mine) : [], defs: his === 3 ? defs(1, 3) : null } : null,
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

test('código digitado: com espaço, traço, minúsculas ou o link inteiro colado', () => {
  for (const x of ['abc234', ' ABC 234 ', 'abc-234', 'Vem! https://x.test/#duelo=ABC234.']) expect(typedLink(x)).toEqual({ code: 'ABC234', key: null })
  expect(typedLink(`https://x.test/#duelo=ABC234.${K}`)).toEqual({ code: 'ABC234', key: K })
  for (const x of ['', 'abc', 'ABC2340', 'ABCO10']) expect(typedLink(x)).toBeNull()
})

describe('revanche', () => {
  test('a chave da revanche sai da chave do duelo: repetir, ou abrir em outro aparelho, dá a mesma vaga', async () => {
    const k = await rematchKey(K)
    expect(k).toMatch(KEY_RE)
    expect(k).not.toBe(K)
    expect(await rematchKey(K)).toBe(k)
  })
  test('o pedido do outro aparece até eu ter a revanche no aparelho', () => {
    const l = syncLocal(local(), { ...view({ mine: 3, his: 3 }), next: { code: 'XYZ234', mine: false } }, 'pt')
    expect(wantsRematch(l)).toBe(true)
    expect(wantsRematch({ ...l, next: { code: 'XYZ234', mine: true } })).toBe(false)
    saveDuel(local({ code: 'XYZ234' }))
    expect(wantsRematch(l)).toBe(false)
  })
  test('a Home descobre o pedido num duelo terminado', async () => {
    saveDuel(local({ run: null, prep: prepOf(0), compared: true, watched: 3, last: 'result' }))
    const read = vi.spyOn(duelApi, 'read').mockResolvedValue({ ok: true, data: { ...view({ mine: 3, his: 3 }), next: { code: 'XYZ234', mine: false } } })
    await checkWaiting()
    expect(loadDuel('ABC234')).toMatchObject({ last: 'result', next: { code: 'XYZ234', mine: false } })
    read.mockResolvedValue({ ok: false, error: 'missing' })
    saveDuel(local({ last: 'result' }))
    await checkWaiting()
    expect(loadDuel('ABC234')).toMatchObject({ last: 'result', over: false })          // terminou: não vira prazo vencido
    read.mockRestore()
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

describe('voltar ao duelo', () => {
  test('quase cheio não serve: o save de um duelo precisa caber', () => {
    const m = mem(), put = m.setItem
    m.setItem = (k, v) => { if (v.length > 60_000) throw new Error('QuotaExceededError'); put(k, v) }
    vi.stubGlobal('localStorage', m)
    expect(canStore()).toBe(false)
  })
  test('a chave do link pessoal fica guardada até o duelo ser salvo', () => {
    pendingKey('ABC234')
    keepKey('ABC234', K)
    expect(pendingKey('ABC234')).toBe(K)
  })
  test('outra aba avançou: vale o save mais novo', () => {
    saveDuel(local({ at: 5, watched: 3 }))
    expect(freshest(local({ at: 1 })).watched).toBe(3)
    expect(freshest(local({ at: 9 })).watched).toBe(0)
    dropDuel('ABC234')
    expect(freshest(local({ at: 1 })).watched).toBe(0)
  })
  test('a lista da Home pergunta ao servidor por quem estava esperando', async () => {
    const wait = { run: null, prep: prepOf(0), compared: true, last: 'wait' as const }
    saveDuel(local({ ...wait, code: 'AAAAAA' })); saveDuel(local({ ...wait, code: 'BBBBBB' })); saveDuel(local({ ...wait, code: 'CCCCCC' })); saveDuel(local({ code: 'DDDDDD', last: 'season' }))
    const read = vi.spyOn(duelApi, 'read').mockImplementation(async code =>
      code === 'AAAAAA' ? { ok: true, data: { ...view(), code } } : { ok: false, error: code === 'BBBBBB' ? 'expired' : 'offline' })
    await checkWaiting()
    expect(read).toHaveBeenCalledTimes(3)
    expect(loadDuel('AAAAAA')).toMatchObject({ last: 'defend', foe: 'Rafa' })
    expect(loadDuel('BBBBBB')).toMatchObject({ over: true })
    expect(loadDuel('CCCCCC')).toMatchObject({ last: 'wait', over: false })
    read.mockRestore()
  })
})

describe('quanto falta para o outro virar', () => {
  // notas trocadas para controlar vantagem e desempate; meus ataques já defendidos por ele
  const game = (mine: number[], his: number[], pts: number, his2 = 0): DuelView => {
    const v = view({ his: 3, mine: his2 ? 1 : 0 }), note = (p: { summary: { seasons: { note: number }[] } }, ns: number[]) => ({ ...p, shots: [0, 0], play: 0, summary: { ...p.summary, seasons: p.summary.seasons.map((s, i) => ({ ...s, note: ns[i] })) } })
    return { ...v, me: { ...v.me, prep: note(v.me.prep!, mine) as never, defs: v.me.defs.map(d => ({ ...d, end: { ...d.end, pts: his2 } })) as never },
      foe: { ...v.foe!, prep: note(v.foe!.prep!, his) as never, defs: v.foe!.defs!.map((d, i) => ({ ...d, end: { ...d.end, pts: i ? 0 : pts } })) as never } }
  }
  test('sem os meus ataques defendidos ainda não há alvo', () => expect(targetOf(view({ his: 2 }))).toBeNull())
  test('vantagem 2 x 1 e fiz 2: ele precisa de 4, porque o empate é meu', () => expect(targetOf(game([5, 5, 1], [1, 1, 5], 2))).toBe(4))
  test('mesmas temporadas e nota maior minha: empate em pontos também é meu', () => expect(targetOf(game([5, 1, 3], [1, 4, 3], 2))).toBe(3))
  test('mesmas temporadas e nota maior dele: empatar já basta', () => expect(targetOf(game([5, 1, 3], [1, 6, 3], 2))).toBe(2))
  test('os desafios contam: um arremesso a mais para ele encurta o que falta', () => {
    const v = game([5, 5, 1], [1, 1, 5], 2)
    expect(targetOf({ ...v, foe: { ...v.foe!, prep: { ...v.foe!.prep!, shots: [1, 0] } } })).toBe(3)
  })
  test('ele já passou: não falta nada', () => expect(targetOf(game([5, 1, 3], [1, 4, 3], 0, 3))).toBe(0))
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
    ['três temporadas fechadas', { run: duelRun(SEED, 0) }, null, 'shots'],
    ['terminou a segunda rodada e ainda não fechou', { run: duelRun(SEED, 0), shots: [hits(5), hits(5)], seen: 1 }, null, 'shots'],
    ['arremessos feitos', { run: duelRun(SEED, 0), shots: [hits(5), hits(5)], seen: 2 }, null, 'play'],
    ['jogada fechada', { run: duelRun(SEED, 0), shots: [hits(5), hits(5)], play: 0, seen: 3 }, null, 'attacks'],
    ['travou e o envio falhou', done, view({ foe: false, prep: false }), 'send'],
    ['ninguém entrou', done, view({ foe: false }), 'wait'],
    ['o outro ainda joga', done, view({ ready: false }), 'wait'],
    ['os dois prontos', done, view(), 'compare'],
    ['minha vez, ele ainda não defendeu', { ...done, compared: true }, view(), 'defend'],
    ['minha vez, ele já defendeu', { ...done, compared: true }, view({ his: 3 }), 'watch'],
    ['já vi tudo', { ...done, compared: true, watched: 3 }, view({ his: 3, mine: 1 }), 'defend'],
    ['terminei, ele não', { ...done, compared: true }, view({ mine: 3, his: 2 }), 'wait'],
    ['acabou, falta ver como ele defendeu', { ...done, compared: true, watched: 2 }, view({ mine: 3, his: 3 }), 'watch'],
    ['resultado', { ...done, compared: true, watched: 3 }, view({ mine: 3, his: 3 }), 'result'],
    ['venceu', { ...done, over: true }, null, 'over'],
    ['outro aparelho, preparo só no servidor', { run: null }, view({ ready: false }), 'wait'],
    ['outro aparelho, nada enviado', { run: null }, view({ prep: false }), 'draft'],
  ]
  test.each(table)('%s', (_n, l, v, step) => expect(duelStep(local(l), v)).toBe(step))
  test('a aba atrasada segue o servidor: duas defesas gravadas mandam para a terceira posse', () => {
    const v = view({ mine: 2 })
    expect(duelStep(local({ ...done, compared: true }), v)).toBe('defend')
    expect(v.me.defs).toHaveLength(2)
  })
})

test('placar: vantagem mais o que já foi visto, e o resultado sempre do meu lado', () => {
  const v = view({ mine: 3, his: 3 }), me = prepOf(0).summary.seasons.map(s => s.note), him = prepOf(1).summary.seasons.map(s => s.note)
  const lead = [me.filter((n, i) => n > him[i]).length, me.filter((n, i) => n < him[i]).length]
  // desafios: 4 x 3 livre, 2 x 4 marcado, 71 x 40 na jogada
  expect(boardOf(v, 0)).toEqual({ lead, extra: [2, 1], us: lead[0] + 2, them: lead[1] + 1 + points(v.me.defs) })
  expect(boardOf(v, 3).us).toBe(lead[0] + 2 + points(v.foe!.defs!))
  const r = resultOf(v)
  expect([r.score.a, r.score.b]).toEqual([boardOf(v, 3).us, boardOf(v, 3).them])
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

describe('aparelho e servidor', () => {
  test('quem entra já começa a montar; quem criou passa antes pelo convite', () => {
    const guest = localOf(view({ ready: false, prep: false }), K, 'pt'), host = localOf(view({ foe: false, prep: false }), K, 'en')
    expect(guest).toMatchObject({ code: 'ABC234', key: K, seed: SEED, foe: 'Rafa', invited: true, prep: null })
    expect(guest.run!.game).toMatchObject({ phase: 'attrDraft', seed: SEED })
    expect(host).toMatchObject({ foe: null, invited: false })
  })
  test('abrir em outro aparelho traz o que já foi enviado', () => {
    const l = localOf(view({ mine: 2 }), K, 'pt')
    expect(l).toMatchObject({ run: null, prep: prepOf(0), compared: true, watched: 0 })
    expect(duelStep(l, view({ mine: 2 }))).toBe('defend')
  })
  test('o servidor manda: preparo aceito apaga a corrida, defesa gravada apaga a pendente', () => {
    const l = local({ run: duelRun(SEED, 0), attacks: prepOf(0).attacks, over: true, pending: { n: 1, defense: defenseOf(0, 1) } })
    expect(syncLocal(l, view({ mine: 2 }), 'pt')).toMatchObject({ run: null, attacks: [], prep: prepOf(0), foe: 'Rafa', over: false, pending: undefined })
    expect(syncLocal(l, view({ mine: 1 }), 'pt').pending).toEqual(l.pending)
  })
  test('preparo travado no aparelho e ainda não recebido continua à espera de envio', () => {
    const l = syncLocal(local({ prep: prepOf(0) }), view({ prep: false, ready: false }), 'pt')
    expect(l.prep).toEqual(prepOf(0))
    expect(duelStep(l, view({ prep: false, ready: false }))).toBe('send')
  })
  test('rascunho de cinco ataques, da versão antiga, recomeça', () => {
    const l = local({ run: duelRun(SEED, 0), attacks: [...prepOf(0).attacks, ...prepOf(0).attacks.slice(0, 2)] })
    expect(syncLocal(l, view({ prep: false, ready: false }), 'pt').attacks).toEqual([])
  })
  test('duelo da versão antiga, com cinco posses e sem desafios, ainda mostra o resultado', () => {
    const v = view({ mine: 3, his: 3 }), old = <P extends object>(p: P) => { const { shots, play, ...rest } = p as P & { shots: unknown; play: unknown }; return { ...rest, ver: 1 } as never }
    const five = { ...v, me: { ...v.me, prep: old(v.me.prep!), defs: [...v.me.defs, ...v.me.defs.slice(0, 2)] }, foe: { ...v.foe!, prep: old(v.foe!.prep!), defs: [...v.foe!.defs!, ...v.foe!.defs!.slice(0, 2)] } }
    expect(duelStep(local({ run: null, prep: five.me.prep, compared: true, watched: 5 }), five)).toBe('result')
    expect(boardOf(five, 5).extra).toEqual([0, 0])
  })
  test('sem corrida e sem preparo, recomeça a montagem', () => {
    expect(syncLocal(local({ run: null }), view({ prep: false, ready: false }), 'pt').run!.game.phase).toBe('attrDraft')
  })
})

test('fechar com o computador: completa só o que falta, e o replay bate', () => {
  const v = { ...view({ mine: 3, his: 3 }), foe: { ...view().foe!, defended: 1 } }, rest = botRest(v)
  expect(rest).toHaveLength(2)
  rest.forEach((d, i) => {
    expect(parseDefense(d)).toEqual(d)
    expect(playOf(prepOf(0).attacks[1 + i], prepOf(0).summary.attrs, prepOf(1).summary.attrs, SEED, 0, 1 + i, d)).not.toBeNull()
  })
})

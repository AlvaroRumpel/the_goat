import { beforeEach, describe, expect, test } from 'vitest'
import { handle } from '../server/http'
import { CODE_RE, type DuelInvite, type DuelView } from '../src/duelo/wire'
import { testDb } from './helpers/duelo-db'
import { defenseOf, DIA, prepOf, SEED } from './helpers/duelo-server'

const T = 1_800_000_000_000
const key = (c: string) => c.repeat(64), A = key('a'), B = key('b'), C = key('c')
const ana = { name: 'Ana', number: 7 }, rafa = { name: 'Rafa', number: 8 }
let db: ReturnType<typeof testDb>
beforeEach(() => { db = testDb() })

async function call<T = DuelView>(path: string, o: { key?: string; body?: unknown; now?: number; method?: string; raw?: string; type?: string | null; ip?: string } = {}): Promise<{ status: number; data: T; error?: string; res: Response }> {
  const post = o.body !== undefined || o.raw !== undefined, headers = new Headers()
  if (o.key) headers.set('Authorization', 'Bearer ' + o.key)
  if (o.ip) headers.set('CF-Connecting-IP', o.ip)
  if (post && o.type !== null) headers.set('Content-Type', o.type ?? 'application/json')
  const res = await handle(new Request('https://x.test/api/duelo' + path, { method: o.method ?? (post ? 'POST' : 'GET'), headers, body: post ? o.raw ?? JSON.stringify(o.body) : undefined }), db, o.now ?? T)
  const data = await res.json()
  return { status: res.status, data, error: data.error, res }
}
/** Duelo com os dois prontos; a seed vira a dos preparos de teste. */
async function ready(): Promise<string> {
  const { data: { code } } = await call('', { key: A, body: { me: ana, reuse: { seed: SEED, prep: prepOf(0) } } })
  await call(`/${code}/entrar`, { key: B, body: { me: rafa } })
  await call(`/${code}/preparo`, { key: B, body: prepOf(1) })
  return code
}
const play = async (code: string, k: string, side: 0 | 1, n: number) => {
  await call(`/${code}/ataque`, { key: k, body: { n, nonce: 'n' + n } })
  return call(`/${code}/defesa`, { key: k, body: { n, defense: defenseOf(side, n) } })
}

test('criar devolve código e visão; criar de novo com a mesma chave devolve o mesmo duelo', async () => {
  const one = await call('', { key: A, body: { me: ana } }), two = await call('', { key: A, body: { me: ana } })
  expect(one.status).toBe(200)
  expect(one.data.code).toMatch(CODE_RE)
  expect(one.data.seed).toBeLessThan(2 ** 31)
  expect(two.data.code).toBe(one.data.code)
  expect(db.raw.prepare('SELECT count(*) n FROM duel').get()).toMatchObject({ n: 1 })
})

test('sem chave ou com chave de fora, ler mostra só o convite; código em minúsculas funciona', async () => {
  const { data: { code } } = await call('', { key: A, body: { me: ana } })
  for (const k of [undefined, C]) expect((await call<DuelInvite>('/' + code.toLowerCase(), { key: k })).data).toEqual({ code, from: ana, full: false })
  expect((await call('/' + code, { key: A })).data.me).toMatchObject(ana)
})

test('duas pessoas entrando ao mesmo tempo: uma entra, a outra recebe full', async () => {
  const { data: { code } } = await call('', { key: A, body: { me: ana } })
  db.gate(2)
  const got = await Promise.all([B, C].map(k => call(`/${code}/entrar`, { key: k, body: { me: rafa } })))
  expect(got.map(g => g.error ?? 'ok').sort()).toEqual(['full', 'ok'])
})

test('entrar de novo com a mesma chave devolve a mesma vaga', async () => {
  const { data: { code } } = await call('', { key: A, body: { me: ana } })
  await call(`/${code}/entrar`, { key: B, body: { me: rafa } })
  expect((await call(`/${code}/entrar`, { key: B, body: { me: rafa } })).data.me).toMatchObject({ ...rafa, side: 1 })
})

test('os dois terminando ao mesmo tempo: nenhuma defesa se perde e o duelo fecha', async () => {
  const code = await ready()
  for (let n = 0; n < 2; n++) { await play(code, A, 0, n); await play(code, B, 1, n) }
  for (const k of [A, B]) await call(`/${code}/ataque`, { key: k, body: { n: 2, nonce: 'u' } })
  db.gate(2)
  await Promise.all(([[A, 0], [B, 1]] as const).map(([k, s]) => call(`/${code}/defesa`, { key: k, body: { n: 2, defense: defenseOf(s, 2) } })))
  const { data } = await call('/' + code, { key: A })
  expect(data).toMatchObject({ done: true })
  expect([data.me.defs.length, data.foe!.defs!.length]).toEqual([3, 3])
})

test('pedir ataque devolve só aquele', async () => {
  const code = await ready(), r = await call<{ attack: unknown; view: DuelView }>(`/${code}/ataque`, { key: B, body: { n: 0, nonce: 'q' } })
  expect(r.data.attack).toEqual(prepOf(0).attacks[0])
  expect(r.data.view.foe!.attacks).toEqual([])
  expect((await call(`/${code}/ataque`, { key: B, body: { n: 1, nonce: 'q' } })).error).toBe('early')
})

test('fechar com o computador pela rota', async () => {
  const code = await ready()
  for (let n = 0; n < 3; n++) await play(code, A, 0, n)
  const rest = [0, 1, 2].map(n => defenseOf(1, n))
  expect((await call(`/${code}/computador`, { key: A, body: { rest } })).error).toBe('early')
  expect((await call(`/${code}/computador`, { key: A, body: { rest }, now: T + 3 * DIA })).data.done).toBe(true)
})

test('a chave nunca aparece no banco nem na resposta', async () => {
  const code = await ready(), r = await call('/' + code, { key: A })
  const row = JSON.stringify(db.raw.prepare('SELECT * FROM duel').all())
  for (const k of [A, B]) { expect(row).not.toContain(k); expect(JSON.stringify(r.data)).not.toContain(k) }
  expect(JSON.stringify(r.data)).not.toContain(JSON.parse(JSON.stringify(db.raw.prepare('SELECT a_hash h FROM duel').get())).h)
})

test('vencido responde expired e, depois da limpeza, missing', async () => {
  const { data: { code } } = await call('', { key: A, body: { me: ana } })
  expect((await call('/' + code, { now: T + 7 * DIA })).status).toBe(410)
  expect((await call(`/${code}/entrar`, { key: B, body: { me: rafa }, now: T + 7 * DIA })).error).toBe('expired')
  await call('', { key: B, body: { me: ana }, now: T + 7 * DIA + 1 })
  expect(await call('/' + code, { key: A, now: T + 7 * DIA + 1 })).toMatchObject({ status: 404, error: 'missing' })
})

test('entradas ruins não derrubam nem gravam', async () => {
  const { data: { code } } = await call('', { key: A, body: { me: ana } })
  const before = JSON.stringify(db.raw.prepare('SELECT * FROM duel').all())
  const bad: [string, Parameters<typeof call>[1], number][] = [
    ['', { key: B, raw: '{' }, 400], ['', { key: B, raw: 'null' }, 400], ['', { key: B, body: { me: { name: 'x' } } }, 400],
    ['', { key: B, body: { me: ana }, type: 'text/plain' }, 400], ['', { key: B, body: { me: ana, lixo: 'x'.repeat(16_384) } }, 400],
    ['', { body: { me: ana } }, 403], ['', { key: 'curta', body: { me: ana } }, 403],
    ['', { key: B, body: { me: ana, reuse: { seed: -1, prep: prepOf(0) } } }, 400], ['', { key: B, body: { me: ana, reuse: 1 } }, 400],
    ['/ABC', {}, 404], ['/ABCDEF', {}, 404], [`/${code}/nada`, { key: A, body: {} }, 404], [`/${code}/entrar/x`, { key: A, body: {} }, 404],
    [`/${code}`, { key: A, body: {} }, 404], [`/${code}/preparo`, { key: A }, 404], ['', {}, 404], [`/${code}`, { key: A, method: 'DELETE' }, 404],
    [`/${code}/preparo`, { key: A, body: { side: 0 } }, 400], [`/${code}/preparo`, { key: C, body: prepOf(0) }, 403],
    [`/${code}/ataque`, { key: A, body: { n: 0, nonce: 'x'.repeat(65) } }, 400], [`/${code}/computador`, { key: A, body: { rest: 'x' } }, 400],
  ]
  for (const [path, o, status] of bad) expect([path, JSON.stringify(o).slice(0, 60), (await call(path, o)).status]).toEqual([path, JSON.stringify(o).slice(0, 60), status])
  expect(JSON.stringify(db.raw.prepare('SELECT * FROM duel').all())).toBe(before)
})

test('corpo de 16 384 bytes passa do limite de leitura só quando passa mesmo', async () => {
  const pad = (n: number) => { const s = JSON.stringify({ me: ana, p: '' }); return JSON.stringify({ me: ana, p: 'x'.repeat(n - s.length) }) }
  expect((await call('', { key: A, raw: pad(16_384) })).status).toBe(200)
  expect((await call('', { key: B, raw: pad(16_385) })).status).toBe(400)
})

test('a 201ª criação na mesma hora espera', async () => {
  const add = db.raw.prepare('INSERT INTO duel VALUES (?, ?, 0, ?, ?, ?)')
  for (let i = 0; i < 200; i++) add.run('X' + i, 'h' + i, T - 1000, T + DIA, '{}')
  expect(await call('', { key: A, body: { me: ana } })).toMatchObject({ status: 503, error: 'busy' })
  expect((await call('', { key: A, body: { me: ana }, now: T + 3600e3 })).status).toBe(200)
})

describe('limite por rede', () => {
  const H = 3600e3, T0 = Math.floor(T / H) * H                // começo de uma hora cheia
  const many = async (n: number, ip: string | undefined, from = 0, now = T0) => {
    const out: (string | undefined)[] = []
    for (let i = from; i < from + n; i++) out.push((await call('', { key: (1000 + i).toString(16).padStart(64, '0'), body: { me: ana }, ip, now })).error)
    return out
  }
  test('o 21º duelo da mesma rede na mesma hora espera; outra rede e a hora seguinte não', async () => {
    expect(await many(20, '203.0.113.7')).toEqual(Array(20).fill(undefined))
    expect(await many(1, '203.0.113.7', 20, T0 + H - 1)).toEqual(['busy'])
    expect(await many(1, '203.0.113.8', 30)).toEqual([undefined])
    expect(await many(1, '203.0.113.7', 40, T0 + H)).toEqual([undefined])
  })
  test('repetir a criação que já deu certo continua valendo com o limite cheio', async () => {
    await many(20, '203.0.113.7')
    expect(await many(1, '203.0.113.7', 3)).toEqual([undefined])
  })
  test('IPv6 conta pela rede da casa, não pelo aparelho', async () => {
    await many(10, '2001:db8:1:2::1'); await many(10, '2001:db8:1:2:aaaa:bbbb:cccc:dddd', 10)
    expect(await many(1, '2001:0db8:1:2::9', 20)).toEqual(['busy'])
    expect(await many(1, '2001:db8:1:3::1', 30)).toEqual([undefined])
  })
  test('sem endereço, ou na própria máquina, só vale o limite geral', async () => {
    expect(await many(21, undefined)).not.toContain('busy')
    expect(await many(21, '127.0.0.1', 50)).not.toContain('busy')
  })
  test('o endereço não fica no banco nem na resposta: só quatro letras que mudam a cada hora', async () => {
    const mark = async (i: number, now: number) => {
      const { data } = await call('', { key: String(i).repeat(64), body: { me: ana }, ip: '203.0.113.7', now })
      expect(JSON.stringify(data)).not.toMatch(/203\.0\.113|"net"/)
      const row = db.raw.prepare('SELECT data FROM duel WHERE code = ?').get(data.code) as { data: string }
      expect(row.data).not.toContain('203.0.113')
      return JSON.parse(row.data).net as string
    }
    const one = await mark(1, T0), next = await mark(2, T0 + H)
    expect(one).toMatch(/^[0-9a-f]{4}$/)
    expect(next).not.toBe(one)
  })
})

test('resposta não fica em cache nem abre para outros sites; banco fora do ar vira busy', async () => {
  const { res } = await call('/ABCDEF')
  expect(res.headers.get('Cache-Control')).toBe('no-store')
  expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
  db.raw.close()
  expect((await call('/ABCDEF')).status).toBe(503)
})

describe('revanche', () => {
  const D = key('d'), E = key('e')
  const finished = async () => {
    const code = await ready()
    for (let n = 0; n < 3; n++) { await play(code, A, 0, n); await play(code, B, 1, n) }
    return code
  }
  const ask = (code: string, k: string, next: string, now = T) => call(`/${code}/revanche`, { key: k, body: { key: next }, now })

  test('quem pede espera; o outro vê o pedido e aceita no mesmo duelo', async () => {
    const code = await finished()
    expect((await call('/' + code, { key: B })).data.next).toBeNull()
    const a = await ask(code, A, D)
    expect(a.data).toMatchObject({ me: ana, foe: null, vs: 'Rafa', done: false })
    expect(a.data.code).not.toBe(code)
    expect((await call('/' + code, { key: A })).data.next).toEqual({ code: a.data.code, mine: true })
    expect((await call('/' + code, { key: B })).data.next).toEqual({ code: a.data.code, mine: false })
    const b = await ask(code, B, E)
    expect(b.data).toMatchObject({ code: a.data.code, me: rafa, foe: ana })
    expect(b.data.seed).toBe(a.data.seed)
  })

  test('aceitar uma revanche já aberta não conta como criar: vale com o limite cheio', async () => {
    const code = await finished(), a = await ask(code, A, D)
    const add = db.raw.prepare('INSERT INTO duel VALUES (?, ?, 0, ?, ?, ?)')
    for (let i = 0; i < 200; i++) add.run('X' + i, 'h' + i, T, T + DIA, '{}')
    expect((await ask(code, B, E)).data).toMatchObject({ code: a.data.code, me: rafa, foe: ana })
  })

  test('os dois pedindo ao mesmo tempo caem no mesmo duelo', async () => {
    const code = await finished()
    db.gate(2)
    const got = await Promise.all([ask(code, A, D), ask(code, B, E)])
    expect(got.map(g => g.status)).toEqual([200, 200])
    expect(got[0].data.code).toBe(got[1].data.code)
    expect((await call('/' + got[0].data.code, { key: D })).data).toMatchObject({ me: ana, foe: rafa })
  })

  test('pedir de novo devolve a mesma vaga; pedido vencido nasce outra vez', async () => {
    const code = await finished(), one = await ask(code, A, D)
    expect((await ask(code, A, D)).data).toMatchObject({ code: one.data.code, me: ana, foe: null })
    expect((await ask(code, B, E, T + 8 * DIA)).data).toMatchObject({ me: rafa, foe: null, vs: 'Ana' })
  })

  test('só quem jogou, só depois do fim, só com chave boa', async () => {
    const open = await ready()
    expect((await ask(open, A, D)).error).toBe('early')
    const code = await finished()
    expect((await ask(code, C, D)).error).toBe('denied')
    expect((await ask(code, A, 'curta')).error).toBe('bad')
    expect((await call('/' + code, { key: A })).data.next).toBeNull()
  })
})

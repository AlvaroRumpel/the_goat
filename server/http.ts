// Requisição → regra (duel.ts) → D1. Uma linha por duelo; `rev` faz a escrita só valer se
// ninguém escreveu no meio. Contrato das rotas: docs/superpowers/plans/2026-12-22-duelo-1v1-etapa-1.md
import { CODE_CHARS, CODE_RE, KEY_RE, parseDefense, parsePlayer, parsePrep, sha256, type DuelError } from '../src/duelo/wire'
import { askAttack, askRematch, closeWithBot, expiresAt, inviteOf, join, newDuel, sendDefense, sendPrep, viewOf, type Duel, type Out } from './duel'

interface Bound { first<T>(): Promise<T | null>; run(): Promise<{ meta: { changes: number } }> }
/** O pedaço do D1 que usamos. */
export interface Db { prepare(sql: string): { bind(...values: unknown[]): Bound } }

const MAX_BODY = 16_384, PER_HOUR = 200, PER_NET = 20, HOUR = 3600e3
const STATUS: Record<DuelError, number> = { missing: 404, expired: 410, full: 409, denied: 403, bad: 400, early: 409, conflict: 409, busy: 503, offline: 503 }

class Refuse extends Error { why: DuelError; constructor(why: DuelError) { super(why); this.why = why } }
const refuse = (why: DuelError): never => { throw new Refuse(why) }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

async function readBody(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get('Content-Type')?.startsWith('application/json') || !req.body) return refuse('bad')
  const reader = req.body.getReader(), parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_BODY) { await reader.cancel(); return refuse('bad') }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  parts.reduce((at, p) => { all.set(p, at); return at + p.length }, 0)
  try {
    const x: unknown = JSON.parse(new TextDecoder().decode(all))
    return x && typeof x === 'object' ? (x as Record<string, unknown>) : refuse('bad')
  } catch { return refuse('bad') }
}

async function hashOf(req: Request): Promise<string | null> {
  const key = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1]
  return key && KEY_RE.test(key) ? sha256(key) : null
}

/** Marca da rede de quem cria: 4 letras que trocam a cada hora e que milhares de redes dividem, então não dizem o endereço. */
async function netOf(req: Request, now: number): Promise<string | null> {
  const ip = req.headers.get('CF-Connecting-IP')               // a Cloudflare escreve por cima do que vier de fora
  if (!ip || ip === '127.0.0.1' || ip === '::1') return null
  let net = ip
  if (ip.includes(':')) {                                      // IPv6: cada casa recebe uma /64 inteira
    const [a, b = []] = ip.split('::').map(x => x.split(':'))
    net = [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).map(x => parseInt(x, 16) || 0).join(':')
  }
  return (await sha256(`${net}|${Math.floor(now / HOUR)}`)).slice(0, 4)
}

const randomCode = () => {
  // 31 letras: joga fora o byte que desequilibraria o sorteio
  let out = ''
  while (out.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 248 && out.length < 6) out += CODE_CHARS[b % 31]
  return out
}

type Row = { rev: number; data: string }
const load = async (db: Db, code: string): Promise<{ rev: number; duel: Duel }> => {
  const row = await db.prepare('SELECT rev, data FROM duel WHERE code = ?1').bind(code).first<Row>()
  return row ? { rev: row.rev, duel: JSON.parse(row.data) as Duel } : refuse('missing')
}
const sweep = (db: Db, now: number) => db.prepare('DELETE FROM duel WHERE expires <= ?1').bind(now).run()

/** Lê, aplica e grava; se outra escrita passou na frente, tenta de novo sobre o duelo novo. */
async function change(db: Db, code: string, f: (d: Duel) => Out): Promise<Duel> {
  for (let i = 0; i < 5; i++) {
    const { rev, duel } = await load(db, code), out = f(duel)
    if (typeof out === 'string') return refuse(out)
    if (out === duel) return duel
    const { meta } = await db.prepare('UPDATE duel SET data = ?1, expires = ?2, rev = rev + 1 WHERE code = ?3 AND rev = ?4')
      .bind(JSON.stringify(out), expiresAt(out), code, rev).run()
    if (meta.changes === 1) return out
  }
  return refuse('busy')
}

/** false = o código ou a chave já existem. */
async function insert(db: Db, d: Duel, now: number, net: string | null): Promise<boolean> {
  const { n, mine } = (await db.prepare("SELECT count(*) AS n, count(CASE WHEN json_extract(data, '$.net') = ?2 THEN 1 END) AS mine FROM duel WHERE created > ?1")
    .bind(now - HOUR, net).first<{ n: number; mine: number }>())!
  if (n >= PER_HOUR || mine >= PER_NET) return refuse('busy')
  const { meta } = await db.prepare('INSERT INTO duel (code, a_hash, rev, created, expires, data) VALUES (?1, ?2, 0, ?3, ?4, ?5) ON CONFLICT DO NOTHING')
    .bind(d.code, d.a.hash, now, expiresAt(d), JSON.stringify(net ? { ...d, net } : d)).run()
  return meta.changes === 1
}
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1

async function create(db: Db, hash: string, body: Record<string, unknown>, now: number, net: string | null): Promise<Duel> {
  const me = parsePlayer(body.me) ?? refuse('bad')
  let reuse: { seed: number; prep: NonNullable<ReturnType<typeof parsePrep>> } | undefined
  if (body.reuse !== undefined) {
    const r = (body.reuse ?? {}) as Record<string, unknown>, seed = r.seed as number
    if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 31) return refuse('bad')
    reuse = { seed, prep: parsePrep(r.prep) ?? refuse('bad') }
  }
  await sweep(db, now)
  for (let i = 0; i < 5; i++) {
    const old = await db.prepare('SELECT rev, data FROM duel WHERE a_hash = ?1').bind(hash).first<Row>()
    if (old) return JSON.parse(old.data) as Duel                      // resposta perdida: é o mesmo duelo
    const d = newDuel({ code: randomCode(), seed: newSeed(), hash, me, now, reuse })
    if (await insert(db, d, now, net)) return d
  }
  return refuse('busy')
}

/** O primeiro que pede abre a revanche; o outro ocupa a vaga que ficou. `next` é a chave de quem pede no duelo novo. */
async function rematch(db: Db, hash: string, code: string, next: string, now: number, net: string | null): Promise<Duel> {
  const old = await change(db, code, d => askRematch(d, hash, randomCode(), now)), to = old.next!.code
  const [me, foe] = old.a.hash === hash ? [old.a, old.b!] : [old.b!, old.a], who = { name: me.name, number: me.number }
  await sweep(db, now)                                    // pedido que venceu sem resposta: nasce outra vez no mesmo código
  for (let i = 0; i < 5; i++) {
    const got = await change(db, to, x => (x.rematch?.of === code ? join(x, next, who, now) : 'busy')).catch(e => { if (e instanceof Refuse && e.why === 'missing') return null; throw e })
    if (got) return got
    const d = newDuel({ code: to, seed: newSeed(), hash: next, me: who, now, rematch: { of: code, vs: foe.name } })
    if (await insert(db, d, now, net)) return d
  }
  return refuse('busy')
}

async function route(req: Request, db: Db, now: number): Promise<unknown> {
  const path = new URL(req.url).pathname.split('/').filter(Boolean).slice(2)      // depois de /api/duelo
  const post = req.method === 'POST'
  if (path.length === 0 ? !post : path.length === 1 ? req.method !== 'GET' : path.length !== 2 || !post) return refuse('missing')
  const hash = await hashOf(req)

  if (path.length === 0) {
    if (!hash) return refuse('denied')
    return viewOf(await create(db, hash, await readBody(req), now, await netOf(req, now)), hash, now)
  }
  const code = path[0].toUpperCase()
  if (!CODE_RE.test(code)) return refuse('missing')
  if (path.length === 1) {
    const { duel } = await load(db, code)
    if (now >= expiresAt(duel)) return refuse('expired')
    const v = hash ? viewOf(duel, hash, now) : 'denied'
    return v === 'denied' ? inviteOf(duel) : v
  }

  const act = path[1]
  if (!['entrar', 'preparo', 'ataque', 'defesa', 'computador', 'revanche'].includes(act)) return refuse('missing')
  if (!hash) return refuse('denied')
  const body = await readBody(req), n = body.n as number
  let f: (d: Duel) => Out
  if (act === 'revanche') {
    const next = typeof body.key === 'string' && KEY_RE.test(body.key) ? await sha256(body.key) : refuse('bad')
    return viewOf(await rematch(db, hash, code, next, now, await netOf(req, now)), next, now)
  }
  if (act === 'entrar') {
    const me = parsePlayer(body.me) ?? refuse('bad')
    f = d => join(d, hash, me, now)
  } else if (act === 'preparo') {
    const p = parsePrep(body) ?? refuse('bad')
    f = d => sendPrep(d, hash, p, now)
  } else if (act === 'ataque') {
    const nonce = body.nonce
    if (typeof nonce !== 'string' || !/^[\w-]{1,64}$/.test(nonce)) return refuse('bad')
    const d = await change(db, code, x => askAttack(x, hash, n, nonce, now))
    return { attack: (d.a.hash === hash ? d.b! : d.a).prep!.attacks[n], view: viewOf(d, hash, now) }
  } else if (act === 'defesa') {
    const x = parseDefense(body.defense) ?? refuse('bad')
    f = d => sendDefense(d, hash, n, x, now)
  } else {
    const rest = Array.isArray(body.rest) && body.rest.length <= 5 ? body.rest.map(x => parseDefense(x) ?? refuse('bad')) : refuse('bad')
    f = d => closeWithBot(d, hash, rest, now)
  }
  const d = await change(db, code, f)
  if (act === 'entrar') await sweep(db, now)            // depois: convite vencido responde expired, não missing
  return viewOf(d, hash, now)
}

export async function handle(req: Request, db: Db, now: number): Promise<Response> {
  try {
    return json(await route(req, db, now))
  } catch (e) {
    const why = e instanceof Refuse ? e.why : 'busy'
    if (!(e instanceof Refuse)) console.error('duelo', e instanceof Error ? e.message : e)
    return json({ error: why }, STATUS[why])
  }
}

// Regras do servidor do duelo (spec 2026-12-22-duelo-1v1, §6 e §9.2). Puro: recebe o duelo e o
// pedido, devolve o duelo novo, o MESMO objeto se nada muda, ou o erro. Guarda, valida e aplica
// a ordem; não simula nada.
import { POSSESSIONS, type SideNo } from '../src/engine/duelo/rules'
import type { DuelPlayer } from '../src/duelo/run'
import type { DuelDefense, DuelError, DuelInvite, DuelPrep, DuelView } from '../src/duelo/wire'

const DAY = 864e5
const INVITE = 7 * DAY, PREP = 7 * DAY, PLAY = 30 * DAY, KEEP = 30 * DAY, BOT = 3 * DAY

export interface Seat extends DuelPlayer {
  hash: string; side: SideNo; prep: DuelPrep | null; defs: DuelDefense[]
  asks: { n: number; nonce: string }[]                 // quantas vezes cada ataque foi pedido
  defendedAt: number | null
}
export interface Duel {
  code: string; seed: number; createdAt: number; joinedAt: number | null; readyAt: number | null; doneAt: number | null
  a: Seat; b: Seat | null
  rematch?: { of: string; vs: string }                 // é a revanche do duelo `of`, contra `vs`
  next?: { code: string; by: 'a' | 'b' }               // a revanche deste duelo
  net?: string                                         // marca da rede de quem criou (http.ts), só para o limite por hora
}
export type Out = Duel | DuelError

const seat = (hash: string, side: SideNo, me: DuelPlayer, prep: DuelPrep | null = null): Seat =>
  ({ ...me, hash, side, prep, defs: [], asks: [], defendedAt: null })
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const expiresAt = (d: Duel): number =>
  d.doneAt !== null ? d.doneAt + KEEP : d.readyAt !== null ? d.readyAt + PLAY : d.joinedAt !== null ? d.joinedAt + PREP : d.createdAt + INVITE

export function newDuel(o: { code: string; seed: number; hash: string; me: DuelPlayer; now: number; reuse?: { seed: number; prep: DuelPrep }; rematch?: Duel['rematch'] }): Duel {
  return {
    code: o.code, seed: o.reuse?.seed ?? o.seed, createdAt: o.now, joinedAt: null, readyAt: null, doneAt: null,
    a: seat(o.hash, o.reuse?.prep.side ?? 0, o.me, o.reuse?.prep), b: null, ...(o.rematch && { rematch: o.rematch }),
  }
}

const who = (d: Duel, hash: string): 'a' | 'b' | null => (d.a.hash === hash ? 'a' : d.b?.hash === hash ? 'b' : null)

export function join(d: Duel, hash: string, me: DuelPlayer, now: number): Out {
  if (now >= expiresAt(d)) return 'expired'
  if (who(d, hash)) return d
  if (d.b) return 'full'
  return { ...d, joinedAt: now, b: seat(hash, (1 - d.a.side) as SideNo, me) }
}

/** Acha quem pede, confere o prazo e troca a vaga dele pelo que `f` devolver. */
function move(d: Duel, hash: string, now: number, f: (me: Seat, foe: Seat | null) => Seat | DuelError): Out {
  const k = who(d, hash)
  if (!k) return 'denied'
  if (now >= expiresAt(d)) return 'expired'
  const me = d[k]!, next = f(me, k === 'a' ? d.b : d.a)
  return typeof next === 'string' ? next : next === me ? d : { ...d, [k]: next }
}

export function sendPrep(d: Duel, hash: string, p: DuelPrep, now: number): Out {
  const out = move(d, hash, now, me => (me.prep ? (same(me.prep, p) ? me : 'conflict') : p.side !== me.side ? 'bad' : { ...me, prep: p }))
  return typeof out !== 'string' && out.readyAt === null && out.a.prep && out.b?.prep ? { ...out, readyAt: now } : out
}

const validN = (n: number) => Number.isInteger(n) && n >= 0 && n < POSSESSIONS

export const askAttack = (d: Duel, hash: string, n: number, nonce: string, now: number): Out => move(d, hash, now, me => {
  if (!validN(n)) return 'bad'
  if (n < me.defs.length) return 'conflict'
  if (d.readyAt === null || n > me.defs.length) return 'early'
  const old = me.asks[n]
  if (old?.nonce === nonce) return me
  return { ...me, asks: [...me.asks.slice(0, n), { n: (old?.n ?? 0) + 1, nonce }] }
})

export function sendDefense(d: Duel, hash: string, n: number, x: DuelDefense, now: number): Out {
  const out = move(d, hash, now, me => {
    if (!validN(n) || x.bot) return 'bad'
    if (n < me.defs.length) return same(me.defs[n], x) ? me : 'conflict'
    if (d.readyAt === null || n > me.defs.length || !me.asks[n]) return 'early'
    const defs = [...me.defs, x]
    return { ...me, defs, defendedAt: defs.length >= POSSESSIONS ? now : null }
  })
  return finish(out, now)
}
const finish = (out: Out, now: number): Out =>
  (typeof out !== 'string' && out.doneAt === null && out.a.defs.length >= POSSESSIONS && out.b && out.b.defs.length >= POSSESSIONS ? { ...out, doneAt: now } : out)

/** Quem terminou e esperou três dias completa as posses que o outro não defendeu. */
export function closeWithBot(d: Duel, hash: string, rest: DuelDefense[], now: number): Out {
  const k = who(d, hash)
  if (!k) return 'denied'
  if (now >= expiresAt(d)) return 'expired'
  const me = d[k]!, fk = k === 'a' ? 'b' : 'a', foe = d[fk]
  if (d.doneAt !== null) return d
  if (!foe || me.defendedAt === null || now < me.defendedAt + BOT) return 'early'
  if (rest.length !== POSSESSIONS - foe.defs.length) return 'bad'
  return finish({ ...d, [fk]: { ...foe, defs: [...foe.defs, ...rest.map(x => ({ ...x, bot: true as const }))] } }, now)
}

/** Uma revanche por duelo: o primeiro que pede escolhe o código, o outro entra nela. */
export function askRematch(d: Duel, hash: string, code: string, now: number): Out {
  const by = who(d, hash)
  if (!by) return 'denied'
  if (now >= expiresAt(d)) return 'expired'
  if (d.doneAt === null) return 'early'
  return d.next ? d : { ...d, next: { code, by } }
}

const redos = (s: Seat): number[] => s.asks.flatMap((a, i) => (a.n > 1 ? [i] : []))

/** Só o que este lado já pode ver: os ataques do outro saem um a um, depois de defendidos. */
export function viewOf(d: Duel, hash: string, now: number): DuelView | 'denied' {
  const k = who(d, hash)
  if (!k) return 'denied'
  const me = d[k]!, foe = k === 'a' ? d.b : d.a, ready = d.readyAt !== null
  const open = foe && ready && foe.prep ? foe.prep : null
  return {
    code: d.code, seed: d.seed, now, expires: expiresAt(d), done: d.doneAt !== null,
    me: { name: me.name, number: me.number, side: me.side, prep: me.prep, defs: me.defs, redos: redos(me) },
    foe: foe && {
      name: foe.name, number: foe.number, side: foe.side, ready: foe.prep !== null, defended: foe.defs.length, redos: redos(foe),
      prep: open && { ver: open.ver, side: open.side, choices: open.choices, summary: open.summary, shots: open.shots, play: open.play },
      attacks: open ? open.attacks.slice(0, me.defs.length) : [],
      defs: foe.defs.length >= POSSESSIONS ? foe.defs : null,
    },
    botAt: d.doneAt === null && me.defendedAt !== null ? me.defendedAt + BOT : null,
    vs: d.rematch?.vs ?? null,
    next: d.next ? { code: d.next.code, mine: d.next.by === k } : null,
  }
}

export const inviteOf = (d: Duel): DuelInvite => 
  d.b ? { code: d.code, from: null, full: true } : { code: d.code, from: { name: d.a.name, number: d.a.number }, full: false }

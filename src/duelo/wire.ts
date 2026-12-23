// O que navegador e servidor trocam no duelo, e como cada campo é conferido.
// Todo parse devolve uma cópia só com os campos conhecidos, ou null.
import { validAttacks, type Attack, type Attrs, type Cmd, type Do, type End, type EndKind } from '../engine/duelo/clash'
import { DUEL_VER, POSSESSIONS, SEASONS, type SideNo } from '../engine/duelo/rules'
import { BALLS, ROUNDS } from '../engine/duelo/shots'
import { TEAMS } from '../data/teams'
import { PLAYERS } from '../data/players'
import { SLOT_ORDER, type Archetype, type Award, type Focus, type PlayoffRun, type SlotId } from '../engine/types'
import type { DuelChoices, DuelPlayer, DuelSeason, DuelSummary } from './run'

export interface DuelPrep {
  ver: number; side: SideNo; choices: DuelChoices; summary: DuelSummary; attacks: Attack[]
  shots: number[]                                      // cestas em cada rodada de arremesso
  play: number                                         // nota da jogada, 0 a 100
}
export interface DuelDefense { ver: number; cmds: Cmd[]; end: End; bot?: true }
export type DuelError = 'missing' | 'expired' | 'full' | 'denied' | 'bad' | 'early' | 'conflict' | 'busy' | 'offline'
export interface DuelView {
  code: string; seed: number; now: number; expires: number; done: boolean
  me: DuelPlayer & { side: SideNo; prep: DuelPrep | null; defs: DuelDefense[]; redos: number[] }
  foe: (DuelPlayer & {
    side: SideNo; ready: boolean; defended: number; redos: number[]
    prep: Omit<DuelPrep, 'attacks'> | null             // só com os dois prontos
    attacks: Attack[]                                  // só os que eu já defendi
    defs: DuelDefense[] | null                         // só quando ele terminou todas
  }) | null
  botAt: number | null                                 // a partir de quando posso fechar com o computador
  vs: string | null                                    // revanche: quem está sendo esperado
  next: { code: string; mine: boolean } | null         // revanche pedida, por mim ou pelo outro
}
/** `from` some quando a vaga é ocupada: estranho com o código não fica vendo o nome. */
export type DuelInvite = { code: string } & ({ from: DuelPlayer; full: false } | { from: null; full: true })

/** Seis caracteres, sem os que se confundem (0 O 1 I L). */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/
export const KEY_RE = /^[0-9a-f]{64}$/
export async function sha256(text: string): Promise<string> {
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(sum)].map(b => b.toString(16).padStart(2, '0')).join('')
}

type Obj = Record<string, unknown>
const obj = (x: unknown): Obj => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : fail())
const fail = (): never => { throw new Error('bad') }
const num = (x: unknown, lo: number, hi: number): number => (typeof x === 'number' && x >= lo && x <= hi ? x : fail())
const int = (x: unknown, lo: number, hi: number): number => (Number.isInteger(x) ? num(x, lo, hi) : fail())
const bool = (x: unknown): boolean => (typeof x === 'boolean' ? x : fail())
const one = <T extends string>(x: unknown, of: readonly T[]): T => (of.includes(x as T) ? (x as T) : fail())
const list = <T>(x: unknown, lo: number, hi: number, f: (v: unknown) => T): T[] =>
  (Array.isArray(x) && x.length >= lo && x.length <= hi ? x.map(f) : fail())
const attempt = <T>(f: () => T): T | null => { try { return f() } catch { return null } }

const FOCI: Focus[] = ['scoring', 'defense', 'leadership', 'health']
const RUNS: PlayoffRun[] = ['missed', 'r1', 'semi', 'conf', 'finals', 'champion']
const AWARDS: Award[] = ['allstar', 'mvp', 'dpoy', 'scoring', 'fmvp', 'ring', 'roy', 'mip']
const ARCHETYPES: Archetype[] = ['PG', 'SG', 'SF', 'PF', 'C']
const DOS: Do[] = ['left', 'right', 'stop', 'contest', 'steal']
const KINDS: EndKind[] = ['steal', 'block', 'foul', 'made', 'miss']

const attrs = (x: unknown): Attrs => { const o = obj(x); return Object.fromEntries(SLOT_ORDER.map(s => [s, int(o[s], 1, 99)])) as Attrs }
const attack = (x: unknown): Attack => {
  const o = obj(x)
  return { dribbles: list(o.dribbles, 1, 3, v => v as Attack['dribbles'][number]), finish: o.finish as Attack['finish'] }   // nomes conferidos por validAttacks
}

export const parsePlayer = (x: unknown): DuelPlayer | null => attempt(() => {
  const o = obj(x)
  if (typeof o.name !== 'string' || o.name.length > 200) return fail()
  const name = o.name.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}]/gu, '').trim()
  return name.length >= 2 && name.length <= 22 ? { name, number: int(o.number, 0, 99) } : fail()
})

function choices(x: unknown): DuelChoices {
  const o = obj(x), draft = list(o.draft, 8, 10, v => one(v, [...SLOT_ORDER, 'reroll'] as const))
  const slots = draft.filter((d): d is SlotId => d !== 'reroll')
  if (slots.length !== 8 || new Set(slots).size !== 8) fail()
  return {
    draft, offer: int(o.offer, 0, 2),
    seasons: list(o.seasons, SEASONS, SEASONS, v => { const s = obj(v); return { focus: one(s.focus, FOCI), event: s.event === null ? null : one(s.event, ['a', 'b'] as const) } }),
  }
}
function season(x: unknown): DuelSeason {
  const o = obj(x)
  return {
    ppg: num(o.ppg, 0, 100), rpg: num(o.rpg, 0, 60), apg: num(o.apg, 0, 60), games: int(o.games, 0, 82), wins: int(o.wins, 0, 82),
    run: one(o.run, RUNS), awards: list(o.awards, 0, AWARDS.length, v => one(v, AWARDS)), teamId: one(o.teamId, TEAMS.map(t => t.id)),
    focus: one(o.focus, FOCI), note: num(o.note, -200, 400), before: attrs(o.before), after: attrs(o.after),
  }
}
function summary(x: unknown): DuelSummary {
  const o = obj(x), ids = PLAYERS.map(p => p.id)
  return {
    picks: list(o.picks, 8, 8, v => { const p = obj(v); return { playerId: one(p.playerId, ids), slot: one(p.slot, SLOT_ORDER) } }),
    archetype: one(o.archetype, ARCHETYPES), seasons: list(o.seasons, SEASONS, SEASONS, season), attrs: attrs(o.attrs),
  }
}
export const parsePrep = (x: unknown): DuelPrep | null => attempt(() => {
  const o = obj(x), attacks = list(o.attacks, POSSESSIONS, POSSESSIONS, attack)
  if (!validAttacks(attacks)) return fail()
  return {
    ver: int(o.ver, DUEL_VER, DUEL_VER), side: int(o.side, 0, 1) as SideNo, choices: choices(o.choices), summary: summary(o.summary), attacks,
    shots: list(o.shots, ROUNDS, ROUNDS, v => int(v, 0, BALLS)), play: int(o.play, 0, 100),
  }
})

function end(x: unknown): End {
  const o = obj(x), kind = one(o.kind, KINDS), pts = int(o.pts, 0, 3), base = { kind, pts, open: bool(o.open), bit: bool(o.bit) }
  if (kind === 'foul') {
    const ft = list(o.ft, 2, 2, bool) as [boolean, boolean]
    return +ft[0] + +ft[1] === pts ? { ...base, ft } : fail()
  }
  return (kind === 'made' ? pts >= 2 : pts === 0) ? base : fail()
}
export const parseDefense = (x: unknown): DuelDefense | null => attempt(() => {
  const o = obj(x), cmds = list(o.cmds, 0, 400, v => { const c = obj(v); return { at: int(c.at, 0, 400), do: one(c.do, DOS) } })
  if (cmds.some((c, i) => i > 0 && c.at < cmds[i - 1].at)) return fail()
  return { ver: int(o.ver, 1, 1e6), cmds, end: end(o.end), ...(o.bot === true && { bot: true as const }) }
})

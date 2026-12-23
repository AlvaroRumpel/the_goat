// Embate do duelo (spec 2026-12-22-duelo-1v1, §5). Puro: passos fixos de 50 ms, comandos gravados
// como (passo, ação), sorte só do Rng injetado. Derivado da Muralha (engine/minigames/defense.ts), que não muda.
// Mexeu em regra, constante ou ordem de sorteio: suba DUEL_VER (rules.ts).
import { createRng } from '../rng'
import { attrMods, freeThrowP } from '../minigames/common'
import { computeArchetype, computeOverall } from '../draft'
import { POSSESSIONS } from './rules'
import type { Build, Rng, SlotId } from '../types'

export type Dribble = 'crossL' | 'crossR' | 'spin' | 'hesi' | 'legs'
export type Finish = 'shoot' | 'driveL' | 'driveR' | 'pumpFake'
export interface Attack { dribbles: Dribble[]; finish: Finish | null }
export type Do = 'left' | 'right' | 'stop' | 'contest' | 'steal'
export interface Cmd { at: number; do: Do }
export type EndKind = 'steal' | 'block' | 'foul' | 'made' | 'miss'
export interface End { kind: EndKind; pts: number; open: boolean; bit: boolean; ft?: [boolean, boolean] }
export interface Move { kind: Dribble | Finish; at: number; dur: number; from: number; to: number; dist: number }
export interface State {
  n: number                    // passo
  attX: number; defX: number; attDist: number
  vx: -1 | 0 | 1
  move: Move | null; idx: number
  boost: boolean               // o próximo movimento sai de "entre as pernas"
  exposed: number              // s: bola ao alcance
  armed: number; cool: number  // s: mão erguida; descanso depois dela
  stun: number                 // s: defensor batido, preso ou no ar
  why: 'froze' | 'whiff' | 'bit' | null
  tries: number; lift: number  // 0 a 1: pés dele fora do chão (o sinal de que sobe de verdade)
  end: End | null
}

export const DT = 0.05
export const LEAD = 0.7                       // s: ele chega batendo bola antes do primeiro drible
const COURT = 2.4
const SPEED = 3.2                             // m/s do deslize, como na Muralha
export const ARM = 0.7, ARM_COOL = 0.3
const ARMED_SLIDE = 0.45                      // de mão erguida os pés pesam
const FREEZE = 0.55, WHIFF = 0.55
const REACH = 1.15                            // m: distância lateral em que dá para tocar na bola

// dur s · dx m · quanto tempo a bola fica à mostra
const D: Record<Dribble, { dur: number; dx: number; exp: number }> = {
  crossL: { dur: 0.5, dx: -1.4, exp: 0.3 },
  crossR: { dur: 0.5, dx: 1.4, exp: 0.3 },
  spin: { dur: 0.75, dx: 1.7, exp: 0 },
  hesi: { dur: 0.65, dx: 0, exp: 0 },
  legs: { dur: 0.5, dx: 0, exp: 0.5 },
}
const BOOST = { dur: 0.84, dx: 1.25 }
// tempos das finalizações (s). Quem finta e quem arremessa começam iguais; só o arremesso tira o pé do chão
export const F = { drive: 0.55, driveDx: 1.45, rim: 0.3, jump: 0.25, release: 0.75, fake: 0.5, fakeJump: 0.75, fakeRelease: 1.15 }

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const c01 = (v: number) => clamp(v, 0, 1)

export type Attrs = Record<SlotId, number>
export interface Side { attrs: Attrs; speed: number; stealP: number; blockP: number; keep: number; pace: number; ft: number }
export function sideOf(attrs: Attrs): Side {
  const b: Build = { attributes: attrs, picks: [], archetype: computeArchetype(attrs), overall: computeOverall(attrs) }
  const m = attrMods(b, 26)
  return { attrs, speed: m.speed, stealP: m.stealP, blockP: m.blockP, keep: m.stripResist, pace: 1 + (attrs.handles - 80) * 0.005, ft: freeThrowP(b.overall) }
}

export const start = (): State => ({
  n: 0, attX: 0, defX: 0, attDist: 7.5, vx: 0, move: null, idx: 0, boost: false, exposed: 0,
  armed: 0, cool: 0, stun: 0, why: null, tries: 0, lift: 0, end: null,
})

const gap = (s: State) => Math.abs(s.attX - s.defX)
/** 1 = colado na frente; 0 = longe demais para atrapalhar. */
export const cover = (s: State) => c01((1.15 - gap(s)) / 0.75)
export const PTS: Record<Finish, number> = { shoot: 3, driveL: 2, driveR: 2, pumpFake: 2 }

// chance = base + habilidade − marcação (§5.4)
const BASE: Record<'shoot' | 'drive' | 'fake', { open: number; tight: number }> = {
  shoot: { open: 0.65, tight: 0.4 }, drive: { open: 0.82, tight: 0.2 }, fake: { open: 0.9, tight: 0.38 },
}
const skill = (v: number) => (v - 80) * 0.008

function finish(s: State, f: Finish, A: Side, Df: Side, rng: Rng): State {
  const drive = f === 'driveL' || f === 'driveR'
  const key = drive ? 'drive' : f === 'shoot' ? 'shoot' : 'fake'
  const { open, tight } = BASE[key]
  const bit = s.why === 'bit'
  const hand = s.armed > 0 && s.stun <= 0
  // na infiltração basta o corpo; no arremesso, sem a mão erguida a marcação vale um terço
  const k = s.stun > 0 ? 0 : cover(s) * (drive || hand ? 1 : 0.35)
  if (hand && k > 0.6 && rng.chance(Df.blockP * (drive ? 0.3 : 0.2))) return { ...s, end: { kind: 'block', pts: 0, open: false, bit } }
  const p = clamp(open - (open - tight + skill(Df.attrs.defense) * 1.5) * k + skill(A.attrs[drive ? 'finishing' : f === 'shoot' ? 'three' : 'clutch']), 0.05, 0.95)
  const made = rng.chance(p)
  return { ...s, end: { kind: made ? 'made' : 'miss', pts: made ? PTS[f] : 0, open: k < 0.4, bit } }
}
function foul(s: State, A: Side, rng: Rng, bit: boolean): State {
  const ft: [boolean, boolean] = [rng.chance(A.ft), rng.chance(A.ft)]
  return { ...s, end: { kind: 'foul', pts: +ft[0] + +ft[1], open: false, bit, ft } }
}

/** Um comando do defensor. */
export function act(s: State, d: Do, A: Side, Df: Side, rng: Rng): State {
  if (s.end) return s
  if (d === 'left' || d === 'right' || d === 'stop') return { ...s, vx: d === 'left' ? -1 : d === 'right' ? 1 : 0 }
  if (s.stun > 0) return s
  if (d === 'contest') return s.armed > 0 || s.cool > 0 ? s : { ...s, armed: ARM }
  if (s.exposed > 0 && gap(s) <= REACH && rng.chance(Df.stealP / A.keep)) return { ...s, end: { kind: 'steal', pts: 0, open: false, bit: false } }
  if (s.tries >= 1) return foul({ ...s, tries: 2 }, A, rng, false)
  return { ...s, tries: 1, stun: WHIFF, armed: 0, why: 'whiff' }
}

const isFinish = (k: Move['kind']): k is Finish => k in PTS

/** Um passo de 50 ms. Sem movimento na lista (montagem), ele fica batendo bola. */
export function step(s0: State, atk: Attack, A: Side, Df: Side, rng: Rng, lead = LEAD): State {
  if (s0.end) return s0
  const s: State = { ...s0, n: s0.n + 1 }
  s.exposed = Math.max(0, s.exposed - DT)
  s.cool = Math.max(0, s.cool - DT)
  if (s.armed > 0) { s.armed = Math.max(0, s.armed - DT); if (!s.armed) s.cool = ARM_COOL }
  if (s.stun > 0) { s.stun = Math.max(0, s.stun - DT); if (!s.stun && s.why !== 'bit') s.why = null }
  else if (s.vx) s.defX = clamp(s.defX + s.vx * SPEED * Df.speed * (s.armed > 0 ? ARMED_SLIDE : 1) * DT, -COURT - 0.4, COURT + 0.4)

  const now = s.n * DT
  if (!s.move) {
    if (now < lead) return s
    const kind = atk.dribbles[s.idx] ?? (s.idx === atk.dribbles.length ? atk.finish : null)
    if (!kind) return s
    s.move = launch(s, kind, now, A)
    s.idx++
    s.boost = kind === 'legs'
    if (!isFinish(kind)) s.exposed = D[kind].exp * (s0.boost ? BOOST.dur : 1)
  }
  const m = s.move, t = now - m.at + DT
  // sai rápido e freia: quem reage tarde perde o começo
  const e = 1 - (1 - c01(t / m.dur)) ** 2
  s.attX = m.from + (m.to - m.from) * e
  if (!isFinish(m.kind)) {
    s.attDist = m.dist - 0.7 * c01(t / m.dur)
    // hesitação: no meio dela, quem ainda está correndo trava
    if (m.kind === 'hesi' && s.vx && s.stun <= 0 && t >= m.dur * 0.5 && t - DT < m.dur * 0.5) { s.stun = FREEZE; s.why = 'froze' }
    if (t >= m.dur - 1e-9) s.move = null
    return s
  }
  if (m.kind === 'driveL' || m.kind === 'driveR') {
    s.attDist = m.dist - (m.dist - 3.4) * c01(t / m.dur) - 2.2 * c01((t - m.dur) / F.rim)
    return t >= m.dur - 1e-9 ? finish(s, m.kind, A, Df, rng) : s
  }
  const fake = m.kind === 'pumpFake'
  s.lift = c01((t - (fake ? F.fakeJump : F.jump)) / 0.35)
  if (fake && s.why !== 'bit' && t >= F.fake && t - DT < F.fake && s.armed > 0 && s.stun <= 0) {
    s.why = 'bit'; s.armed = 0; s.stun = F.fakeRelease - F.fake + 0.1
    if (rng.chance(0.2)) return foul(s, A, rng, true)
  }
  return t >= (fake ? F.fakeRelease : F.release) - 1e-9 ? finish(s, m.kind, A, Df, rng) : s
}

function launch(s: State, kind: Move['kind'], at: number, A: Side): Move {
  const k = s.boost ? BOOST : { dur: 1, dx: 1 }
  const base = { kind, at, from: s.attX, dist: s.attDist }
  if (isFinish(kind)) {
    const dx = kind === 'driveL' ? -F.driveDx : kind === 'driveR' ? F.driveDx : 0
    return { ...base, dur: dx ? F.drive * k.dur : 1, to: clamp(s.attX + dx * (s.boost ? 1.03 : 1), -COURT - 0.6, COURT + 0.6) }
  }
  const d = D[kind], dir = kind === 'spin' && s.attX > 0 ? -1 : 1      // giro sempre volta para o meio
  return { ...base, dur: d.dur * k.dur / A.pace, to: clamp(s.attX + d.dx * dir * k.dx, -COURT, COURT) }
}

export const seedOf = (seed: number, side: 0 | 1, poss: number) => (Math.imul(seed, 2654435761) ^ (side * 7919 + poss * 104729 + 17)) >>> 0

export interface Play { attack: Attack; cmds: Cmd[]; frames: State[]; end: End }
/** Posse inteira. `driver` é a defesa: devolve os comandos daquele instante. */
export function runPossession(attack: Attack, A: Side, Df: Side, seed: number, driver: (s: State) => Do[]): Play {
  const rng = createRng(seed), cmds: Cmd[] = []
  let s = start()
  const frames = [s]
  while (!s.end && s.n < 400) {
    for (const d of driver(s)) { cmds.push({ at: s.n, do: d }); s = act(s, d, A, Df, rng) }
    s = step(s, attack, A, Df, rng)
    frames.push(s)
  }
  return { attack, cmds, frames, end: s.end! }
}
/** Refaz uma posse gravada. */
export const replay = (cmds: Cmd[]) => (s: State): Do[] => cmds.filter(c => c.at === s.n).map(c => c.do)
export const idle = (): Do[] => []

/** Defesa do computador, mediana: enxerga com atraso, às vezes chuta, às vezes lê. Tem sorte própria. */
export function botDefense(seed: number): (s: State) => Do[] {
  const rng = createRng((seed ^ 0x5bd1e995) >>> 0)
  const seen: State[] = []
  let vx: Do = 'stop', key = '', mind = { react: 6, steal: false, guess: false, read: true }, fired = false, jumped = false
  return s => {
    seen.push(s)
    const out: Do[] = []
    const k = s.move ? s.idx + s.move.kind : ''
    if (k !== key) {
      key = k; fired = false; jumped = false
      const legs = s.move?.kind === 'legs'
      mind = { react: rng.int(5, 8), steal: rng.chance(legs ? 0.32 : 0.16), guess: rng.chance(0.4), read: rng.chance(0.5) }
    }
    const past = seen[Math.max(0, seen.length - 1 - mind.react)]
    const m = s.move, age = m ? s.n - Math.round(m.at / DT) : 0
    const d = past.attX - s.defX
    let want: Do = d > 0.3 ? 'right' : d < -0.3 ? 'left' : 'stop'
    if (m?.kind === 'hesi' && mind.read && age >= 4) want = 'stop'
    if (want !== vx) { vx = want; out.push(want) }
    if (m && mind.steal && !fired && s.exposed > 0 && age >= mind.react) { fired = true; out.push('steal') }
    if (m && (m.kind === 'shoot' || m.kind === 'pumpFake') && !jumped) {
      if (mind.guess ? age >= 5 : past.lift > 0) { jumped = true; out.push('contest') }
    }
    // caiu no chute cedo e não era finta: a mão já está erguida; na finta limpa, contesta quando ele sobe
    if (m?.kind === 'pumpFake' && mind.guess && jumped && s.why !== 'bit' && past.lift > 0 && s.armed <= 0) out.push('contest')
    return out
  }
}

const DRIBBLES: Dribble[] = ['crossL', 'crossR', 'spin', 'hesi', 'legs']
const FINISHES: Finish[] = ['shoot', 'driveL', 'driveR', 'pumpFake']
/** Os ataques do computador, com pelo menos duas finalizações diferentes. */
export function botAttacks(seed: number, n = POSSESSIONS): Attack[] {
  const rng = createRng(seed)
  const one = (): Attack => {
    const dribbles: Dribble[] = []
    for (let i = rng.int(2, 3); i > 0; i--) dribbles.push(rng.pick(DRIBBLES.filter(d => d !== dribbles.at(-1))))
    return { dribbles, finish: rng.pick(FINISHES) }
  }
  const all = Array.from({ length: n }, one)
  while (new Set(all.map(a => a.finish)).size < 2) all[n - 1] = one()
  return all
}

/** 1 a 3 dribles, nenhum repetido em seguida, e uma finalização. */
export const validAttack = (a: Attack): boolean =>
  a.dribbles.length >= 1 && a.dribbles.length <= 3 &&
  a.dribbles.every((d, i) => DRIBBLES.includes(d) && d !== a.dribbles[i - 1]) && FINISHES.includes(a.finish as Finish)
/** Os de um lado: todos válidos, com pelo menos duas finalizações diferentes. */
export const validAttacks = (as: Attack[]): boolean =>
  as.length === POSSESSIONS && as.every(validAttack) && new Set(as.map(a => a.finish)).size > 1
export const points = (ds: { end: End }[]): number => ds.reduce((n, d) => n + d.end.pts, 0)

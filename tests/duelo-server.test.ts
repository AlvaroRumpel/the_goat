import { describe, expect, test } from 'vitest'
import { askAttack, closeWithBot, expiresAt, inviteOf, join, newDuel, sendDefense, sendPrep, viewOf, type Duel, type Out } from '../server/duel'
import { parseDefense, parsePlayer, parsePrep, type DuelView } from '../src/duelo/wire'
import type { SideNo } from '../src/engine/duelo/rules'
import { defenseOf, DIA, prepOf, SEED } from './helpers/duelo-server'

const T = 1_800_000_000_000, A = 'hash-a', B = 'hash-b', C = 'hash-c'
const ana = { name: 'Ana', number: 7 }, rafa = { name: 'Rafa', number: 8 }
const ok = (o: Out): Duel => { if (typeof o === 'string') throw new Error(o); return o }
const view = (d: Duel, h: string, now = T): DuelView => { const v = viewOf(d, h, now); if (v === 'denied') throw new Error(v); return v }
const open = () => newDuel({ code: 'ABC234', seed: SEED, hash: A, me: ana, now: T })
const both = () => ok(join(open(), B, rafa, T))
const ready = () => ok(sendPrep(ok(sendPrep(both(), A, prepOf(0), T)), B, prepOf(1), T))
/** `h` defende as posses de 0 até `upTo`. */
const defend = (d: Duel, h: string, side: SideNo, upTo = 3, now = T): Duel => {
  for (let n = view(d, h, now).me.defs.length; n < upTo; n++) d = ok(sendDefense(ok(askAttack(d, h, n, 'x' + n, now)), h, n, defenseOf(side, n), now))
  return d
}

test('vaga: a mesma chave volta para a mesma vaga; um terceiro fica de fora', () => {
  const d = both()
  expect(join(d, B, rafa, T)).toBe(d)
  expect(join(d, A, ana, T)).toBe(d)
  expect(join(d, C, ana, T)).toBe('full')
  expect(join(open(), A, rafa, T)).toMatchObject({ b: null })      // o criador no próprio link não vira adversário
})

test('convite mostra só quem desafiou', () => {
  expect(inviteOf(open())).toEqual({ code: 'ABC234', from: ana, full: false })
  expect(inviteOf(ready())).toEqual({ code: 'ABC234', from: null, full: true })     // com a vaga ocupada, estranho não vê o nome
})

test('preparo: uma vez só, do lado certo; repetir igual não muda nada', () => {
  const d = ok(sendPrep(both(), A, prepOf(0), T))
  expect(sendPrep(d, A, prepOf(0), T)).toBe(d)
  expect(sendPrep(d, A, { ...prepOf(0), attacks: prepOf(1).attacks }, T)).toBe('conflict')
  expect(sendPrep(d, B, prepOf(0), T)).toBe('bad')
  expect(sendPrep(d, C, prepOf(1), T)).toBe('denied')
})

test('quem criou pode se preparar antes de alguém entrar', () => {
  const d = ok(sendPrep(open(), A, prepOf(0), T))
  expect(d.readyAt).toBeNull()
  expect(ok(sendPrep(ok(join(d, B, rafa, T)), B, prepOf(1), T + 5)).readyAt).toBe(T + 5)
})

test('ataque do outro: só com os dois prontos, na ordem', () => {
  expect(askAttack(both(), B, 0, 'x', T)).toBe('early')
  expect(askAttack(ready(), B, 1, 'x', T)).toBe('early')
  expect(typeof askAttack(ready(), B, 0, 'x', T)).toBe('object')
  expect(askAttack(defend(ready(), B, 1, 1), B, 0, 'x', T)).toBe('conflict')   // já defendida
  expect(askAttack(defend(ready(), B, 1), B, 3, 'x', T)).toBe('bad')
})

test('defender sem ter pedido o ataque não vale', () => {
  expect(sendDefense(ready(), B, 0, defenseOf(1, 0), T)).toBe('early')
})

test('pedir de novo com outro nonce marca que refez a posse; com o mesmo, não', () => {
  const once = ok(askAttack(ready(), B, 0, 'x', T)), same = ok(askAttack(once, B, 0, 'x', T)), again = ok(askAttack(once, B, 0, 'y', T))
  expect(same).toBe(once)
  expect(view(once, B).me.redos).toEqual([])
  expect(view(again, B).me.redos).toEqual([0])
  expect(view(again, A).foe!.redos).toEqual([0])
})

test('defesa: a primeira gravada fica; repetida igual não muda; diferente é conflito', () => {
  const d = defend(ready(), B, 1, 1)
  expect(sendDefense(d, B, 0, defenseOf(1, 0), T)).toBe(d)
  expect(sendDefense(d, B, 0, { ...defenseOf(1, 0), cmds: [] , end: { kind: 'steal', pts: 0, open: false, bit: false } }, T)).toBe('conflict')
})

test('jogador não consegue se passar pelo computador', () => {
  const d = ok(askAttack(ready(), B, 0, 'x', T))
  expect(sendDefense(d, B, 0, { ...defenseOf(1, 0), bot: true }, T)).toBe('bad')
})

test('a visão nunca traz ataque que ainda não defendi', () => {
  const d = defend(ready(), B, 1, 2), v = view(d, B)
  expect(v.foe!.attacks).toEqual(prepOf(0).attacks.slice(0, 2))
  expect(v.foe!.prep).not.toHaveProperty('attacks')
  expect(v.foe!.prep).toMatchObject({ shots: [4, 2], play: 71 })
  expect(view(ok(sendPrep(both(), A, prepOf(0), T)), B).foe).toMatchObject({ ready: true, prep: null, attacks: [] })
})

test('hash de chave nunca sai na visão', () => {
  for (const h of [A, B]) expect(JSON.stringify(view(defend(ready(), B, 1), h))).not.toMatch(/hash/)
})

test('defesas do outro só aparecem com as três', () => {
  expect(view(defend(ready(), B, 1, 2), A).foe).toMatchObject({ defended: 2, defs: null })
  expect(view(defend(ready(), B, 1), A).foe!.defs).toHaveLength(3)
})

test('termina quando as seis posses existem, em qualquer ordem', () => {
  const one = defend(ready(), B, 1)
  expect(view(one, A).done).toBe(false)
  const end = defend(one, A, 0, 3, T + 9)
  expect(view(end, B, T + 9).done).toBe(true)
  expect(end.doneAt).toBe(T + 9)
  expect(view(defend(defend(ready(), A, 0), B, 1), A).done).toBe(true)
})

describe('fechar com o computador', () => {
  const half = () => defend(defend(ready(), B, 1, 1), A, 0)
  const rest = [1, 2].map(n => ({ ...defenseOf(1, n), bot: true as const }))
  test('só depois de 3 dias da minha última defesa, e completa só o que falta', () => {
    expect(view(half(), A).botAt).toBe(T + 3 * DIA)
    expect(closeWithBot(half(), A, rest, T + 3 * DIA - 1)).toBe('early')
    const d = ok(closeWithBot(half(), A, rest, T + 3 * DIA))
    expect(view(d, A, T + 3 * DIA)).toMatchObject({ done: true, botAt: null })
    expect(d.b!.defs.map(x => !!x.bot)).toEqual([false, true, true])
    expect(closeWithBot(d, A, rest, T + 3 * DIA)).toBe(d)
    expect(askAttack(d, B, 2, 'z', T + 3 * DIA)).toBe('conflict')
    expect(sendDefense(d, B, 2, defenseOf(1, 2), T + 3 * DIA)).toBe('conflict')
  })
  test('quem não terminou não fecha, e a conta de posses tem de bater', () => {
    expect(closeWithBot(half(), B, rest, T + 3 * DIA)).toBe('early')
    expect(closeWithBot(half(), A, rest.slice(1), T + 3 * DIA)).toBe('bad')
    expect(view(ready(), A).botAt).toBeNull()
  })
})

test('prazos do §6: 7, 7, 30 e 30 dias, cada um do seu marco', () => {
  expect(expiresAt(open())).toBe(T + 7 * DIA)
  expect(expiresAt(ok(join(open(), B, rafa, T + DIA)))).toBe(T + 8 * DIA)
  const d = ok(sendPrep(ok(sendPrep(both(), A, prepOf(0), T)), B, prepOf(1), T + 2 * DIA))
  expect(expiresAt(d)).toBe(T + 32 * DIA)
  expect(expiresAt(defend(defend(d, B, 1, 3, T + 3 * DIA), A, 0, 3, T + 4 * DIA))).toBe(T + 34 * DIA)
})

test('duelo vencido recusa tudo', () => {
  const late = T + 7 * DIA
  expect(join(open(), B, rafa, late)).toBe('expired')
  expect(sendPrep(both(), A, prepOf(0), late)).toBe('expired')
  expect(askAttack(ready(), B, 0, 'x', T + 30 * DIA)).toBe('expired')
})

test('reaproveitar: mesma seed e meu lado de antes; o convidado fica com o outro', () => {
  const d = newDuel({ code: 'XYZ789', seed: 1, hash: A, me: rafa, now: T, reuse: { seed: SEED, prep: prepOf(1) } })
  expect(view(d, A).me).toMatchObject({ side: 1, prep: prepOf(1) })
  expect(view(ok(join(d, B, ana, T)), B)).toMatchObject({ seed: SEED, me: { side: 0 } })
})

describe('validação do que chega', () => {
  test('nome aparado, sem caractere invisível, 2 a 22; número inteiro de 0 a 99', () => {
    expect(parsePlayer({ name: '  Zé\u0000 Maria\n', number: 0, extra: 1 })).toEqual({ name: 'Zé Maria', number: 0 })
    expect(parsePlayer({ name: '<b>🏀 ok</b>', number: 99 })).toEqual({ name: '<b>🏀 ok</b>', number: 99 })
    for (const x of [null, 3, {}, { name: 'A', number: 1 }, { name: 'a'.repeat(23), number: 1 }, { name: 'Ana', number: 1.5 }, { name: 'Ana', number: 100 }, { name: 'Ana', number: '7' }, { name: '\u200b\u200b\u200b', number: 7 }]) expect(parsePlayer(x)).toBeNull()
  })
  test('preparo de verdade passa inteiro e sem campo a mais', () => {
    expect(parsePrep(JSON.parse(JSON.stringify(prepOf(0))))).toEqual(prepOf(0))
    expect(parsePrep({ ...prepOf(0), lixo: 'x'.repeat(50) })).toEqual(prepOf(0))
    expect(JSON.stringify(prepOf(0)).length).toBeLessThan(8000)
  })
  type P = ReturnType<typeof prepOf>
  const bad: [string, (p: P) => unknown][] = [
    ['nada', () => null],
    ['lado 2', p => ({ ...p, side: 2 })],
    ['sem versão', p => ({ ...p, ver: undefined })],
    ['nove roubos', p => { p.choices.draft.push('three'); return p }],
    ['slot repetido', p => { p.choices.draft[1] = p.choices.draft[0]; return p }],
    ['três resorteios', p => { p.choices.draft.unshift('reroll', 'reroll', 'reroll'); return p }],
    ['oferta 3', p => { p.choices.offer = 3; return p }],
    ['quatro temporadas', p => { p.summary.seasons.push(p.summary.seasons[0]); return p }],
    ['foco inventado', p => { p.choices.seasons[0].focus = 'sono' as never; return p }],
    ['pontos NaN', p => { p.summary.seasons[0].ppg = NaN; return p }],
    ['atributo 120', p => { p.summary.attrs.three = 120; return p }],
    ['atributo faltando', p => { delete (p.summary.attrs as Partial<P['summary']['attrs']>).clutch; return p }],
    ['time inexistente', p => { p.summary.seasons[0].teamId = 'zzz'; return p }],
    ['lenda inexistente', p => { p.summary.picks[0].playerId = 'constructor'; return p }],
    ['dois ataques', p => ({ ...p, attacks: p.attacks.slice(1) })],
    ['mesma finalização nos três', p => ({ ...p, attacks: p.attacks.map(a => ({ ...a, finish: 'shoot' })) })],
    ['sem arremessos', p => ({ ...p, shots: undefined })],
    ['uma rodada só', p => ({ ...p, shots: [3] })],
    ['seis cestas em cinco bolas', p => ({ ...p, shots: [6, 0] })],
    ['jogada acima de 100', p => ({ ...p, play: 101 })],
    ['jogada quebrada', p => ({ ...p, play: 50.5 })],
    ['versão antiga', p => ({ ...p, ver: 1 })],
    ['ataque sem lista', p => ({ ...p, attacks: [1, 2, 3] })],
  ]
  test.each(bad)('preparo recusado: %s', (_n, f) => expect(parsePrep(f(prepOf(0)))).toBeNull())

  const def = (o: object) => ({ ...defenseOf(1, 0), ...o })
  test('defesa de verdade passa', () => { for (let n = 0; n < 3; n++) expect(parseDefense(JSON.parse(JSON.stringify(defenseOf(1, n))))).toEqual(defenseOf(1, n)) })
  test.each<[string, object]>([
    ['pontos em roubo', { end: { kind: 'steal', pts: 3, open: false, bit: false } }],
    ['cesta de 1', { end: { kind: 'made', pts: 1, open: false, bit: false } }],
    ['cesta de 4', { end: { kind: 'made', pts: 4, open: false, bit: false } }],
    ['falta sem lance livre', { end: { kind: 'foul', pts: 1, open: false, bit: false } }],
    ['lance livre não soma', { end: { kind: 'foul', pts: 2, open: false, bit: false, ft: [true, false] } }],
    ['401 comandos', { cmds: Array.from({ length: 401 }, (_, i) => ({ at: i, do: 'steal' })) }],
    ['passo para trás', { cmds: [{ at: 5, do: 'left' }, { at: 4, do: 'stop' }] }],
    ['passo quebrado', { cmds: [{ at: 1.5, do: 'left' }] }],
    ['comando inventado', { cmds: [{ at: 1, do: 'voar' }] }],
  ])('defesa recusada: %s', (_n, o) => expect(parseDefense(def(o))).toBeNull())
})


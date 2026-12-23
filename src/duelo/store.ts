// Save do duelo no aparelho: uma chave por código, separada da carreira (thegoat:v7 só é LIDO, pelo idioma).
import { STORAGE_KEY } from '../state'
import type { Lang } from '../i18n'
import type { Attack } from '../engine/duelo/clash'
import type { SideNo } from '../engine/duelo/rules'
import type { DuelPlayer, Run } from './run'
import type { DuelStep } from './step'
import { sha256, type DuelDefense, type DuelPrep, type DuelView } from './wire'

export interface DuelLocal {
  code: string; key: string; seed: number; side: SideNo; me: DuelPlayer; foe: string | null
  run: Run | null                 // some quando o preparo é aceito pelo servidor
  attacks: Attack[]               // rascunho
  shots?: boolean[][]             // bolas já arremessadas, por rodada
  play?: number                   // nota da jogada
  seen?: number                   // desafios fechados, na ordem: duas rodadas e a jogada
  prep: DuelPrep | null
  invited: boolean; compared: boolean; watched: number   // telas já vistas
  vs?: DuelView['vs']; next?: DuelView['next']           // é revanche contra `vs`; a revanche deste duelo
  over: boolean                   // venceu sem fim, ou foi apagado do servidor
  pending?: { n: number; defense: DuelDefense }          // defesa jogada e ainda não aceita pelo servidor
  last?: DuelStep                 // última tela vista: é a situação que a Home mostra
  at: number
}

const DUEL = 'thegoat:duelo:', PENDING = 'thegoat:duelo-chave:', LANG = 'thegoat:duelo-lang', OPEN = 'thegoat:duelo-open'
const attempt = <T>(f: () => T, or: T): T => { try { return f() } catch { return or } }

/** Testa com folga: um duelo no meio das temporadas ocupa uns 64 mil caracteres. */
export const canStore = (): boolean => attempt(() => {
  localStorage.setItem(PENDING + 'teste', 'x'.repeat(100_000))
  localStorage.removeItem(PENDING + 'teste')
  return true
}, false)

const read = (k: string): DuelLocal | null => attempt(() => {
  const d = JSON.parse(localStorage.getItem(k) ?? 'null') as DuelLocal | null
  return d && typeof d.code === 'string' && typeof d.key === 'string' && Number.isInteger(d.seed) && d.me ? d : null
}, null)

export const loadDuel = (code: string): DuelLocal | null => read(DUEL + code)
export const listDuels = (): DuelLocal[] => attempt(() =>
  Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
    .filter(k => k.startsWith(DUEL)).map(read).filter(d => d !== null).sort((a, b) => b.at - a.at), [])
/** O outro pediu revanche e ela ainda não está neste aparelho. */
export const wantsRematch = (d: DuelLocal): boolean => !!d.next && !d.next.mine && !loadDuel(d.next.code)
/** O servidor pode saber algo que a lista da Home ainda não mostra. */
export const mayChange = (d: DuelLocal): boolean => !d.over && (d.last === 'wait' || (d.last === 'result' && !d.next))
/** false = o navegador não guardou. */
export const saveDuel = (d: DuelLocal): boolean => attempt(() => { localStorage.setItem(DUEL + d.code, JSON.stringify(d)); return true }, false)
/** O save deste duelo que vale: o da memória ou o que outra aba gravou depois. */
export const freshest = (l: DuelLocal): DuelLocal => { const d = loadDuel(l.code); return d && d.at > l.at ? d : l }
export const dropDuel = (code: string): void => attempt(() => localStorage.removeItem(DUEL + code), undefined)

export const newKey = (): string => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('')
/** Chave da revanche: sai da deste duelo, então repetir o pedido, ou pedir de outro aparelho, cai na mesma vaga. */
export const rematchKey = (key: string): Promise<string> => sha256(key + ':revanche')
/** Chave guardada ANTES do envio: se a resposta se perder, repetir usa a mesma e cai na mesma vaga. */
export function pendingKey(slot: string): string {
  const old = attempt(() => localStorage.getItem(PENDING + slot), null)
  if (old) return old
  const k = newKey()
  attempt(() => localStorage.setItem(PENDING + slot, k), undefined)
  return k
}
/** Chave que veio num link pessoal: fica guardada até o duelo ser salvo, mesmo que a página caia antes. */
export const keepKey = (code: string, key: string): void => attempt(() => localStorage.setItem(PENDING + code, key), undefined)
export const clearPending = (slot: string): void => attempt(() => localStorage.removeItem(PENDING + slot), undefined)

const asLang = (x: unknown): Lang | null => (x === 'pt' || x === 'en' ? x : null)
export function duelLang(): Lang {
  return asLang(attempt(() => new URLSearchParams(location.search).get('lang'), null))
    ?? asLang(attempt(() => localStorage.getItem(LANG), null))
    ?? asLang(attempt(() => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')?.lang, null))
    ?? (attempt(() => navigator.language, 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en')
}
export const setDuelLang = (l: Lang): void => attempt(() => localStorage.setItem(LANG, l), undefined)

/** Duelo aberto nesta aba: recarregar a página volta para ele. */
export const openCode = (): string | null => attempt(() => sessionStorage.getItem(OPEN), null)
export const setOpenCode = (code: string | null): void =>
  attempt(() => (code ? sessionStorage.setItem(OPEN, code) : sessionStorage.removeItem(OPEN)), undefined)

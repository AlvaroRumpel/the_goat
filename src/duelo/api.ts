// Chamadas ao servidor do duelo. A chave vai só no cabeçalho.
import type { Attack } from '../engine/duelo/clash'
import type { DuelPlayer } from './run'
import type { DuelDefense, DuelError, DuelInvite, DuelPrep, DuelView } from './wire'

export type Res<T> = { ok: true; data: T } | { ok: false; error: DuelError }
const ERRORS: string[] = ['missing', 'expired', 'full', 'denied', 'bad', 'early', 'conflict', 'busy']

async function call<T>(path: string, key: string | null, body?: unknown): Promise<Res<T>> {
  let res: Response
  try {
    res = await fetch('/api/duelo' + path, {
      method: body === undefined ? 'GET' : 'POST', cache: 'no-store', signal: AbortSignal.timeout(10_000),
      headers: { ...(key && { Authorization: 'Bearer ' + key }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
  } catch { return { ok: false, error: 'offline' } }
  try {
    const data = await res.json()
    if (res.ok) return { ok: true, data: data as T }
    return { ok: false, error: ERRORS.includes(data?.error) ? data.error : 'busy' }
  } catch { return { ok: false, error: 'busy' } }          // página de limite diário, por exemplo
}

export const duelApi = {
  create: (key: string, me: DuelPlayer, reuse?: { seed: number; prep: DuelPrep }) => call<DuelView>('', key, { me, reuse }),
  /** Quem ainda não tem vaga vê só o convite. */
  peek: (code: string) => call<DuelInvite>('/' + code, null),
  /** Com chave de fora do duelo, o servidor devolve o convite no lugar da visão. */
  read: (code: string, key: string) => call<DuelView | DuelInvite>('/' + code, key),
  join: (code: string, key: string, me: DuelPlayer) => call<DuelView>(`/${code}/entrar`, key, { me }),
  prep: (code: string, key: string, prep: DuelPrep) => call<DuelView>(`/${code}/preparo`, key, prep),
  ask: (code: string, key: string, n: number, nonce: string) => call<{ attack: Attack; view: DuelView }>(`/${code}/ataque`, key, { n, nonce }),
  defend: (code: string, key: string, n: number, defense: DuelDefense) => call<DuelView>(`/${code}/defesa`, key, { n, defense }),
  /** `next` é a chave deste lado no duelo novo. */
  rematch: (code: string, key: string, next: string) => call<DuelView>(`/${code}/revanche`, key, { key: next }),
  bot: (code: string, key: string, rest: DuelDefense[]) => call<DuelView>(`/${code}/computador`, key, { rest }),
}

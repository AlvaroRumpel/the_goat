// /#duelo=ABC234 (convite) e /#duelo=ABC234.<chave> (link pessoal). O trecho depois do # não vai a
// servidor nenhum; um script no topo do index.html o guarda na aba e limpa o endereço antes de tudo.
import { CODE_RE, KEY_RE } from './wire'

const LINK = 'thegoat:duelo-link'
export interface DuelLink { code: string; key: string | null }

export function parseLink(hash: string): DuelLink | null {
  const [raw, key, ...rest] = /^#duelo=(.+)$/.exec(hash)?.[1].split('.') ?? ['']
  const code = raw.toUpperCase()
  return CODE_RE.test(code) && rest.length === 0 && (key === undefined || KEY_RE.test(key)) ? { code, key: key ?? null } : null
}
/** O que a pessoa digita ou cola no campo de código: o código com espaço ou traço, ou a mensagem com o link. */
export const typedLink = (text: string): DuelLink | null =>
  parseLink(/#duelo=\w+(\.\w+)?/.exec(text)?.[0] ?? '#duelo=' + text.replace(/[\s-]/g, ''))
export const inviteUrl = (code: string): string => `${location.origin}/#duelo=${code}`
export const personalUrl = (code: string, key: string): string => `${inviteUrl(code)}.${key}`

/** O link que abriu a página. Vale uma vez. */
export function takeLink(): DuelLink | null {
  let raw: string | null = null
  try { raw = sessionStorage.getItem(LINK); sessionStorage.removeItem(LINK) } catch { /* aba sem armazenamento */ }
  const w = typeof window === 'undefined' ? null : (window as { __duelo?: string })
  raw ??= w?.__duelo ?? null
  if (w) delete w.__duelo
  return raw ? parseLink(raw) : null
}

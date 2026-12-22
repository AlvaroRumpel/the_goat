export type Shared = 'shared' | 'copied' | 'cancelled' | 'failed'

/** Só o endereço, na área de transferência. */
export async function copy(text: string): Promise<Shared> {
  try { await navigator.clipboard.writeText(text); return 'copied' } catch { return 'failed' }
}
/** Compartilhamento do aparelho; onde não existe, copia. Desistir não copia nada. */
export async function share(text: string, url: string): Promise<Shared> {
  if (navigator.share) {
    try { await navigator.share({ text, url }); return 'shared' } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return 'cancelled'
    }
  }
  return copy(`${text} ${url}`)
}

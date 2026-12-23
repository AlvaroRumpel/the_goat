// Peças que as telas do duelo dividem.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { t, type Lang } from '../../i18n'
import type { Attack, End } from '../../engine/duelo/clash'
import { ROUNDS } from '../../engine/duelo/shots'
import type { DuelLocal } from '../../duelo/store'
import { inviteUrl, personalUrl } from '../../duelo/link'
import type { DuelError, DuelView } from '../../duelo/wire'
import { Figure } from '../figure/Figure'
import type { FigureSpec, Pose } from '../figure/rig'
import { copy, share, type Shared } from './share'

export interface DuelScreen { l: DuelLocal; v: DuelView; lang: Lang; save(patch: Partial<DuelLocal>): void; apply(v: DuelView): void; refresh(): Promise<DuelError | null> }

/** Primeiro nome, no tamanho que o placar aguenta. */
export const short = (name: string | null | undefined): string => {
  const w = (name ?? '').split(' ')[0]
  return w.length > 12 ? w.slice(0, 11) + '…' : w
}
export const day = (lang: Lang, ms: number): string =>
  new Date(ms).toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US', { day: 'numeric', month: 'long' })
export const plural = (lang: Lang, key: string, n: number): string => t(lang, `${key}.${n === 1 ? 'one' : 'many'}`, { n })

export const challengeName = (lang: Lang, i: number): string => t(lang, i < ROUNDS ? 'duel.shots.title.' + i : 'duel.play.title')
export const moveName = (lang: Lang, k: string): string => t(lang, k === 'shoot' ? 'duel.move.shoot' : 'mg.def.move.' + k)
export function describe(lang: Lang, a: Attack): string {
  const x = [...a.dribbles, a.finish!].map(k => moveName(lang, k).toLowerCase()).join(', ')
  return x[0].toUpperCase() + x.slice(1)
}

export function Trilha({ label, ends, rival = false }: { label: string; ends: End[]; rival?: boolean }) {
  return (
    <div className={'du-pips' + (rival ? ' du-pips--rival' : '')}><span>{label}</span>
      {ends.map((e, i) => <i key={i} className={e.pts ? 'is-in' : ''}><b>{e.pts || '✕'}</b></i>)}
    </div>
  )
}

/** Os dois frente a frente, com o que vier no meio. */
export function Frente({ mine, theirs, poses = ['stand', 'stand'], children }: { mine: number; theirs: number | null; poses?: [Pose, Pose]; children: ReactNode }) {
  const you: FigureSpec = { pose: poses[0], era: '2020s', side: 'you', num: mine, ball: poses[0] === 'stand', sleeve: true, wrist: true }
  const foe: FigureSpec = { pose: poses[1], era: '2010s', side: 'rival', num: theirs ?? undefined, hair: 2, flip: true }
  return (
    <div className="du-face">
      <Figure spec={you} draw />
      <div>{children}</div>
      <Figure spec={foe} draw className={theirs === null ? 'du-faint' : undefined} />
    </div>
  )
}

/** Compartilhar e copiar, com o aviso do que aconteceu. Sem os dois, o endereço aparece para copiar à mão. */
export function useSend(lang: Lang) {
  const [out, setOut] = useState<{ did: Shared; url: string } | null>(null)
  const run = async (did: Promise<Shared>, url: string) => { const d = await did; setOut({ did: d, url }); return d }
  return {
    share: (text: string, url: string) => run(share(text, url), url),
    copy: (url: string) => run(copy(url), url),
    note: out?.did === 'copied' ? <p role="status" className="hint du-sent">{t(lang, 'duel.copied')}</p>
      : out?.did === 'failed' ? <label className="hint du-sent">{t(lang, 'duel.copyByHand')}<input className="setup__input" readOnly value={out.url} onFocus={e => e.target.select()} /></label>
      : null,
  }
}
export const inviteText = (lang: Lang, l: DuelLocal) => [t(lang, l.vs ? 'duel.rematch.text' : 'duel.invite.text', { name: l.me.name }), inviteUrl(l.code)] as const

export function PersonalLink({ l, lang }: { l: DuelLocal; lang: Lang }) {
  const send = useSend(lang)
  return (
    <div className="du-personal">
      <b>{t(lang, 'duel.personal')}</b>
      <p className="hint">{t(lang, 'duel.personal.desc')}</p>
      <button type="button" className="btn btn--outline" onClick={() => void send.copy(personalUrl(l.code, l.key))}>{t(lang, 'duel.personal.copy')}</button>
      {send.note}
    </div>
  )
}

/** Enquanto ninguém entrou, o convite pode ser mandado de novo de qualquer tela. */
function InviteLink({ l, lang }: { l: DuelLocal; lang: Lang }) {
  const send = useSend(lang)
  return (
    <div className="du-personal">
      <button type="button" className="btn btn--outline" onClick={() => void send.copy(inviteUrl(l.code))}>{t(lang, 'duel.invite.copy')}</button>
      {send.note}
    </div>
  )
}

/** Convite, link pessoal e saída. Está em toda tela do duelo: é o caminho de quem trocou de navegador. */
export function Options({ l, lang, className = 'topbar__link', onExit }: { l: DuelLocal; lang: Lang; className?: string; onExit(): void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (open) box.current?.showModal() }, [open])
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{t(lang, 'duel.options')}</button>
      {open && (
        <dialog ref={box} className="crossroads-card du-options" aria-label={t(lang, 'duel.options')} onClose={() => setOpen(false)}>
          <h2 className="headline">{t(lang, 'duel.code', { code: l.code })}</h2>
          {l.foe === null && <InviteLink l={l} lang={lang} />}
          <PersonalLink l={l} lang={lang} />
          <button type="button" className="btn btn--outline" onClick={onExit}>{t(lang, 'duel.exit')}</button>
          <button type="button" className="topbar__link" onClick={() => box.current?.close()}>{t(lang, 'duel.close')}</button>
        </dialog>
      )}
    </>
  )
}

/** Tela cheia de um lance antes do embate: nome, em que parte está e as opções. */
export function Quadro({ l, lang, clock, onExit, children }: { l: DuelLocal; lang: Lang; clock: string; onExit(): void; children: ReactNode }) {
  return (
    <div className="game-decision mg-frame fence du">
      <div className="mg-card mg-board"><b>{t(lang, 'duel.you')}</b><span>{clock}</span><Options l={l} lang={lang} className="mg-skip" onExit={onExit} /></div>
      {children}
    </div>
  )
}

/** Barra do topo: o que é esta tela e as opções. */
export function DuelBar({ l, lang, children, onExit }: { l: DuelLocal; lang: Lang; children: ReactNode; onExit(): void }) {
  return <div className="topbar du-bar"><span className="topbar__meta">{children}</span><Options l={l} lang={lang} onExit={onExit} /></div>
}

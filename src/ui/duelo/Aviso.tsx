import type { ReactNode } from 'react'
import { t, type Lang } from '../../i18n'
import type { DuelError } from '../../duelo/wire'

/** Tela de uma frase: carregando, erro, prazo vencido. */
export function Aviso({ lang, title, text, children, onExit }: { lang: Lang; title: string; text?: string; children?: ReactNode; onExit(): void }) {
  return (
    <div className="screen du-notice">
      <div className="du-notice__body" role="status">
        <h1 className="headline">{title}</h1>
        {text && <p>{text}</p>}
      </div>
      <div className="dock">
        {children}
        <button type="button" className="btn btn--outline" onClick={onExit}>{t(lang, 'duel.exit')}</button>
      </div>
    </div>
  )
}

export function Erro({ lang, error, onRetry, onExit }: { lang: Lang; error: DuelError; onRetry(): void; onExit(): void }) {
  const again = ['offline', 'busy', 'early', 'conflict', 'bad'].includes(error)
  const kind = again && error !== 'offline' ? 'busy' : error === 'denied' ? 'full' : error
  return (
    <Aviso lang={lang} title={t(lang, `duel.error.${kind}.title`)} text={t(lang, `duel.error.${kind}`)} onExit={onExit}>
      {again && <button type="button" className="btn btn--primary" onClick={onRetry}>{t(lang, 'duel.retry')}</button>}
    </Aviso>
  )
}

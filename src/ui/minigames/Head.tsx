import type { ReactNode } from 'react'
import { t, type Lang } from '../../i18n'
import type { MinigameKind } from '../../engine/minigames'

/** Nome do minigame em spray, com a dica de uma linha ou o que o minigame puser ao lado. */
export function Head({ kind, lang, hint = false, children }: { kind: MinigameKind; lang: Lang; hint?: boolean; children?: ReactNode }) {
  return (
    <div className="mg-head">
      <h2 className="mg-title">{t(lang, 'mg.title.' + kind)}</h2>
      {children}
      {hint && <p className="mg-head__hint">{t(lang, 'mg.hint.' + kind)}</p>}
    </div>
  )
}

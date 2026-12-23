import { useState } from 'react'
import { t, type Lang } from '../../i18n'
import { inviteUrl } from '../../duelo/link'
import type { DuelLocal } from '../../duelo/store'
import type { DuelView } from '../../duelo/wire'
import { track } from '../analytics'
import { day, inviteText, short, useSend } from './parts'

export function Convite({ l, v, lang, save, onExit }: { l: DuelLocal; v: DuelView | null; lang: Lang; save(p: Partial<DuelLocal>): void; onExit(): void }) {
  const send = useSend(lang)
  const [sent, setSent] = useState(false)
  const invite = async () => {
    const did = await send.share(...inviteText(lang, l))
    if (did === 'cancelled' || did === 'failed') return
    setSent(true)
    track('duel_invite_sent', { how: did })
  }
  // um laranja por tela: antes de mandar é o convite; depois, jogar
  const main = 'btn btn--primary', other = 'btn btn--outline'
  if (l.vs) return (
    <div className="screen du-invite">
      <div className="setup__top"><button type="button" className="topbar__link" onClick={onExit}>{t(lang, 'setup.back')}</button></div>
      <h1 className="headline du-lead">{l.foe ? t(lang, 'duel.rematch.on', { foe: short(l.foe) }) : t(lang, 'duel.rematch.sent', { foe: short(l.vs) })}</h1>
      <p>{t(lang, l.foe ? 'duel.rematch.on.desc' : 'duel.rematch.sent.desc', { foe: short(l.vs) })}</p>
      {v && !l.foe && <p className="hint">{t(lang, 'duel.rematch.until', { day: day(lang, v.expires) })}</p>}
      {send.note}
      <div className="dock">
        {!l.foe && <button type="button" className={other} onClick={() => void invite()}>{t(lang, 'duel.wait.nudge.go')}</button>}
        <button type="button" className={main} onClick={() => save({ invited: true })}>{t(lang, 'duel.invite.play')}</button>
      </div>
    </div>
  )
  return (
    <div className="screen du-invite">
      <div className="setup__top"><button type="button" className="topbar__link" onClick={onExit}>{t(lang, 'setup.back')}</button></div>
      <p className="mono-label">{t(lang, 'duel.invite.label')}</p>
      <p className="du-code">{l.code}</p>
      <p>{t(lang, 'duel.invite.desc')}</p>
      {v && <p className="hint">{t(lang, 'duel.invite.until', { day: day(lang, v.expires) })}</p>}
      <button type="button" className={other} onClick={() => void send.copy(inviteUrl(l.code)).then(d => { if (d === 'copied') setSent(true) })}>{t(lang, 'duel.invite.copy')}</button>
      {send.note}
      <div className="dock">
        <button type="button" className={sent ? other : main} onClick={() => void invite()}>{t(lang, 'duel.invite.send')}</button>
        <button type="button" className={sent ? main : other} onClick={() => save({ invited: true })}>{t(lang, l.prep ? 'duel.invite.wait' : 'duel.invite.play')}</button>
      </div>
    </div>
  )
}

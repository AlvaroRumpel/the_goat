import { useEffect, useRef, useState } from 'react'
import { t, type Lang } from '../../i18n'
import { DUEL_VER, POSSESSIONS } from '../../engine/duelo/rules'
import { duelApi } from '../../duelo/api'
import { inviteUrl } from '../../duelo/link'
import { botRest } from '../../duelo/step'
import type { DuelLocal } from '../../duelo/store'
import type { DuelError } from '../../duelo/wire'
import { track } from '../analytics'
import { Aviso, Erro } from './Aviso'
import { day, Frente, inviteText, short, useSend, type DuelScreen } from './parts'

/** O preparo travado indo para o servidor. Repetir manda exatamente o mesmo. */
export function Enviar({ l, lang, apply, refresh, onExit }: Omit<DuelScreen, 'v'> & { onExit(): void }) {
  const [err, setErr] = useState<DuelError | null>(null)
  const going = useRef(false)
  const go = async () => {
    if (going.current) return
    going.current = true
    setErr(null)
    const r = await duelApi.prep(l.code, l.key, l.prep!)
    going.current = false
    if (r.ok) { track('duel_ready', { both: r.data.foe?.ready === true }); apply(r.data) }
    else if (['conflict', 'expired', 'missing', 'denied'].includes(r.error)) await refresh()
    else setErr(r.error)
  }
  useEffect(() => { void go() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  return err ? <Erro lang={lang} error={err} onRetry={() => void go()} onExit={onExit} /> : <Aviso lang={lang} title={t(lang, 'duel.sending')} onExit={onExit} />
}

export function Espera({ l, v, lang, apply, refresh, bar, onTrain }: DuelScreen & { bar: React.ReactNode; onTrain(): void }) {
  const send = useSend(lang)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<string | null>(null)      // resposta do último toque
  const foe = v.foe && short(v.foe.name), late = v.botAt !== null && v.now >= v.botAt
  const nudge = async () => {
    const [text, url] = foe ? [t(lang, 'duel.wait.nudge', { name: l.me.name }), inviteUrl(l.code)] : inviteText(lang, l)
    const did = await send.share(text, url)
    if (did === 'shared' || did === 'copied') track('duel_invite_sent', { how: did })
  }
  const close = async () => {
    setBusy(true)
    const r = await duelApi.bot(l.code, l.key, botRest(v))
    setBusy(false)
    if (r.ok) { track('duel_bot_close', { left: POSSESSIONS - v.foe!.defended }); apply(r.data) }
    else if (r.error === 'offline' || r.error === 'busy') setSaid('duel.error.busy')
    else await refresh()                                   // ele voltou a jogar no meio: vale o que está gravado
  }
  const look = async () => {
    setBusy(true)
    setSaid(null)
    const e = await refresh()
    setBusy(false)
    setSaid(!e ? 'duel.wait.same' : e === 'offline' ? 'duel.error.offlineNow' : 'duel.error.busy')
  }
  return (
    <div className="screen">
      {bar}
      <Frente mine={l.me.number} theirs={v.foe?.number ?? null}><b>x</b></Frente>
      <h1 className="headline du-lead">{!foe ? (l.vs ? t(lang, 'duel.wait.rematch', { foe: short(l.vs) }) : t(lang, 'duel.wait.nobody')) : !v.foe!.ready ? t(lang, 'duel.wait.building', { foe }) : t(lang, 'duel.wait.defending', { foe })}</h1>
      <p>{!foe ? t(lang, 'duel.wait.nobody.desc') : !v.foe!.ready ? t(lang, 'duel.wait.building.desc') : t(lang, 'duel.wait.defending.desc', { foe, n: v.foe!.defended })}</p>
      <p className="hint du-gap">{t(lang, 'duel.wait.until', { day: day(lang, v.expires) })}{v.botAt !== null && !late && ' ' + t(lang, 'duel.wait.botAt', { day: day(lang, v.botAt), foe: foe! })}</p>
      {said && <p role="status" className="evline">{t(lang, said)}</p>}
      {send.note}
      <div className="dock">
        {late && <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void close()}>{t(lang, busy ? 'duel.sending' : 'duel.wait.bot')}</button>}
        <button type="button" className={late ? 'btn btn--outline' : 'btn btn--primary'} onClick={() => void nudge()}>{t(lang, foe || l.vs ? 'duel.wait.nudge.go' : 'duel.invite.send')}</button>
        <button type="button" className="btn btn--outline" onClick={onTrain}>{t(lang, 'duel.train.go')}</button>
        <button type="button" className="btn btn--outline" disabled={busy} onClick={() => void look()}>{t(lang, 'duel.wait.refresh')}</button>
      </div>
    </div>
  )
}

/** Acabou o prazo: o jogador montado continua no aparelho e pode chamar outra pessoa. */
export function Vencido({ l, lang, onRemake, onDrop, onExit }: { l: DuelLocal; lang: Lang; onRemake(): Promise<DuelError | null>; onDrop(): void; onExit(): void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  return (
    <Aviso lang={lang} title={t(lang, 'duel.over.title')} text={t(lang, err ? 'duel.error.busy' : l.prep ? 'duel.over.keep' : 'duel.over.desc')} onExit={onExit}>
      {l.prep?.ver === DUEL_VER && <button type="button" className="btn btn--primary" disabled={busy} onClick={() => { setBusy(true); setErr(false); void onRemake().then(e => { setBusy(false); setErr(e !== null) }) }}>{t(lang, busy ? 'duel.sending' : 'duel.over.remake')}</button>}
      <button type="button" className="btn btn--outline" onClick={onDrop}>{t(lang, 'duel.over.drop')}</button>
    </Aviso>
  )
}

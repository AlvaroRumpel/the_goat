import { useMemo, useState } from 'react'
import { t, type Lang } from '../../i18n'
import { duelApi } from '../../duelo/api'
import { canStore, clearPending, loadDuel, pendingKey } from '../../duelo/store'
import { typedLink, type DuelLink } from '../../duelo/link'
import type { DuelError, DuelInvite, DuelView } from '../../duelo/wire'
import { track } from '../analytics'
import { IdentityFields } from '../screens/Setup'

/** Nome e número. Sem `invite` cria o duelo; com ele, ocupa a outra vaga. */
export function Entrar({ lang, onLang, invite, onDone, onFail, onCode, onExit }: {
  lang: Lang; onLang(l: Lang): void; invite?: DuelInvite; onDone(v: DuelView, key: string): void; onFail?(e: DuelError): void; onCode?(o: DuelLink): void; onExit(): void
}) {
  const [name, setName] = useState('')
  const [number, setNumber] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<DuelError | null>(null)
  const stores = useMemo(canStore, [])

  const go = async () => {
    setBusy(true)
    setErr(null)
    const slot = invite?.code ?? 'new', key = pendingKey(slot), me = { name: name.trim(), number: number! }
    const r = await (invite ? duelApi.join(invite.code, key, me) : duelApi.create(key, me))
    setBusy(false)
    if (r.ok) {
      onDone(r.data, key)
      if (loadDuel(r.data.code)) clearPending(slot)          // não coube no aparelho: a chave é o que resta da vaga
      track(invite ? 'duel_joined' : 'duel_created', { lang })
    } else if (onFail && ['full', 'missing', 'expired'].includes(r.error)) onFail(r.error)
    else setErr(r.error)
  }

  return (
    <div className="screen setup">
      <div className="setup__top">
        <button type="button" className="topbar__link" onClick={onExit}>{t(lang, 'setup.back')}</button>
        <div className="home__langs" role="group" aria-label={t(lang, 'settings.lang')}>
          {(['pt', 'en'] as const).map(l => (
            <button key={l} type="button" className={lang === l ? 'chip chip--on' : 'chip'} aria-pressed={lang === l} onClick={() => onLang(l)}>{t(lang, 'lang.' + l)}</button>
          ))}
        </div>
      </div>
      <h1 className="headline du-lead">{invite?.from ? t(lang, 'duel.join.title', { name: invite.from.name }) : t(lang, 'duel.create.title')}</h1>
      <p className="hint">{t(lang, 'duel.pitch')}</p>
      {invite && <p className="hint du-gap">{t(lang, 'duel.join.you')}</p>}
      {onCode && <Codigo lang={lang} onCode={onCode} />}
      {!stores && <p role="alert" className="evline">{t(lang, 'duel.noStorage')}</p>}

      <IdentityFields lang={lang} name={name} number={number} onName={setName} onNumber={setNumber} note={t(lang, 'duel.nameSeen')} />

      <div className="dock">
        {err && <p role="alert" className="evline">{t(lang, err === 'bad' ? 'duel.error.name' : err === 'offline' ? 'duel.error.offlineNow' : 'duel.error.busy')}</p>}
        <button type="button" className="btn btn--primary" disabled={!stores || busy || name.trim().length < 2 || number === null} onClick={() => void go()}>
          {t(lang, busy ? 'duel.sending' : err ? 'duel.retry' : invite ? 'duel.join.go' : 'duel.create.go')}
        </button>
      </div>
    </div>
  )
}

/** Quem recebeu só o código, ou a mensagem inteira, entra por aqui. Confere antes de sair da tela. */
function Codigo({ lang, onCode }: { lang: Lang; onCode(o: DuelLink): void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const go = async () => {
    const link = typedLink(text)
    if (!link) return setErr('duel.typed.bad')
    if (loadDuel(link.code)) return onCode(link)
    setBusy(true)
    setErr(null)
    const r = await duelApi.peek(link.code)
    setBusy(false)
    if (r.ok) onCode(link)
    else setErr(r.error === 'missing' || r.error === 'expired' ? 'duel.error.missing' : r.error === 'offline' ? 'duel.error.offlineNow' : 'duel.error.busy')
  }
  return (
    <form className="du-typed" onSubmit={e => { e.preventDefault(); void go() }}>
      <label>{t(lang, 'duel.typed.label')}
        <input className="setup__input" type="text" value={text} placeholder="ABC234" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onChange={e => { setText(e.target.value); setErr(null) }} />
      </label>
      <button type="submit" className="btn btn--outline" disabled={busy || !text.trim()}>{t(lang, busy ? 'duel.sending' : 'duel.typed.go')}</button>
      {err && <p role="alert" className="evline">{t(lang, err)}</p>}
    </form>
  )
}

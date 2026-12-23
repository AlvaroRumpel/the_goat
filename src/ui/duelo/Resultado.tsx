import { useEffect, useState } from 'react'
import { t, type Lang } from '../../i18n'
import { points, type Attack, type End } from '../../engine/duelo/clash'
import { challengesOf, resultOf } from '../../duelo/step'
import { loadDuel, wantsRematch } from '../../duelo/store'
import type { DuelError, DuelView } from '../../duelo/wire'
import { track } from '../analytics'
import { evo } from './Comparacao'
import { challengeName, describe, Frente, plural, short, Trilha, useSend, type DuelScreen } from './parts'

const worth = (e: End, mine: boolean) => (mine ? e.pts : e.kind === 'steal' || e.kind === 'block' ? 4 : 1)
function bestOf(lang: Lang, v: DuelView): string | null {
  const all: { e: End; mine: boolean; i: number; a: Attack }[] = [
    ...v.foe!.defs!.map((d, i) => ({ e: d.end, mine: true, i, a: v.me.prep!.attacks[i] })),
    ...v.me.defs.map((d, i) => ({ e: d.end, mine: false, i, a: v.foe!.attacks[i], bot: d.bot })).filter(x => !x.bot),
  ]
  const x = all.filter(p => (p.mine ? p.e.pts > 0 : p.e.pts === 0)).sort((p, q) => worth(q.e, q.mine) - worth(p.e, p.mine))[0]
  if (!x) return null
  return x.mine ? `${describe(lang, x.a)}, ${plural(lang, 'duel.pts', x.e.pts)}.` : t(lang, `duel.best.${x.e.kind === 'steal' || x.e.kind === 'block' ? x.e.kind : 'stop'}`, { n: x.i + 1 })
}
const list = (lang: Lang, ns: number[]) => ns.map(n => n + 1).join(', ').replace(/, (\d)$/, t(lang, 'list.and') + '$1')

export function Resultado({ l, v, lang, bar, onRematch }: DuelScreen & { bar: React.ReactNode; onRematch(): Promise<DuelError | null> }) {
  const send = useSend(lang)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<DuelError | null>(null)
  const { score, lead, extra } = resultOf(v), foe = short(v.foe!.name)
  const how = score.winner === 0 ? 'won' : score.winner === 1 ? 'lost' : 'draw'
  const mine = v.foe!.defs!, his = v.me.defs, best = bestOf(lang, v)
  const bots = (ds: typeof his) => ds.flatMap((d, i) => (d.bot ? [i] : []))
  const [botHim, botMe] = [bots(mine), bots(his)]
  const wants = wantsRematch(l), going = v.next && loadDuel(v.next.code)      // o outro pediu; a revanche já está aqui
  const seen = l.last === 'result'
  useEffect(() => {
    if (!seen) track('duel_done', { won: score.winner === 0, by: score.by, bot: botHim.length + botMe.length > 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="screen">
      {bar}
      <h1 className={'mg-title du-final' + (how === 'won' ? '' : ' du-final--loss')}>{t(lang, 'duel.title.' + how)}</h1>
      <Frente mine={l.me.number} theirs={v.foe!.number} poses={how === 'won' ? ['cheer', 'low'] : how === 'lost' ? ['low', 'cheer'] : ['stand', 'stand']}>
        <b>{score.a} x {score.b}</b>
        <span>{t(lang, 'duel.result.' + score.by, { a: lead[0], b: lead[1], c: points(mine), d: points(his), e: extra[0], f: extra[1] })}</span>
      </Frente>
      {wants && <p role="status" className="evline">{t(lang, 'duel.rematch.asked', { foe })}</p>}
      <div className="du-trails">
        <Trilha label={t(lang, 'duel.trail.mine')} ends={mine.map(d => d.end)} />
        <Trilha label={t(lang, 'duel.trail.foe', { foe })} ends={his.map(d => d.end)} rival />
      </div>
      {best && <p className="du-gap"><b>{t(lang, 'duel.best')}</b> {best}</p>}
      {challengesOf(v).map(([a, b], i) => <div key={i} className="row"><span>{challengeName(lang, i)}</span><b>{a} x {b}</b></div>)}
      <div className="row"><span>{t(lang, 'duel.compare.evo')}</span><b>{evo(v.me.prep!.summary)}</b></div>
      <div className="row"><span>{t(lang, 'duel.result.evoFoe', { foe })}</span><b>{evo(v.foe!.prep!.summary)}</b></div>
      {botHim.length > 0 && <p className="hint">{t(lang, 'duel.result.botFoe', { foe, list: list(lang, botHim) })}</p>}
      {botMe.length > 0 && <p className="hint">{t(lang, 'duel.result.botYou', { list: list(lang, botMe) })}</p>}
      {v.foe!.redos.length > 0 && <p className="hint">{t(lang, 'duel.result.redoFoe', { foe, list: list(lang, v.foe!.redos) })}</p>}
      {v.me.redos.length > 0 && <p className="hint">{t(lang, 'duel.result.redoYou', { list: list(lang, v.me.redos) })}</p>}
      {err && <p role="alert" className="evline">{t(lang, err === 'full' ? 'duel.error.full.title' : err === 'offline' ? 'duel.error.offlineNow' : 'duel.error.busy')}</p>}
      {send.note}
      <div className="dock">
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => { setBusy(true); setErr(null); void onRematch().then(e => { setBusy(false); setErr(e) }) }}>{t(lang, busy ? 'duel.sending' : wants ? 'duel.rematch.accept' : going && !going.over ? 'duel.rematch.open' : 'duel.rematch')}</button>
        <button type="button" className="btn btn--outline" onClick={() => void send.share(t(lang, 'duel.result.share.' + how, { foe, a: score.a, b: score.b }), location.origin)}>{t(lang, 'duel.share')}</button>
      </div>
    </div>
  )
}

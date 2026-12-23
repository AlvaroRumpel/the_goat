import { useEffect } from 'react'
import { t, type Lang } from '../../i18n'
import { computeOverall } from '../../engine/draft'
import { DUEL_VER } from '../../engine/duelo/rules'
import { ROUNDS } from '../../engine/duelo/shots'
import { replayRun, type DuelSeason, type DuelSummary } from '../../duelo/run'
import { boardOf, challengesOf } from '../../duelo/step'
import { track } from '../analytics'
import { challengeName, Frente, short, type DuelScreen } from './parts'

const evo = (s: DuelSummary) => `${computeOverall(s.seasons[0].before)} → ${computeOverall(s.attrs)}`

function Lado({ s, lang, won, rival }: { s: DuelSeason; lang: Lang; won: boolean; rival?: boolean }) {
  return (
    <div className={'du-side' + (won ? ' is-won' : '') + (rival ? ' du-side--rival' : '')}>
      <b className="du-side__note">{s.note.toFixed(1)}</b>
      <span>{t(lang, 'duel.compare.line', { ppg: s.ppg.toFixed(1), rpg: s.rpg.toFixed(1), apg: s.apg.toFixed(1) })}</span>
      <span>{t(lang, 'duel.season.wins', { n: s.wins })}</span>
      <span>{t(lang, 'run.' + s.run)}</span>
      {s.awards.filter(a => a !== 'ring').map(a => <span key={a} className="chip">{t(lang, 'award.' + a)}</span>)}
    </div>
  )
}

/** As três temporadas dos dois, lado a lado. */
export function Comparacao({ l, v, lang, save, bar }: DuelScreen & { bar: React.ReactNode }) {
  const mine = v.me.prep!.summary, his = v.foe!.prep!, foe = short(v.foe!.name)
  const { lead: won, extra } = boardOf(v, 0), lead = [won[0] + extra[0], won[1] + extra[1]]
  // só mede: diferença não tira ponto de ninguém nem aparece na tela
  useEffect(() => {
    if (his.ver !== DUEL_VER) return
    const id = setTimeout(() => {
      let same = false
      try { same = JSON.stringify(replayRun(v.seed, v.foe!.side, his.choices).seasons.map(s => s.note)) === JSON.stringify(his.summary.seasons.map(s => s.note)) } catch { /* escolhas que não fecham */ }
      if (!same) track('duel_mismatch', { ver: his.ver })
    }, 300)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="screen">
      {bar}
      <Frente mine={l.me.number} theirs={v.foe!.number}><b>{lead[0]} x {lead[1]}</b><span>{t(lang, 'duel.compare.lead')}</span></Frente>
      <h1 className="headline du-lead">{t(lang, lead[0] > lead[1] ? 'duel.compare.ahead' : lead[0] < lead[1] ? 'duel.compare.behind' : 'duel.compare.even', { a: lead[0], b: lead[1] })}</h1>
      <div className="du-vs du-vs--names"><b>{t(lang, 'duel.you')}</b><b className="mg-rival">{foe}</b></div>
      {mine.seasons.map((s, i) => {
        const o = his.summary.seasons[i]
        return (
          <section key={i} className="du-season">
            <h2 className="mono-label">{t(lang, 'duel.season.n', { n: i + 1 })}</h2>
            <div className="du-vs"><Lado s={s} lang={lang} won={s.note > o.note} /><Lado s={o} lang={lang} won={o.note > s.note} rival /></div>
          </section>
        )
      })}
      {challengesOf(v).map(([a, b], i) => (
        <section key={i} className="du-season">
          <h2 className="mono-label">{challengeName(lang, i)}</h2>
          <div className="du-vs">{[[a, b], [b, a]].map(([x, y], j) => (
            <div key={j} className={'du-side' + (x > y ? ' is-won' : '') + (j ? ' du-side--rival' : '')}><b className="du-side__note">{x}</b><span>{t(lang, i < ROUNDS ? 'duel.shots.of' : 'duel.play.of')}</span></div>
          ))}</div>
        </section>
      ))}
      <section className="du-season">
        <h2 className="mono-label">{t(lang, 'duel.compare.evo')}</h2>
        <div className="du-vs"><div className="du-side"><b>{evo(mine)}</b></div><div className="du-side du-side--rival"><b>{evo(his.summary)}</b></div></div>
      </section>
      <p className="hint du-gap">{t(lang, 'duel.compare.note')}</p>
      <div className="dock"><button type="button" className="btn btn--primary" onClick={() => save({ compared: true })}>{t(lang, 'duel.compare.go')}</button></div>
    </div>
  )
}
export { evo }

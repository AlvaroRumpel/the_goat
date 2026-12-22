import type { EvolutionReport } from '../../engine/growth'
import { t, type Lang } from '../../i18n'
import { newsText, ptsLine, signed } from '../growthView'

/** Barra de atributo: cheio = valor, laranja = o que sobe, contorno = o que cai, risco de giz = teto. */
export function GrowthBar({ now, next = now, ceil }: { now: number; next?: number; ceil: number }) {
  const solid = Math.min(now, next), diff = Math.abs(next - now)
  return (
    <div className="evo-bar" aria-hidden="true">
      <div className="bar">
        <div className="bar__fill" style={{ width: `${solid}%` }} />
        {diff > 0 && <div className={next > now ? 'bar__gain' : 'bar__loss'} style={{ width: `${diff}%` }} />}
      </div>
      <i style={{ left: `${ceil}%` }} />
    </div>
  )
}

const Delta = ({ n }: { n: number }) => (n === 0 ? null : <em className={n > 0 ? 'evo__up' : 'evo__down'}>{signed(n)}</em>)

/** Balanço: o que a temporada mudou no jogador, e uma notícia. */
export function EvolutionPanel({ report: r, lang, ppg, prevPpg }: {
  report: EvolutionReport; lang: Lang; ppg: number; prevPpg: number | null
}) {
  return (
    <section className="evo">
      <div className="evo__head">
        <h2 className="headline">{t(lang, 'evo.title')}</h2>
        <b>OVR {r.ovrBefore}{r.ovrAfter !== r.ovrBefore && ` → ${r.ovrAfter}`}</b>
      </div>
      {r.trained.map(x => (
        <div key={x.slot} className="evo__attr">
          <span>{t(lang, 'slot.' + x.slot)}</span>
          <b>{x.before}{x.after !== x.before && ` → ${x.after}`} <Delta n={x.after - x.before} /></b>
          <GrowthBar now={x.before} next={x.after} ceil={x.ceilAfter} />
          <span className="hint">{t(lang, 'evo.ceil', { n: x.ceilAfter })} <Delta n={x.ceilAfter - x.ceilBefore} /></span>
        </div>
      ))}
      {r.restDelta !== 0 && (
        <div className="row">
          <span>{t(lang, r.trained.length ? 'evo.rest' : 'evo.all')}</span>
          <b>{t(lang, 'evo.avg', { n: signed(r.restDelta) })}</b>
        </div>
      )}
      <div className="row"><span>{t(lang, 'evo.pts')}</span><b>{ptsLine(ppg, prevPpg)}</b></div>
      <p className="evline">{newsText(lang, r.news)}</p>
    </section>
  )
}

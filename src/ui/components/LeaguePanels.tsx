import { t, type Lang } from '../../i18n'
import { effectiveOverall } from '../../engine/season'
import type { AwardRace, TeamStanding } from '../../engine/types'
import type { GameState } from '../../state'

export function sortStandings(entries: TeamStanding[]): TeamStanding[] {
  // seed manda (desempate da liga); sem seed (fora dos playoffs) cai em vitórias
  return [...entries].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99) || b.wins - a.wins || a.teamId.localeCompare(b.teamId))
}

function Standings({ standings, playerTeamId, lang, top }: { standings: TeamStanding[]; playerTeamId: string; lang: Lang; top: number }) {
  return (
    <div className="table2">
      {(['east', 'west'] as const).map(conf => {
        const rows = sortStandings(standings.filter(s => s.conf === conf))
        return (
          <div key={conf}>
            <div className="mono-label">{t(lang, `standings.${conf}`)}</div>
            {rows.filter((r, i) => i < top || r.teamId === playerTeamId).map(r => (
              <div key={r.teamId} className={r.teamId === playerTeamId ? 'row is-you' : 'row'}>
                <span>{r.seed ?? '–'} · {r.teamId.toUpperCase()}</span>
                <span>{r.wins}-{82 - r.wins}</span>
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}

export const StandingsTable = (p: { standings: TeamStanding[]; playerTeamId: string; lang: Lang }) => <Standings {...p} top={99} />

// condensada (decisão 1 do DECISOES-C1.md): top-4 por conferência + a linha do jogador se ele estiver fora dele.
export const StandingsTop4 = (p: { standings: TeamStanding[]; playerTeamId: string; lang: Lang }) => <Standings {...p} top={4} />

// corrida de prêmios: quem lidera e quanto falta para o segundo; você em laranja.
export function RaceRows({ races, lang, final, label }: { races: AwardRace[]; lang: Lang; final?: boolean; label?: string }) {
  const nameOf = (e: { id: string; name: string }) => (e.id === 'you' ? t(lang, 'races.you') : e.name)
  return (
    <div className="race">
      {races.map(race => {
        const [leader, second] = race.top
        return (
          <div key={race.award} className="race__row">
            <span className="mono-label">{label ?? t(lang, 'award.' + race.award)}</span>
            <b className={leader?.id === 'you' ? 'is-you' : undefined}>{leader ? nameOf(leader) : t(lang, final ? 'races.noneFinal' : 'races.none')}</b>
            {second && leader.value > 0 && (
              <span className={second.id === 'you' ? 'mono-label is-you' : 'mono-label'}>
                {t(lang, 'races.second', { name: nameOf(second), pct: Math.floor((second.value / leader.value) * 100) })}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

// overall efetivo das últimas até-9 temporadas; a última em laranja.
export function TrajectoryBars({ state }: { state: GameState }) {
  const { build, lang } = state
  const bars = build ? state.career.seasons.slice(-9).map(s => effectiveOverall(build.overall, s.age, build.attributes.physical)) : []
  if (!bars.length) return null
  return (
    <div>
      <div className="mono-label">{t(lang, 'hub.trajectory')}</div>
      <div className="traj">
        {bars.map((eov, i) => <span key={i}>{eov}<i style={{ height: Math.max(4, Math.round(((eov - 40) / (99 - 40)) * 64)) }} /></span>)}
      </div>
    </div>
  )
}

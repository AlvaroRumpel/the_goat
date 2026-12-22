import type { Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { shortName } from '../format'

interface Props { state: GameState; dispatch: Dispatch<Action>; heavy?: boolean }

// Barra de carreira — todas as telas de preseason em diante (spec §2).
// Pré-carreira (home/attrDraft/draftDone/nbaDraft) não renderiza isto.
export function CareerBar({ state, dispatch, heavy }: Props) {
  const lang = state.lang
  const teamId = state.currentOffer?.teamId
  if (!teamId) return null
  const { career } = state
  const rings = career.seasons.filter(s => s.awards.includes('ring')).length
  // seasonResult/verdict: a temporada já foi empurrada em career.seasons — não somar 1
  const finished = state.phase === 'seasonResult' || state.phase === 'verdict'
  const n = career.seasons.length + (finished ? 0 : 1)
  const team = teamId.toUpperCase()
  const meta = career.name
    ? t(lang, 'bar.metaId', { name: shortName(career) + (career.number == null ? '' : ` · ${career.number}`), n, team })
    : t(lang, 'bar.meta', { n, age: state.age, team })
  const full = meta + (rings > 0 ? ' · ' + t(lang, rings === 1 ? 'titles.one' : 'titles.many', { n: rings }) : '')
  return (
    <div className={heavy ? 'topbar topbar--heavy' : 'topbar'}>
      <span className="topbar__meta">{full}</span>
      <button type="button" className="topbar__link" onClick={() => dispatch({ type: 'OPEN_HUB' })}>
        {t(lang, 'bar.open')}
      </button>
    </div>
  )
}

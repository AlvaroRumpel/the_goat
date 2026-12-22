import { t, type Lang } from '../../i18n'
import type { Team, TeamProfile } from '../../engine/types'
import { Crest } from './Crest'

interface Props {
  team: Team
  profile: TeamProfile
  lang: Lang
  featured: boolean
  onClick: () => void
}

export function OfferCard({ team, profile, lang, featured, onClick }: Props) {
  return (
    <button type="button" aria-pressed={featured} className={featured ? 'offer card on-chalk' : 'offer card'} onClick={onClick}>
      <Crest teamId={team.id} size={48} />
      <span className="offer__what">
        <span className="mono-label">{t(lang, 'profile.chip.' + profile)}</span>
        <b>{team.city} {team.name}</b>
        <span>{t(lang, 'profile.promise.' + profile)}</span>
      </span>
    </button>
  )
}

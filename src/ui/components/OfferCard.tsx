import { t, type Lang } from '../../i18n'
import type { Team, TeamProfile } from '../../engine/types'
import { Crest } from './Crest'

interface Props {
  team: Team
  profile: TeamProfile
  lang: Lang
  featured: boolean
  onClick: () => void
  terms?: string
  padding?: string
}

export function OfferCard({ team, profile, lang, featured, onClick, terms, padding = '20px 16px' }: Props) {
  return (
    <button
      type="button"
      aria-pressed={featured}
      className={featured ? 'card on-chalk' : 'card'}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        width: '100%',
        padding,
        textAlign: 'left',
      }}
    >
      <Crest teamId={team.id} size={34} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
        <div className="headline" style={{ fontSize: 22 }}>
          {team.city} {team.name}
        </div>
        <div className="mono-label">{t(lang, 'profile.chip.' + profile)}</div>
        <div >
          {t(lang, 'profile.promise.' + profile)}
        </div>
        {terms && <div className="mono-label">{terms}</div>}
      </div>
    </button>
  )
}

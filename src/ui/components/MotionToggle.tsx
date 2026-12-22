import { useState } from 'react'
import { t, type Lang } from '../../i18n'
import { motionActive, setMotion } from '../motion'

export function MotionToggle({ lang }: { lang: Lang }) {
  const [on, setOn] = useState(motionActive)
  return (
    <div className="setting-row">
      <span className="mono-label" id="lbl-motion">{t(lang, 'settings.motion')}</span>
      <button
        type="button"
        className={`chip${on ? ' chip--on' : ''}`}
        aria-pressed={on}
        aria-labelledby="lbl-motion"
        onClick={() => { setMotion(!on); setOn(!on) }}
      >
        {t(lang, on ? 'settings.on' : 'settings.off')}
      </button>
    </div>
  )
}

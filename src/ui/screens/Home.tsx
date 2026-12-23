import { useEffect, useMemo, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import { Dust } from '../components/Dust'
import { MotionToggle } from '../components/MotionToggle'
import { Figure } from '../figure/Figure'
import type { FigureSpec } from '../figure/rig'
import { shortName } from '../format'
import { listDuels, mayChange, wantsRematch } from '../../duelo/store'
import type { DuelOpen } from '../duelo/DuelApp'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
  onDuel(open: DuelOpen): void
}

export function Home({ state, dispatch, onDuel }: Props) {
  const { lang, resumePhase, career, currentOffer } = state
  const saved = resumePhase !== null
  const [titleTop, titleBottom] = t(lang, 'home.title').split(' ')
  const [skipped, setSkipped] = useState(false)
  const [duels, setDuels] = useState(() => listDuels().slice(0, 5))
  // não há aviso no celular: é aqui que a pessoa descobre que chegou a vez dela
  useEffect(() => {
    const look = () => {
      if (document.hidden || !listDuels().some(mayChange)) return
      void import('../../duelo/check').then(m => m.checkWaiting()).then(() => setDuels(listDuels().slice(0, 5)), () => {})
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  const num = saved ? career.number ?? 8 : 8     // sem carreira, o 08 do cartaz
  const spec = useMemo<FigureSpec>(() => ({ pose: 'finishing', era: '2020s', side: 'you', num, sleeve: true, wrist: true, ball: true }), [num])

  return (
    <div className="screen home fence">
      <div className={`home__hero${skipped ? ' g-skip' : ''}`} onClick={() => setSkipped(true)}>
        <h1 className="home__title"><span className="g-spray">{titleTop}</span> <span className="g-spray">{titleBottom}</span></h1>
        <div className="stage home__stage">
          <svg className="stage__court" viewBox="0 0 200 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M3 100A97 97 0 0 1 197 100M50 100V16H150V100" /></svg>
          <Figure spec={spec} draw className="stage__fig" />
        </div>
        <div className="home__act">
          <p className="home__tagline">{t(lang, 'home.tagline')}</p>
          {saved && (
            <p className="home__save">
              {t(lang, 'home.inProgress')}
              <b>{t(lang, 'home.savelineId', {
                name: shortName(career) + (career.number == null ? '' : ` · ${career.number}`),
                n: career.seasons.length + 1,
                team: currentOffer ? teamById(currentOffer.teamId).id.toUpperCase() : '—',
              })}</b>
            </p>
          )}
          <div className="home__buttons">
            {saved && (
              <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: 'RESUME' })}>
                {t(lang, 'home.continue')}
              </button>
            )}
            <button type="button" className={`btn btn--ink${saved ? ' btn--quiet' : ''}`} onClick={() => dispatch({ type: 'START_SETUP' })}>
              {t(lang, 'home.play')}
            </button>
          </div>
          <button type="button" className="btn btn--outline home__duel" onClick={() => onDuel('new')}>{t(lang, 'duel.home')}</button>
          <p className="mono-label home__note">{t(lang, saved ? 'home.noteSetup' : 'home.note')}</p>
        </div>
        <Dust idle />
      </div>

      <div className="home__more">
        {duels.length > 0 && (
          <section data-private>
            <h2>{t(lang, 'duel.home.list')}</h2>
            {duels.map(d => (
              <button key={d.code} type="button" className="row home__duelrow" onClick={() => onDuel({ code: d.code, key: null })}>
                <span>{d.foe ?? d.vs ?? t(lang, 'duel.home.nobody', { code: d.code })}</span>
                <b>{t(lang, 'duel.status.' + (d.over ? 'over' : wantsRematch(d) ? 'rematch' : d.last === 'result' ? 'done' : d.last === 'wait' ? 'wait' : 'yours'))}</b>
              </button>
            ))}
          </section>
        )}
        <section>
          <h2>{t(lang, 'home.steps.label')}</h2>
          <ol className="home__steps">
            {([1, 2, 3] as const).map(n => <li key={n}>{t(lang, `home.steps.${n}`)}</li>)}
          </ol>
        </section>

        <section>
          <div className="setting-row">
            <span className="mono-label" id="lbl-lang">{t(lang, 'settings.lang')}</span>
            <div className="home__langs" role="group" aria-labelledby="lbl-lang">
              {(['pt', 'en'] as const).map(l => (
                <button key={l} type="button" className={`chip${lang === l ? ' chip--on' : ''}`} aria-pressed={lang === l}
                  onClick={() => dispatch({ type: 'SET_LANG', lang: l })}>
                  {t(lang, `lang.${l}`)}
                </button>
              ))}
            </div>
          </div>
          {saved && (
            <div className="setting-row">
              <span className="mono-label" id="lbl-time">{t(lang, 'settings.timePressure')}</span>
              <button type="button" className={`chip${state.timePressure ? ' chip--on' : ''}`} aria-pressed={state.timePressure} aria-labelledby="lbl-time"
                onClick={() => dispatch({ type: 'TOGGLE_TIME_PRESSURE' })}>
                {t(lang, state.timePressure ? 'settings.on' : 'settings.off')}
              </button>
            </div>
          )}
          <MotionToggle lang={lang} />
        </section>

        <nav className="home-footer">
          {([
            ['footer.howto', lang === 'pt' ? '/como-jogar' : '/en/how-to-play'],
            ['footer.about', lang === 'pt' ? '/sobre' : '/en/about'],
            ['footer.privacy', lang === 'pt' ? '/privacidade' : '/en/privacy'],
            ['footer.terms', lang === 'pt' ? '/termos' : '/en/terms'],
          ] as const).map(([key, href]) => <a key={key} href={href} className="mono-label">{t(lang, key)}</a>)}
        </nav>
      </div>
    </div>
  )
}

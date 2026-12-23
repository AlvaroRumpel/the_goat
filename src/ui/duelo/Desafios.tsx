// Os desafios que cada um joga sozinho antes de montar os ataques: duas rodadas de arremesso e uma jogada na prancheta.
// Cada bola é gravada quando sai da mão: recarregar não devolve bola.
import { useState } from 'react'
import { t, type Lang } from '../../i18n'
import { initLeague } from '../../data/league'
import { aim, BALLS, guideOf, madeIt, ROUNDS, shotScenes } from '../../engine/duelo/shots'
import { playTeams } from '../../engine/duelo/rules'
import type { Build } from '../../engine/types'
import { summarize } from '../../duelo/run'
import type { DuelLocal } from '../../duelo/store'
import { PlaybookGame } from '../minigames/Playbook'
import { ShotStage } from '../minigames/Shot'
import { Quadro, short } from './parts'

interface Props { l: DuelLocal; lang: Lang; save(p: Partial<DuelLocal>): void; onExit(): void }

/** Largada e fim de cada desafio: título, texto e um botão. */
function Pagina({ title, go, onGo, children }: { title: string; go: string; onGo(): void; children: React.ReactNode }) {
  return (
    <div className="mg du-page">
      <h2 className="mg-title">{title}</h2>
      {children}
      <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={onGo}>{go}</button>
    </div>
  )
}

const Bolas = ({ lang, done }: { lang: Lang; done: boolean[] }) => (
  <div className="du-pips du-balls" role="img" aria-label={t(lang, 'duel.shots.count', { n: done.filter(Boolean).length })}>
    {Array.from({ length: BALLS }, (_, i) => <i key={i} className={done[i] ? 'is-in' : i < done.length ? '' : 'is-next'}><b>{i >= done.length ? '' : done[i] ? '✓' : '✕'}</b></i>)}
  </div>
)

export function Arremessos({ l, lang, save, onExit }: Props) {
  const round = l.seen ?? 0, all = l.shots ?? [], done = all[round] ?? []
  const [ball, setBall] = useState(done.length)            // a bola na tela; `done` já conta a que está no ar
  const [live, setLive] = useState(ball > 0)
  const [attrs] = useState(() => summarize(l.run!).attrs)
  const [scenes] = useState(() => shotScenes(l.seed, round))
  const title = t(lang, 'duel.shots.title.' + round), scene = scenes[ball], foe = short(l.foe) || t(lang, 'duel.foe')
  const made = done[ball]

  const body = () => {
    if (!live) return (
      <Pagina title={title} go={t(lang, 'duel.shots.go')} onGo={() => setLive(true)}>
        <p className="du-big">{t(lang, 'duel.shots.intro.' + round)}</p>
        <ul className="mg-ready__rules">{[1, 2, 3].map(i => <li key={i}>{t(lang, 'duel.shots.rule.' + i)}</li>)}</ul>
      </Pagina>
    )
    if (!scene) return (
      <Pagina title={title} go={t(lang, round + 1 < ROUNDS ? 'duel.shots.next' : 'duel.play.next')} onGo={() => save({ seen: round + 1 })}>
        <Bolas lang={lang} done={done} />
        <p className="du-big">{t(lang, 'duel.shots.count', { n: done.filter(Boolean).length })}</p>
        <p>{t(lang, 'duel.shots.secret', { foe })}</p>
      </Pagina>
    )
    return (
      <ShotStage key={ball} scene={scene} skill={guideOf(attrs, scene.kind)} rival={round === 1 ? t(lang, 'duel.shots.marker') : null} number={l.me.number} lang={lang} quick
        outcome={made === undefined ? null : { success: made, injury: false }} launch={aim}
        head={<div className="mg-head"><h2 className="mg-title">{title}</h2>
          {ball === 0 && !done.length ? <p className="mg-head__hint">{t(lang, 'mg.hint.shot')}</p> : <Bolas lang={lang} done={done.slice(0, ball)} />}</div>}
        onShot={(f, holdMs) => {
          const shots = [...all]
          shots[round] = [...done, madeIt(f)]
          save({ shots })
          setTimeout(() => setBall(ball + 1), holdMs)
        }} />
    )
  }
  return <Quadro l={l} lang={lang} clock={t(lang, 'duel.shots.clock', { n: round + 1 })} onExit={onExit}>{body()}</Quadro>
}

const HOLD = 2600
export function Jogada({ l, lang, save, onExit }: Props) {
  const [live, setLive] = useState(false), [over, setOver] = useState(l.play !== undefined)
  const [set] = useState(() => {
    const attributes = summarize(l.run!).attrs, [us, them] = playTeams(l.seed)
    return { build: { attributes } as Build, us, context: { kind: 'seedRace' as const, opponentTeamId: them }, league: initLeague() }
  })
  const foe = short(l.foe) || t(lang, 'duel.foe')
  return (
    <Quadro l={l} lang={lang} clock={t(lang, 'duel.play.clock')} onExit={onExit}>
      {over ? (
        <Pagina title={t(lang, 'duel.play.title')} go={t(lang, 'duel.play.done')} onGo={() => save({ seen: ROUNDS + 1 })}>
          <p className="du-big">{t(lang, 'duel.play.score', { n: l.play! })}</p>
          <p>{t(lang, l.play ? 'duel.shots.secret' : 'duel.play.lost', { foe })}</p>
        </Pagina>
      ) : live ? (
        <PlaybookGame seed={l.seed} context={set.context} build={set.build} age={26} quarter={1} league={set.league} teamId={set.us} number={l.me.number} lastName="" lang={lang}
          outcome={l.play === undefined ? null : { momentId: 'clutch', optionId: 'mgMid', success: l.play >= 50, injury: false, delta: 0, clock: '' }}
          onResolve={r => { save({ play: Math.round(r.quality * 100) }); setTimeout(() => setOver(true), HOLD) }} />
      ) : (
        <Pagina title={t(lang, 'duel.play.title')} go={t(lang, 'duel.play.go')} onGo={() => setLive(true)}>
          <p className="du-big">{t(lang, 'duel.play.intro')}</p>
          <ul className="mg-ready__rules">{[1, 2, 3, 4].map(i => <li key={i}>{t(lang, 'duel.play.rule.' + i)}</li>)}</ul>
        </Pagina>
      )}
    </Quadro>
  )
}

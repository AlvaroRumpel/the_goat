import { useEffect, useMemo, useState } from 'react'
import { t, type Lang } from '../../i18n'
import { DT, type Attack, type Play } from '../../engine/duelo/clash'
import { POSSESSIONS } from '../../engine/duelo/rules'
import { boardOf, playOf } from '../../duelo/step'
import { Placar } from './Ataques'
import { describe, Options, short, type DuelScreen } from './parts'
import { Desfecho, Quadra, shout, why } from './Quadra'

/** Como o outro defendeu os meus cinco, um a um. */
export function Replay({ l, v, lang, save, onExit }: DuelScreen & { onExit(): void }) {
  const n = l.watched, foe = short(v.foe!.name), mine = v.me.prep!, d = v.foe!.defs![n], attack = mine.attacks[n], board = boardOf(v, n)
  const play = useMemo(() => playOf(attack, mine.summary.attrs, v.foe!.prep!.summary.attrs, v.seed, v.me.side, n, d), [attack, mine, v, n, d])
  const next = t(lang, n === POSSESSIONS - 1 ? (v.me.defs.length < POSSESSIONS ? 'duel.watch.turn' : 'duel.defend.last') : 'duel.attack.next')
  const go = () => save({ watched: n + 1 })
  const [on, setOn] = useState(n > 0)                         // a página de largada: aqui não se joga, só se assiste
  if (!on) return (
    <Placar lang={lang} us={board.us} them={board.them} foe={foe} clock={t(lang, 'duel.watch.label')}>
      <div className="mg du-page">
        <h2 className="mg-title">{t(lang, 'duel.title.watch')}</h2>
        <p className="du-big">{t(lang, 'duel.watch.intro', { foe })}</p>
        <p>{t(lang, 'duel.watch.who', { foe })}</p>
        <p className="du-note">{t(lang, v.me.defs.length < POSSESSIONS ? 'duel.watch.then' : 'duel.watch.end', { foe })}</p>
        <Options l={l} lang={lang} className="mg-skip" onExit={onExit} />
        <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={() => setOn(true)}>{t(lang, 'duel.watch.go')}</button>
      </div>
    </Placar>
  )
  return (
    <Placar lang={lang} us={board.us} them={board.them} foe={foe} clock={t(lang, 'duel.watch.clock', { n: n + 1 })}>
      <div className="mg" key={n}>
        <div className="mg-head"><h2 className="mg-title">{t(lang, 'duel.title.foeDefends')}</h2>
          <p className="mg-head__hint">{t(lang, d.bot ? 'duel.watch.bot' : 'duel.watch.hint', { foe })} {describe(lang, attack)}.</p></div>
        {play ? <Filme lang={lang} play={play} attack={attack} foe={foe} nums={[v.me.number, v.foe!.number]} next={next} onNext={go} />
          // posse de outra versão do jogo: o resultado gravado vale, sem animação
          : <div className="du-page du-told">
              <p className="du-big">{shout(lang, d.end, true, foe)}. {why(lang, d.end, true, foe)}.</p>
              <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={go}>{next}</button>
            </div>}
        <div className="du-foot">
          {n < POSSESSIONS - 1 && <button type="button" className="mg-skip" onClick={() => save({ watched: POSSESSIONS })}>{t(lang, 'duel.watch.skip')}</button>}
          <Options l={l} lang={lang} className="mg-skip" onExit={onExit} />
        </div>
      </div>
    </Placar>
  )
}

function Filme({ lang, play, attack, foe, nums, next, onNext }: { lang: Lang; play: Play; attack: Attack; foe: string; nums: [number, number]; next: string; onNext(): void }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI(x => Math.min(x + 1, play.frames.length - 1)), DT * 1000)
    return () => clearInterval(id)
  }, [play])
  const s = play.frames[i]
  return (
    <Quadra lang={lang} s={s} mine num={nums[0]} rivalNum={nums[1]} foe={foe}>
      {s.end && <Desfecho lang={lang} end={s.end} three={attack.finish === 'shoot'} mine foe={foe} next={next} onNext={onNext} />}
    </Quadra>
  )
}

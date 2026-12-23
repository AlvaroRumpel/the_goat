import { useState } from 'react'
import { t, type Lang } from '../../i18n'
import { botAttacks, seedOf, sideOf, type Attrs } from '../../engine/duelo/clash'
import { track } from '../analytics'
import { Placar } from './Ataques'
import { Posse, Regras } from './Defesa'

/** Enquanto o outro não joga: posses avulsas contra o computador, que ataca com os mesmos atributos que você.
 *  Nada é gravado nem enviado. `news`: o duelo andou; a posse em curso termina e a pessoa sai quando quiser. */
export function Treino({ lang, attrs, num, news, onExit }: { lang: Lang; attrs: Attrs; num: number; news: boolean; onExit(): void }) {
  const [seed] = useState(() => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1)
  const [plan] = useState(() => botAttacks(seed, 100))        // ponytail: depois da centésima posse os lances se repetem
  const [side] = useState(() => sideOf(attrs))
  const [n, setN] = useState(-1)                              // -1 = página de largada
  const [ends, setEnds] = useState<boolean[]>([])             // segurou?
  const held = ends.filter(Boolean).length, foe = t(lang, 'duel.train.foe')
  const out = <button type="button" className={news ? 'mg-btn' : 'mg-skip'} onClick={onExit}>{t(lang, 'duel.train.exit')}</button>
  return (
    <Placar lang={lang} us={held} them={ends.length - held} foe={t(lang, 'duel.train.board')} clock={t(lang, 'duel.train.label')}>
      {n < 0 ? (
        <div className="mg du-page">
          <h2 className="mg-title">{t(lang, 'duel.train.title')}</h2>
          <p className="du-big">{t(lang, 'duel.train.intro')}</p>
          <Regras lang={lang} />
          {news && <p role="status" className="du-note"><b>{t(lang, 'duel.train.news')}</b></p>}
          {out}
          <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={() => { track('duel_train', { lang }); setN(0) }}>{t(lang, 'duel.train.start')}</button>
        </div>
      ) : (
        <Posse key={n} lang={lang} attack={plan[n % plan.length]} him={side} me={side} seed={seedOf(seed, 0, n)} foe={foe} nums={[num, 0]}
          hint={t(lang, news ? 'duel.train.news' : 'duel.train.hint')} next={t(lang, 'duel.defend.next')}
          foot={<div className="du-foot">{out}</div>}
          onEnd={(_, end) => setEnds(e => [...e, end.pts === 0])} onNext={() => setN(n + 1)} />
      )}
    </Placar>
  )
}

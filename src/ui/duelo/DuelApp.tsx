// O duelo por cima do jogo: decide a tela a partir do aparelho e do servidor (src/duelo/step.ts).
// Nada aqui toca a carreira solo.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action } from '../../state'
import type { Lang } from '../../i18n'
import { t } from '../../i18n'
import { teamById } from '../../data/teams'
import { duelApi } from '../../duelo/api'
import { playRun } from '../../duelo/run'
import { duelStep, localOf, syncLocal } from '../../duelo/step'
import { clearPending, dropDuel, duelLang, freshest, keepKey, loadDuel, pendingKey, rematchKey, saveDuel, setDuelLang, setOpenCode, type DuelLocal } from '../../duelo/store'
import type { DuelError, DuelInvite, DuelView } from '../../duelo/wire'
import type { DuelPrep } from '../../duelo/wire'
import { track } from '../analytics'
import { AttrDraft } from '../screens/AttrDraft'
import { Ataques } from './Ataques'
import { Aviso, Erro } from './Aviso'
import { Comparacao } from './Comparacao'
import { Convite } from './Convite'
import { Defesa } from './Defesa'
import { Arremessos, Jogada } from './Desafios'
import { Entrar } from './Entrar'
import { Enviar, Espera, Vencido } from './Espera'
import { DuelBar } from './parts'
import { Replay } from './Replay'
import { Resultado } from './Resultado'
import { Temporada } from './Temporada'
import { Time } from './Time'
import { Treino } from './Treino'
import '../../styles/duelo.css'

export type DuelOpen = { code: string; key: string | null } | 'new'
interface Props { open: DuelOpen; onOpen(o: DuelOpen): void; onExit(): void }

export function DuelApp({ open, onOpen, onExit }: Props) {
  const [lang, setLang] = useState<Lang>(duelLang)
  const code = open === 'new' ? null : open.code
  useEffect(() => { document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en' }, [lang])
  useEffect(() => { setOpenCode(code); window.scrollTo(0, 0) }, [code])
  const pick = (l: Lang) => { setLang(l); setDuelLang(l) }
  const exit = () => { setOpenCode(null); onExit() }
  const born = (v: DuelView, key: string) => { saveDuel(localOf(v, key, lang)); onOpen({ code: v.code, key }) }
  return (
    <div className="duel" data-private>
      {open === 'new'
        ? <Entrar lang={lang} onLang={pick} onDone={born} onCode={onOpen} onExit={exit} />
        : <Duelo key={open.code + (open.key ?? '')} code={open.code} link={open.key} lang={lang} onLang={pick} onBorn={born} onOpen={onOpen} onExit={exit} />}
    </div>
  )
}

const POLL = 15_000
const LIVE = ['wait', 'invite', 'result']                  // telas em que se espera o outro: aceitar, jogar, pedir revanche
const FRESH = [...LIVE, 'compare']       // telas em que o que chega do servidor pode trocar a tela

function Duelo({ code, link, lang, onLang, onBorn, onOpen, onExit }: {
  code: string; link: string | null; lang: Lang; onLang(l: Lang): void; onBorn(v: DuelView, key: string): void; onOpen(o: DuelOpen): void; onExit(): void
}) {
  const [l, setL] = useState(() => { const d = loadDuel(code); if (!d && link) keepKey(code, link); return d })
  const [v, setV] = useState<DuelView | null>(null)
  const [invite, setInvite] = useState<DuelInvite | null>(null)
  const [err, setErr] = useState<DuelError | null>(null)
  const [full, setFull] = useState(false)                    // o navegador recusou guardar
  const [closed, setClosed] = useState(false)                // já viu o balanço da terceira temporada
  const [train, setTrain] = useState(false)                  // treinando enquanto espera
  const cur = useRef(l)

  const put = useCallback((n: DuelLocal) => {
    cur.current = n
    setL(n)
    const ok = saveDuel(n)
    setFull(!ok)
    if (ok) clearPending(code)
  }, [code])
  // outra aba pode ter andado neste duelo: antes de gravar por cima, adota o que ela deixou
  const catchUp = useCallback(() => {
    const n = cur.current ? freshest(cur.current) : loadDuel(code)
    if (n === cur.current) return false
    cur.current = n
    setL(n)
    return true
  }, [code])
  const save = useCallback((p: Partial<DuelLocal>) => { catchUp(); put({ ...cur.current!, ...p, at: Date.now() }) }, [catchUp, put])
  const take = useCallback((view: DuelView, key: string) => {
    setErr(null)
    setV(view)
    put(cur.current ? syncLocal(cur.current, view, lang) : localOf(view, key, lang))
  }, [put, lang])
  const apply = useCallback((view: DuelView) => take(view, cur.current!.key), [take])
  const refresh = useCallback(async (): Promise<DuelError | null> => {
    catchUp()
    const mine = cur.current, key = mine?.key ?? link ?? pendingKey(code)
    const r = await duelApi.read(code, key)
    if (!r.ok) {
      if (mine && (r.error === 'missing' || r.error === 'expired')) save({ over: true })
      setErr(r.error)
    } else if ('me' in r.data) take(r.data, key)
    else { setInvite(r.data); setErr(mine ? 'denied' : null) }
    return r.ok ? null : r.error
  }, [catchUp, code, link, save, take])

  const step = l && duelStep(l, v)
  const at = useRef(step)
  at.current = step
  useEffect(() => { void refresh() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const look = () => { if (!document.hidden) catchUp(); if (!document.hidden && at.current && FRESH.includes(at.current)) void refresh() }
    const id = setInterval(() => { if (at.current && LIVE.includes(at.current)) look() }, POLL)
    document.addEventListener('visibilitychange', look)
    window.addEventListener('storage', catchUp)
    return () => { clearInterval(id); window.removeEventListener('storage', catchUp); document.removeEventListener('visibilitychange', look) }
  }, [refresh, catchUp])
  useEffect(() => { window.scrollTo(0, 0) }, [step])
  // situação que a lista da Home mostra
  const known = step !== null && (v !== null || !l!.prep)
  useEffect(() => { if (known && cur.current!.last !== step) save({ last: step! }) }, [known, step, save])

  const remake = async (prep: DuelPrep): Promise<DuelError | null> => {
    const slot = `r-${code}`, key = pendingKey(slot)
    const r = await duelApi.create(key, cur.current!.me, { seed: cur.current!.seed, prep })
    if (!r.ok) return r.error
    track('duel_created', { lang })
    onBorn(r.data, key)
    if (loadDuel(r.data.code)) clearPending(slot)
    return null
  }

  /** Pede, aceita ou reabre a revanche: é sempre o mesmo duelo para os dois. */
  const rematch = async (): Promise<DuelError | null> => {
    const saved = (c?: string) => { const d = c ? loadDuel(c) : null; return d !== null && !d.over }
    const old = v?.next?.code
    if (old && saved(old)) { onOpen({ code: old, key: null }); return null }
    const key = await rematchKey(cur.current!.key), r = await duelApi.rematch(code, cur.current!.key, key)
    if (!r.ok) return r.error
    track('duel_rematch', { lang, accepted: r.data.foe !== null })
    if (saved(r.data.code)) onOpen({ code: r.data.code, key: null })      // já estava aqui: não apaga o que foi jogado
    else onBorn(r.data, key)
    return null
  }

  if (!l) {
    if (err) return <Erro lang={lang} error={err} onRetry={() => void refresh()} onExit={onExit} />
    if (!invite) return <Aviso lang={lang} title={t(lang, 'duel.loading')} onExit={onExit} />
    if (invite.full) return <Erro lang={lang} error="full" onRetry={() => void refresh()} onExit={onExit} />
    return <Entrar lang={lang} onLang={onLang} invite={invite} onDone={take} onFail={setErr} onExit={onExit} />
  }

  const game = l.run && { ...l.run.game, lang }
  const play = (a: Action) => { if (catchUp()) return; const c = cur.current!, run = c.run && playRun(c.run, c.side, a); if (run && run !== c.run) { save({ run }); window.scrollTo(0, 0) } }
  const bar = (text: React.ReactNode) => <DuelBar l={l} lang={lang} onExit={onExit}>{text}</DuelBar>
  const seasonBar = () => {
    const done = l.run!.seasons.length, now = game!.phase === 'seasonResult' ? done : done + 1, team = game!.currentOffer?.teamId
    return bar(<>{l.me.name} · {l.me.number}{team && ` · ${teamById(team).id.toUpperCase()}`} <span className="du-ts" role="img" aria-label={t(lang, 'duel.season.of', { n: now })}>{[1, 2, 3].map(n => <i key={n} className={n === now ? 'is-now' : n < now ? 'is-done' : ''}>T{n}</i>)}</span></>)
  }
  const ui = { l, lang, save, apply, refresh, onExit }

  const screen = () => {
    if (train && l.prep) return <Treino lang={lang} attrs={l.prep.summary.attrs} num={l.me.number} news={step !== 'wait'} onExit={() => { setTrain(false); window.scrollTo(0, 0) }} />
    switch (step!) {
      case 'over': return <Vencido l={l} lang={lang} onRemake={() => remake(l.prep!)} onDrop={() => { dropDuel(code); onExit() }} onExit={onExit} />
      case 'invite': return <Convite l={l} v={v} lang={lang} save={save} onExit={onExit} />
      case 'draft': return <AttrDraft state={game!} dispatch={play} bar={bar(t(lang, 'duel.sameLegends'))} />
      case 'team': return <Time state={game!} dispatch={play} bar={bar(<>{l.me.name} · {l.me.number}</>)} />
      case 'season': return <Temporada key={l.run!.seasons.length} state={game!} last={l.run!.seasons.at(-1)} bar={seasonBar()} dispatch={play} />
      case 'shots': return closed || l.shots
        ? <Arremessos key={l.seen ?? 0} l={l} lang={lang} save={save} onExit={onExit} />
        : <Temporada state={game!} last={l.run!.seasons.at(-1)} bar={seasonBar()} dispatch={play} onDone={() => { setClosed(true); window.scrollTo(0, 0) }} />
      case 'play': return <Jogada l={l} lang={lang} save={save} onExit={onExit} />
      case 'attacks': return <Ataques l={l} lang={lang} save={save} onExit={onExit} />
      case 'send': return <Enviar {...ui} />
      case 'compare': return <Comparacao {...ui} v={v!} bar={bar(t(lang, 'duel.compare.label'))} />
      case 'watch': return <Replay {...ui} v={v!} />
      case 'defend': return <Defesa {...ui} v={v!} />
      case 'result': return <Resultado {...ui} v={v!} bar={bar(t(lang, 'duel.result.label'))} onRematch={rematch} />
      case 'wait':
        if (v) return <Espera {...ui} v={v} bar={bar(t(lang, 'duel.wait.label'))} onTrain={() => { setTrain(true); window.scrollTo(0, 0) }} />
        return err ? <Erro lang={lang} error={err} onRetry={() => void refresh()} onExit={onExit} /> : <Aviso lang={lang} title={t(lang, 'duel.loading')} onExit={onExit} />
    }
  }
  return <>{full && <p role="alert" className="du-lost">{t(lang, 'duel.noStorage')}</p>}{screen()}</>
}

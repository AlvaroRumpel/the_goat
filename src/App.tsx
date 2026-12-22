import { lazy, Suspense, useEffect, useReducer, useRef, useState } from 'react'
import { gameReducer, initialState, loadState } from './state'
import { Home } from './ui/screens/Home'
import { Setup } from './ui/screens/Setup'
import { AttrDraft } from './ui/screens/AttrDraft'
import { NbaDraft } from './ui/screens/NbaDraft'
import { Season } from './ui/screens/Season'
import { Verdict } from './ui/screens/Verdict'
import { Game } from './ui/screens/Game'
import { GameResult } from './ui/screens/GameResult'
import { SeasonAdvance } from './ui/screens/SeasonAdvance'
import { Hub } from './ui/screens/Hub'
import { AdSlot } from './ui/components/AdSlot'
import { journeyEvents, track } from './ui/analytics'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { parseLink, takeLink } from './duelo/link'
import { duelLang, keepKey, listDuels, openCode, setDuelLang, setOpenCode } from './duelo/store'
import { t } from './i18n'
import { Aviso } from './ui/duelo/Aviso'
import type { DuelOpen } from './ui/duelo/DuelApp'

// rede ruim, ou aba aberta antes de uma publicação: avisa e recarrega, sem perder o convite
const NoDuel = ({ onExit }: { onExit(): void }) => {
  const lang = duelLang()
  return (
    <Aviso lang={lang} title={t(lang, 'duel.error.offline.title')} text={t(lang, 'duel.error.offlineNow')} onExit={() => { setOpenCode(null); onExit() }}>
      <button type="button" className="btn btn--primary" onClick={() => location.reload()}>{t(lang, 'duel.retry')}</button>
    </Aviso>
  )
}
const DuelApp = lazy(() => import('./ui/duelo/DuelApp').then(m => ({ default: m.DuelApp }), () => ({ default: NoDuel as typeof import('./ui/duelo/DuelApp').DuelApp })))
/** O link some do endereço ao ser lido: guarda na aba o que ele trazia, para uma recarga não perder. */
const remember = <T extends { code: string; key: string | null } | null>(link: T): T => {
  if (link) { setOpenCode(link.code); if (link.key) keepKey(link.code, link.key) }
  return link
}
// link de duelo que abriu a página, ou o duelo aberto nesta aba antes de recarregar
const bootDuel: DuelOpen | null = remember(takeLink()) ?? (c => (c ? { code: c, key: null } : null))(openCode())

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => {
    const saved = loadState()
    // ?lang=en|pt (links das páginas estáticas) manda sobre o save; sem ele, pt.
    const q = new URLSearchParams(window.location.search).get('lang')
    const urlLang = q === 'en' || q === 'pt' ? q : null
    if (!saved) return initialState(urlLang ?? (bootDuel || listDuels().length ? duelLang() : 'pt'))     // quem só jogou duelo segue no idioma dele
    if (urlLang) saved.lang = urlLang
    if (saved.phase === 'home') return saved
    // boot sempre na Home; nada é persistido até o primeiro dispatch (spec §4)
    const midSetup = saved.phase === 'setupMode' || saved.phase === 'setupIdentity'
    // Save só é apagado em BEGIN_CAREER ("Começar a carreira", irreversível) — abrir/
    // navegar o Setup preserva o resumePhase do save anterior (Setup não tem back).
    return { ...saved, phase: 'home' as const, resumePhase: midSetup ? (saved.resumePhase ?? null) : saved.phase, hubOpen: false }
  })
  const [duel, setDuel] = useState(bootDuel)
  const p = state.phase
  // A1: a seção SEO estática do index.html só aparece na Home
  useEffect(() => { document.body.dataset.phase = duel ? 'duelo' : p }, [p, duel])
  const prevState = useRef(state)
  useEffect(() => {
    for (const [e, props] of journeyEvents(prevState.current, state)) track(e, props)
    prevState.current = state
  }, [state])
  useEffect(() => { if (!duel) document.documentElement.lang = state.lang === 'pt' ? 'pt-BR' : 'en' }, [state.lang, duel])
  // link de duelo tocado com o jogo já aberto: a página não recarrega, só o trecho depois do # muda
  useEffect(() => {
    const go = () => {
      const link = parseLink(location.hash)
      if (!link) return
      history.replaceState(null, '', location.pathname + location.search)
      setDuel(remember(link))
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  // duelo aberto: a carreira fica como está, sem receber nem gravar nada
  if (duel) return (
    <>
      <ErrorBoundary onCrash={() => setOpenCode(null)}>
        <Suspense fallback={<div className="screen" />}>
          <DuelApp open={duel} onOpen={setDuel} onExit={() => setDuel(null)} />
        </Suspense>
      </ErrorBoundary>
      <AdSlot slot="bar" />
    </>
  )
  const screen =
    p === 'home' ? <Home state={state} dispatch={dispatch} onDuel={o => { if (o === 'new' || loadState()) setDuelLang(state.lang); setDuel(o) }} /> :
    p === 'setupMode' || p === 'setupIdentity' ? <Setup state={state} dispatch={dispatch} /> :
    p === 'attrDraft' || p === 'draftDone' ? <AttrDraft state={state} dispatch={dispatch} /> :
    p === 'nbaDraft' ? <NbaDraft state={state} dispatch={dispatch} /> :
    p === 'verdict' ? <Verdict state={state} dispatch={dispatch} /> :
    p === 'keyGame' || p === 'playoffGame' ? <Game state={state} dispatch={dispatch} /> :
    p === 'gameResult' ? <GameResult state={state} dispatch={dispatch} /> :
    p === 'seasonAdvance' ? <SeasonAdvance state={state} dispatch={dispatch} /> :
    <Season state={state} dispatch={dispatch} />
  return (
    <>
      {/* hub aberto = tela de baixo inerte (sem foco/tab por trás do overlay) */}
      <div style={{ display: 'contents' }} inert={state.hubOpen}>{screen}</div>
      {state.hubOpen && <Hub state={state} dispatch={dispatch} />}
      <AdSlot slot="bar" />
    </>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { activeBuild, type Action, type GameState } from '../../state'
import { t } from '../../i18n'
import { minigameFor, minigameSeed, type MinigameKind, type MinigameResult } from '../../engine/minigames'
import type { Lang } from '../../i18n'
import { Figure } from '../figure/Figure'
import type { FigureSpec } from '../figure/rig'
import { Head } from './Head'
import { PlaybookGame } from './Playbook'
import { ShotGame } from './Shot'
import { DefenseGame } from './Defense'
import { track } from '../analytics'

const HOLD_MS = 1800   // faixa de desfecho (aparece a ~800ms na prancheta/muralha) fica visível ≥ 1s

export interface Board { us: number; them: number; ourId: string; oppId: string; clock: string }

/** Tela cheia do minigame: asfalto, placar e o que vier dentro. O laboratório usa a mesma. */
export function MinigameFrame({ kind, board, className = '', children }: { kind: MinigameKind; board: Board; className?: string; children: ReactNode }) {
  return (
    <div className={`game-decision mg-frame${kind === 'playbook' ? '' : ' fence'} ${className}`}>
      <div className="mg-card mg-board">
        <b>{board.ourId} {board.us}</b><span>{board.clock}</span><b className="mg-rival">{board.oppId} {board.them}</b>
      </div>
      {children}
    </div>
  )
}

// Painel de decisão do modo arcade: no lugar das 2-3 opções, o minigame do momento.
// Fluxo: minigame chama onResolve → DECIDE_MOMENT (engine resolve com exec) → o painel
// segura o MESMO minigame por HOLD_MS com `outcome` preenchido (animação do desfecho)
// → solta. No último momento o reducer NÃO fecha o jogo (arcade segura em
// momentIndex === moments.length); FINISH_GAME fecha depois da animação.
export function ArcadePanel({ state, dispatch, active, board }: { state: GameState; dispatch: Dispatch<Action>; active: boolean; board: Board }) {
  const lang = state.lang
  const pending = state.pendingGame!
  const [holding, setHolding] = useState<number | null>(null)
  const [readyIdx, setReadyIdx] = useState<number | null>(null)   // momento cuja tela de regras já foi aceita
  const idx = holding ?? pending.momentIndex
  const moment = pending.moments[idx]
  const outcome = pending.outcomes[idx] ?? null
  const holdMs = useRef(HOLD_MS)                                  // o minigame pode pedir mais (animação do voo)
  const seedRef = useRef<{ idx: number; seed: number } | null>(null)
  if (moment && seedRef.current?.idx !== idx) seedRef.current = { idx, seed: minigameSeed(state.seed, state.rngCalls) }
  // placar do momento: congela enquanto o desfecho está na tela (atrás dele o jogo já andou)
  const boardRef = useRef(board)
  if (holding === null) boardRef.current = board
  const firstGame = state.career.seasons.length === 0 && state.keyGameResults.length === 0
  const lastMoment = pending.momentIndex >= pending.moments.length

  useEffect(() => {
    if (holding === null) return
    const id = setTimeout(() => {
      setHolding(null)
      if (lastMoment) dispatch({ type: 'FINISH_GAME' })
    }, holdMs.current)
    return () => clearTimeout(id)
  }, [holding, lastMoment, dispatch])

  // jogo já resolvido (ex.: recarregou no meio do hold): fecha sem animação
  useEffect(() => {
    if (holding === null && lastMoment) dispatch({ type: 'FINISH_GAME' })
  }, [holding, lastMoment, dispatch])

  // estável: os minigames guardam esta função em ref e um novo objeto por render reiniciaria
  // os efeitos deles (laço de rAF/intervalo) a cada frame
  const mgKind = moment ? minigameFor(moment) : null
  const onResolve = useCallback((r: MinigameResult, hold?: number) => {
    if (holding !== null) return
    holdMs.current = Math.max(HOLD_MS, hold ?? 0)
    setHolding(idx)
    track('minigame_result', { kind: mgKind, quality: r.quality ?? null, turnover: !!r.turnover })
    dispatch({ type: 'DECIDE_MOMENT', optionId: r.optionId, exec: { quality: r.quality, turnover: r.turnover } })
  }, [holding, idx, dispatch, mgKind])

  // a build de hoje, a mesma do motor; estável entre renders porque os minigames memorizam por ela
  const build = useMemo(
    () => activeBuild({ build: state.build, growth: state.growth, age: state.age }), [state.build, state.growth, state.age],
  )

  if (!moment) return null
  if (holding === null && !active) return null
  const kind = minigameFor(moment)
  const Comp = kind === 'shot' ? ShotGame : kind === 'defense' ? DefenseGame : PlaybookGame
  // nada monta (relógio nenhum corre) antes do JOGAR
  const ready = readyIdx === idx || holding !== null
  return (
    <MinigameFrame kind={kind} board={boardRef.current}>
      {!ready ? (
        <ReadyCard kind={kind} lang={lang} number={state.career.number} onGo={() => setReadyIdx(idx)}
          label={t(lang, 'moment.' + moment.id + '.label')} situation={t(lang, moment.situationKey, moment.params)}
          tutorial={firstGame ? t(lang, 'game.tutorialArcade') : null} />
      ) : (
        <Comp
          key={idx}
          seed={seedRef.current!.seed}
          context={pending.context}
          build={build}
          age={state.age}
          quarter={Math.min(4, Math.floor(moment.at / 12) + 1)}
          league={state.league!}
          teamId={state.pendingPlayoffs?.finalOffer.teamId ?? state.currentOffer!.teamId}
          number={state.career.number}
          lastName={state.career.lastName}
          lang={lang}
          onResolve={onResolve}
          outcome={outcome}
        />
      )}
      {holding === null && (
        <button type="button" onClick={() => dispatch({ type: 'SKIP_GAME' })}
          className="mg-skip">
          {t(lang, 'game.simulate')}
        </button>
      )}
    </MinigameFrame>
  )
}

const POSE: Record<MinigameKind, Omit<FigureSpec, 'num'>> = {
  playbook: { pose: 'passing', era: '2020s', side: 'you', ball: true, sleeve: true, wrist: true },
  shot: { pose: 'three', era: '2020s', side: 'you', ball: true, sleeve: true, wrist: true },
  defense: { pose: 'contest', era: '2020s', side: 'you', back: true, wrist: true },
}

// "Está pronto?": a situação, as regras (uma linha por passo) e JOGAR, que nunca sai da tela.
// Só depois o minigame monta.
function ReadyCard({ kind, lang, number, label, situation, tutorial, onGo }: {
  kind: MinigameKind; lang: Lang; number: number | null; label: string; situation: string; tutorial: string | null; onGo(): void
}) {
  return (
    <div className="mg mg-ready">
      <Head kind={kind} lang={lang} />
      <div className="mg-ready__top">
        <div><span className="mono-label mono-label--red">{label}</span><p>{situation}</p></div>
        <Figure spec={{ ...POSE[kind], num: number ?? undefined }} draw />
      </div>
      <h3>{t(lang, 'mg.ready.how')}</h3>
      <p>{t(lang, 'mg.hint.' + kind)}</p>
      <ol className="mg-ready__rules">
        {t(lang, 'mg.rules.' + kind).split('\n').map((line, i) => <li key={i}>{line}</li>)}
      </ol>
      {tutorial && <p className="mg-ready__tip">{tutorial}</p>}
      <button type="button" className="mg-btn mg-btn--red mg-ready__go" onClick={onGo}>{t(lang, 'mg.ready.go')}</button>
    </div>
  )
}

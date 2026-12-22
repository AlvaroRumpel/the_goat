import { useEffect, useRef, useState, type Dispatch } from 'react'
import type { Action, GameState } from '../../state'
import { t } from '../../i18n'
import type { Award } from '../../engine/types'
import { teamById } from '../../data/teams'
import { drawShareCard, shareText, tierLines, tierName, tierSize } from '../share'
import { track } from '../analytics'
import { CareerBar } from '../components/CareerBar'
import { AdSlot } from '../components/AdSlot'
import { CountUp } from '../components/CountUp'
import type { DustHandle } from '../components/Dust'
import { Tally } from '../components/Tally'
import { Stage } from '../figure/Stage'
import { playerLook } from '../figure/look'
import type { FigureSpec } from '../figure/rig'
import { useSpin } from '../hooks/useMotion'

interface Props {
  state: GameState
  dispatch: Dispatch<Action>
}

// Link de apoio (Ko-fi, Pix via link de pagamento, etc.). Vazio = botão some.
const SUPPORT_URL = 'https://ko-fi.com/alvarorumpel'

// anéis e MVPs já estão nos quatro números
const AWARDS: Award[] = ['fmvp', 'allstar', 'scoring', 'dpoy', 'roy', 'mip']
const TIERS = ['peladeiro', 'rolePlayer', 'starter', 'allstar', 'superstar', 'legend', 'goat'] as const

export function Verdict({ state, dispatch }: Props) {
  const { lang, career } = state
  const verdict = state.verdict!
  const { totals, counts, tier, score } = verdict
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const blobRef = useRef<Blob | null>(null)
  const dust = useRef<DustHandle>(null)
  const [copied, setCopied] = useState(false)
  const [skip, setSkip] = useState(false)
  const [ready, setReady] = useState(false)   // cartão pronto, ou desistiu dele: aí compartilha só o texto
  // A7: roleta do tier — cicla os 7 tiers por 1.4s antes de cravar o veredito real
  const spin = useSpin('tier', tierName(lang, tier), TIERS.map(x => tierName(lang, x)), 1400, 95)
  const lines = tierLines(spin.text)
  const reveal = () => { setSkip(true); spin.skip() }

  const goat = tier === 'goat'
  const look: FigureSpec | null = state.build && { ...playerLook(state.build, career.number), ...(goat ? { pose: 'cheer' as const, ball: false } : {}) }

  const finalTeamId = career.seasons.at(-1)?.finalTeamId
  const finalTeam = finalTeamId ? teamById(finalTeamId) : null
  const teamLabel = finalTeam ? `${finalTeam.id.toUpperCase()} ${finalTeam.name}` : ''
  const iconics = career.seasons.flatMap((s, i) => (s.iconicMoments ?? []).map(id => ({ year: 2026 + i, id })))
  const moments = new Map<string, number>()
  for (const { id } of iconics) moments.set(id, (moments.get(id) ?? 0) + 1)

  useEffect(() => {
    if (spin.settled) dust.current?.burst(0.5, 0.95, goat ? 60 : 44)
  }, [spin.settled, goat])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    blobRef.current = null
    setReady(false)
    let stale = false
    void drawShareCard(canvas, {
      verdict, name: career.name, look, mode: career.mode ?? 'normal',
      teamLabel, seasons: career.seasons.length,
      yearFrom: 2026, yearTo: 2026 + Math.max(0, career.seasons.length - 1),
      memories: iconics.slice(0, 2).map(m => ({ year: m.year, text: t(lang, 'iconic.' + m.id) })), lang,
      // blob pronto ANTES do toque: navigator.share precisa da ativação do usuário (iOS)
    }).then(() => new Promise<Blob | null>(ok => canvas.toBlob(ok))).catch(() => null)
      .then(blob => { if (!stale) { blobRef.current = blob; setReady(true) } })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, verdict, career, teamLabel])

  async function handleShare() {
    track('share_click', { tier: verdict.tier })
    const text = shareText(lang, verdict)
    const blob = blobRef.current
    const file = blob ? new File([blob], 'the-goat.png', { type: 'image/png' }) : null
    // 1) share nativo com a imagem (mobile) — sem await antes, pra não perder a ativação
    if (file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({ text, files: [file] })
        return
      } catch (e) {
        if ((e as { name?: string }).name === 'AbortError') return   // usuário cancelou
        // sem suporte a arquivos → fallback abaixo
      }
    }
    // 2) desktop/Firefox: copia o texto e baixa o PNG
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard unavailable
    }
    if (blob) {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'the-goat.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }

  return (
    <div className={`screen verdict-screen${goat && spin.settled ? ' verdict-screen--goat' : ''}${skip ? ' g-skip' : ''}`}>
      <CareerBar state={state} dispatch={dispatch} heavy />
      <div className="verdict">
        <div className="verdict-layer--1">
          <div className="verdict__stage">
            <Stage court="circle" id="me" dust={dust} spec={look} onTap={reveal} />
          </div>
          <div className="mono-label">{spin.settled ? t(lang, 'verdict.title') : t(lang, 'verdict.rolling')}</div>
          {/* a roleta corre em giz; o nível de verdade é pichado em laranja quando ela para */}
          <h1
            key={String(spin.settled)} aria-label={tierName(lang, tier)} onClick={reveal}
            className={`headline headline--red verdict__tier${spin.settled ? ' g-spray' : ' verdict__tier--rolling'}`}
            style={{ fontSize: tierSize(lines) }}
          >
            {lines.map(l => <span key={l}>{l}</span>)}
          </h1>
          <b className="verdict__name">{career.name}</b>
          <div className="mono-label">{t(lang, 'card.teamSeasons', { team: teamLabel, n: totals.seasons })}</div>
          {counts.ring > 0 && <Tally n={counts.ring} lang={lang} />}
        </div>

        <div className="verdict__what">
          <div className="result__stats">
            {([[totals.points, 'verdict.points'], [counts.ring, 'verdict.rings'], [counts.mvp, 'verdict.mvps'], [score, 'card.legacy']] as const).map(([v, k]) => (
              <div key={k}><b><CountUp value={v} ms={skip ? 0 : 1200} /></b><span className="mono-label">{t(lang, k)}</span></div>
            ))}
          </div>

          {AWARDS.some(a => counts[a] > 0) && (
            <div>
              <div className="mono-label">{t(lang, 'result.honors')}</div>
              {AWARDS.filter(a => counts[a] > 0).map(a => (
                <div key={a} className="row"><span>{t(lang, 'award.' + a)}</span><b>{counts[a]}×</b></div>
              ))}
            </div>
          )}

          {(moments.size > 0 || verdict.chokes > 0) && (
            <div>
              {moments.size > 0 && <div className="mono-label">{t(lang, 'verdict.moments')} · +{verdict.iconicPoints}</div>}
              {[...moments].map(([id, n]) => (
                <div key={id} className="row"><span>{t(lang, 'iconic.' + id)}</span><b>{n}×</b></div>
              ))}
              {verdict.chokes > 0 && <div className="row"><span className="mark--bad">{t(lang, 'verdict.chokes', { n: verdict.chokes })}</span></div>}
            </div>
          )}

          {/* "Jogar de novo" apaga a carreira: fica no fim da página, longe do Compartilhar */}
          <div className="verdict__more">
            <button type="button" className="btn btn--outline" onClick={() => dispatch({ type: 'RESET' })}>
              {t(lang, 'share.again')}
            </button>
            {SUPPORT_URL && (
              <a className="btn btn--outline" href={SUPPORT_URL} onClick={() => track('kofi_click', { tier: verdict.tier })} target="_blank" rel="noopener noreferrer">
                {t(lang, 'support.button')}
              </a>
            )}
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} hidden />
      <AdSlot slot="pause" />
      <div className="dock">
        <button type="button" className="btn btn--primary" disabled={!ready} onClick={handleShare}>
          {t(lang, copied ? 'share.copied' : 'share.button')}
        </button>
      </div>
    </div>
  )
}

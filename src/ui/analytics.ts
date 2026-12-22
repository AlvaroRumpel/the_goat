// Analytics da jornada (PostHog US, sem cookies). Sem VITE_POSTHOG_KEY = no-op total
// (dev, testes, e2e). Só UI: o engine nunca importa isto. Estudo: docs/estudos/2026-12-09-analytics.md
import type { GameState } from '../state'

type Props = Record<string, string | number | boolean | null>
type Capture = (event: string, props?: Props) => void

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined
let capture: Capture | null = null
const queue: [string, Props | undefined][] = []

export function track(event: string, props?: Props): void {
  if (!KEY) return
  if (capture) capture(event, props)
  else if (queue.length < 100) queue.push([event, props])
}

// Carrega o SDK depois do primeiro render (não pesa no LCP); eventos até lá ficam na fila.
export function initAnalytics(): void {
  if (!KEY) return
  void import('posthog-js').then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: 'https://us.i.posthog.com',
      persistence: 'memory',          // sem cookie/localStorage: cada visita é anônima e isolada
      person_profiles: 'identified_only',
      autocapture: false,             // só os eventos abaixo
      capture_pageview: true,
      session_recording: { maskAllInputs: true, maskTextSelector: '[data-private], [data-private] *' },  // amostragem configurada no painel do PostHog
    })
    capture = (e, p) => { posthog.capture(e, p) }
    for (const [e, p] of queue.splice(0)) capture(e, p)
  })
}

// Diferença entre dois estados → marcos da jornada. Puro, para testar sem SDK.
export function journeyEvents(prev: GameState, next: GameState): [string, Props][] {
  const out: [string, Props][] = []
  if (prev.lang !== next.lang) out.push(['lang_switch', { to: next.lang }])
  const mode = next.career.mode ?? next.setup.mode
  // Cada roubo do draft de atributos: mostra em que rodada (1–8) a saída se concentra.
  if (next.picks.length > prev.picks.length) {
    out.push(['draft_round', { round: next.picks.length, slot: next.picks[next.picks.length - 1].slot, rerolls_left: next.rerollsLeft, mode }])
  }
  if (prev.phase === next.phase) return out
  const season = next.career.seasons.length
  out.push(['phase_view', { phase: next.phase, season, mode, lang: next.lang }])
  if (prev.phase === 'home' && next.phase !== 'setupMode') out.push(['career_resume', { phase: next.phase, season, mode }])
  if (prev.phase === 'setupIdentity' && next.phase === 'attrDraft') out.push(['career_start', { mode, lang: next.lang }])
  if (prev.phase === 'draftDone' && next.phase === 'nbaDraft' && next.build) {
    out.push(['draft_done', { archetype: next.build.archetype, overall: next.build.overall, pick: next.pickNumber }])
  }
  if (next.phase === 'seasonResult') {
    const s = next.career.seasons[season - 1]
    if (s) out.push(['season_done', { season, made_playoffs: s.madePlayoffs, champion: s.wonTitle, focus: s.focus ?? null, ovr: s.ovr ?? null, mode }])
  }
  if (next.phase === 'verdict' && next.verdict) {
    const v = next.verdict
    out.push(['verdict', { score: v.score, tier: v.tier, seasons: v.totals.seasons, is_goat: v.tier === 'goat', mode }])
  }
  return out
}

import { t, type Lang } from '../i18n'
import type { GameMode, Verdict } from '../engine/types'

export function shareText(lang: Lang, verdict: Verdict): string {
  return t(lang, 'share.text', {
    tier: t(lang, 'tier.' + verdict.tier),
    rings: verdict.counts.ring,
    mvps: verdict.counts.mvp,
    points: verdict.totals.points,
  })
}

export interface CardData {
  verdict: Verdict
  name: string
  number: number
  mode: GameMode
  teamLabel: string
  seasons: number
  yearFrom: number
  yearTo: number
  memories: { year: number; text: string }[]
  lang: Lang
}

// Tabela fixa de faixas de legado → percentil (apresentação, não fórmula travada;
// aproximada das distribuições do harness de calibração).
const PERCENTILE_BANDS: Array<[number, number]> = [
  [1950, 99], [1400, 96], [1000, 88], [700, 72], [450, 52], [250, 30], [0, 10],
]
export function percentileOf(score: number): number {
  return PERCENTILE_BANDS.find(([min]) => score >= min)![1]
}

const W = 1080
const H = 1350
const PAD = 52

// canvas não lê var(): mesmos valores de tokens.css
const BG = '#1C1E22'
const SURFACE = '#25282E'
const TEXT = '#F4F1E8'
const DIM = '#B4B2AA'
const LINE = '#3E434B'
const ACCENT = '#FF6B1F'
const ON_ACCENT = '#17181B'
const UI = '"Barlow Condensed", "Arial Narrow", sans-serif'
const SPRAY = `"Rubik Spray Paint", ${UI}`

function label(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  opts: { size: number; color: string; align?: CanvasTextAlign },
): void {
  ctx.save()
  ctx.font = `600 ${opts.size}px ${UI}`
  ctx.fillStyle = opts.color
  ctx.textAlign = opts.align ?? 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
  ctx.restore()
}

function strong(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  opts: { size: number; color: string; align?: CanvasTextAlign; font?: string },
): void {
  ctx.save()
  ctx.font = opts.font ?? `700 ${opts.size}px ${UI}`
  ctx.fillStyle = opts.color
  ctx.textAlign = opts.align ?? 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
  ctx.restore()
}

export function drawShareCard(canvas: HTMLCanvasElement, data: CardData): void {
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const { verdict, lang } = data
  const { totals, counts, tier, score } = verdict
  const fmtPoints = totals.points.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')

  // 1. fundo
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)

  // 2. cabeçalho
  label(ctx, t(lang, 'card.final', { from: data.yearFrom, to: data.yearTo }), PAD, 64, { size: 28, color: DIM })
  label(ctx, t(lang, 'card.mode', { mode: t(lang, 'mode.' + data.mode + '.name') }), W - PAD, 64, { size: 28, color: DIM, align: 'right' })

  // 3. filete de giz
  ctx.fillStyle = TEXT
  ctx.fillRect(PAD, 92, W - PAD * 2, 4)

  // 4. bloco de identidade
  label(ctx, t(lang, 'card.verdictLabel'), PAD, 150, { size: 28, color: DIM })

  // o emoji do nível fica no texto compartilhado; aqui o spray não tem esse desenho
  const tierLabel = t(lang, 'tier.' + tier).replace(/\p{Extended_Pictographic}/gu, '').trim().toUpperCase()
  let tierSize = 168
  ctx.font = `${tierSize}px ${SPRAY}`
  const maxTierWidth = W - 300
  while (ctx.measureText(tierLabel).width > maxTierWidth && tierSize > 40) {
    tierSize -= 4
    ctx.font = `${tierSize}px ${SPRAY}`
  }
  strong(ctx, tierLabel, PAD, 320, { size: tierSize, color: ACCENT, font: `${tierSize}px ${SPRAY}` })

  ctx.save()
  ctx.font = `700 46px ${UI}`
  ctx.fillStyle = TEXT
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(data.name, PAD, 370)
  ctx.restore()

  label(ctx, t(lang, 'card.teamSeasons', { team: data.teamLabel, n: data.seasons }), PAD, 410, { size: 30, color: DIM })

  const boxSize = 192
  const boxX = W - PAD - boxSize
  const boxY = 150
  ctx.save()
  ctx.strokeStyle = TEXT
  ctx.lineWidth = 4
  ctx.strokeRect(boxX + 2, boxY + 2, boxSize - 4, boxSize - 4)
  ctx.restore()
  strong(ctx, String(data.number), boxX + boxSize / 2, boxY + boxSize / 2 + 36, { size: 104, color: TEXT, align: 'center' })

  // 5. grade de 4 números
  const gridY = 470
  const gridH = 150
  const gridW = W - PAD * 2
  const gap = 2
  const colW = (gridW - gap * 3) / 4
  ctx.fillStyle = LINE
  ctx.fillRect(PAD, gridY, gridW, gridH)
  const stats: { label: string; value: string; color: string }[] = [
    { label: t(lang, 'card.points'), value: fmtPoints, color: TEXT },
    { label: t(lang, 'card.rings'), value: String(counts.ring), color: TEXT },
    { label: t(lang, 'card.mvps'), value: String(counts.mvp), color: TEXT },
    { label: t(lang, 'card.legacy'), value: String(score), color: ACCENT },
  ]
  stats.forEach((s, i) => {
    const cellX = PAD + i * (colW + gap)
    ctx.fillStyle = BG
    ctx.fillRect(cellX, gridY, colW, gridH)
    const padding = 24
    label(ctx, s.label, cellX + padding, gridY + padding + 18, { size: 24, color: DIM })
    strong(ctx, s.value, cellX + padding, gridY + gridH - padding, { size: 48, color: s.color })
  })

  // 6. memórias
  const memY = 680
  label(ctx, t(lang, 'card.memory'), PAD, memY, { size: 28, color: DIM })
  const rowH = 56
  data.memories.slice(0, 2).forEach((m, i) => {
    const rowY = memY + 40 + i * rowH
    if (i > 0) {
      ctx.fillStyle = LINE
      ctx.fillRect(PAD, rowY - rowH + 20, W - PAD * 2, 1)
    }
    ctx.save()
    ctx.font = `700 30px ${UI}`
    ctx.fillStyle = ACCENT
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(String(m.year), PAD, rowY)
    ctx.restore()

    ctx.save()
    ctx.font = `600 34px ${UI}`
    ctx.fillStyle = TEXT
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(m.text, PAD + 76, rowY)
    ctx.restore()
  })

  // 7. faixa de percentil (flush contra o rodapé — sem fundo entre as duas faixas)
  const pctH = 170
  const pctY = H - 90 - pctH
  ctx.fillStyle = SURFACE
  ctx.fillRect(0, pctY, W, pctH)
  const p = percentileOf(score)
  label(ctx, t(lang, 'card.pct', { p }), PAD, pctY + 46, { size: 28, color: DIM })
  label(ctx, t(lang, 'card.tierSub.' + tier), W - PAD, pctY + 46, { size: 28, color: ACCENT, align: 'right' })

  const barY = pctY + 74
  const barH = 14
  const barW = W - PAD * 2
  ctx.fillStyle = LINE
  ctx.fillRect(PAD, barY, barW, barH)
  ctx.fillStyle = ACCENT
  ctx.fillRect(PAD, barY, barW * (p / 100), barH)

  const scaleKeys = ['reserva', 'titular', 'estrela', 'lenda', 'goat']
  const scaleY = barY + barH + 34
  scaleKeys.forEach((key, i) => {
    const align: CanvasTextAlign = i === 0 ? 'left' : i === scaleKeys.length - 1 ? 'right' : 'center'
    const x = PAD + (barW * i) / (scaleKeys.length - 1)
    label(ctx, t(lang, 'card.scale.' + key), x, scaleY, { size: 24, color: DIM, align })
  })

  // 8. rodapé laranja
  const footH = 90
  const footY = H - footH
  ctx.fillStyle = ACCENT
  ctx.fillRect(0, footY, W, footH)
  strong(ctx, 'THE GOAT', PAD, footY + footH / 2 + 12, { size: 30, color: ON_ACCENT })
  label(ctx, t(lang, 'share.card.hook'), W - PAD, footY + footH / 2 + 8, { size: 28, color: ON_ACCENT, align: 'right' })
}

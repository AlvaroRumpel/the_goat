import { t, type Lang } from '../i18n'
import type { GameMode, Tier, Verdict } from '../engine/types'
import grainUrl from '../styles/grain.png'
import { FIGURE_VIEWBOX, figureSvg, type FigureSpec } from './figure/rig'
import { nameSize } from './draftView'

/** Nome do nível para pichar: o emoji fica só no texto compartilhado, o spray não tem esse desenho. */
export const tierName = (lang: Lang, tier: Tier): string =>
  t(lang, 'tier.' + tier).replace(/\p{Extended_Pictographic}/gu, '').trim()

/** Nível comprido vira duas linhas, cortado no espaço mais perto do meio. */
export function tierLines(name: string): string[] {
  if (name.length <= 12) return [name]
  const mid = name.length / 2
  const cut = [...name.matchAll(/ /g)].map(m => m.index).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0]
  return cut === undefined ? [name] : [name.slice(0, cut), name.slice(cut + 1)]
}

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
  look: FigureSpec | null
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
const UI = '"Barlow Condensed", "Arial Narrow", sans-serif'
const SPRAY = `"Rubik Spray Paint", ${UI}`

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const img = new Image()
  img.onload = () => ok(img)
  img.onerror = fail
  img.src = src
})

// O boneco em pedaços: SVG dentro de imagem não enxerga a fonte da página, então o número
// da camisa é escrito pelo canvas entre o que fica atrás e o que fica na frente dele.
async function drawFigure(ctx: CanvasRenderingContext2D, spec: FigureSpec, cx: number, feet: number, k: number) {
  const [vx, vy, vw, vh] = FIGURE_VIEWBOX.split(' ').map(Number)
  const box = [vx - 60, vy - 60, vw + 120, vh + 80] as const      // braço erguido passa da moldura
  const parts = figureSvg(spec).replace(/var\((--[\w-]+)\)/g, (_, n) => token(n)).split(/(<text.*?<\/text>)/)
  const images = await Promise.all(parts.map(p => p.startsWith('<text') ? null : loadImage('data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2] * k}" height="${box[3] * k}" viewBox="${box.join(' ')}">${p}</svg>`))))
  ctx.save()
  ctx.translate(cx - (vx + vw / 2) * k, feet - 470 * k)           // 470 = chão do boneco
  ctx.scale(k, k)
  parts.forEach((p, i) => {
    const img = images[i]
    if (img) { ctx.drawImage(img, ...box); return }
    const [x, y, deg, mx, my] = p.match(/-?[\d.]+/g)!.map(Number)
    ctx.save()
    ctx.translate(mx, my); ctx.rotate(deg * Math.PI / 180); ctx.translate(-mx, -my)
    ctx.font = `700 46px ${UI}`
    ctx.fillStyle = token('--on-accent')
    ctx.textAlign = 'center'
    ctx.fillText(String(spec.num), x, y)
    ctx.restore()
  })
  ctx.restore()
}

export async function drawShareCard(canvas: HTMLCanvasElement, data: CardData): Promise<void> {
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const { verdict, lang } = data
  const { totals, counts, tier, score } = verdict
  const [BG, SURFACE, TEXT, LINE, ACCENT, ON_ACCENT, LAMP] =
    ['--bg', '--surface', '--text', '--line-soft', '--accent', '--on-accent', '--lamp'].map(token)
  const goat = tier === 'goat'
  const DIM = goat ? TEXT : token('--text-dim')      // cinza não se lê sob a luz inteira
  const lines = tierLines(tierName(lang, tier)).map(l => l.toUpperCase())
  const [grain] = await Promise.all([
    loadImage(grainUrl).catch(() => null),
    // a tela pode ainda não ter pedido estas letras
    // rede ruim: em 3 s o cartão sai com a letra reserva em vez de travar o Compartilhar
    Promise.race([
      Promise.all([document.fonts.load(`100px ${SPRAY}`, lines.join('')), ...[600, 700].map(w => document.fonts.load(`${w} 30px ${UI}`))]).catch(() => null),
      new Promise(ok => setTimeout(ok, 3000)),
    ]),
  ])

  const text = (s: string, x: number, y: number, size: number, color: string, o: { align?: CanvasTextAlign; weight?: number; font?: string; max?: number } = {}) => {
    const font = (px: number) => o.font ? `${px}px ${o.font}` : `${o.weight ?? 700} ${px}px ${UI}`
    ctx.font = font(size)
    if (o.max && ctx.measureText(s).width > o.max) ctx.font = font(Math.floor(size * o.max / ctx.measureText(s).width))
    ctx.fillStyle = color
    ctx.textAlign = o.align ?? 'left'
    ctx.fillText(s, x, y)
  }

  // asfalto, grão e a luz do poste no alto à direita; só o GOAT acende ela inteira
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)
  const lamp = ctx.createRadialGradient(W, 0, 0, W, 0, goat ? 1300 : 900)
  lamp.addColorStop(0, LAMP)
  lamp.addColorStop(1, 'transparent')
  ctx.globalAlpha = goat ? 0.44 : 0.17
  ctx.fillStyle = lamp
  ctx.fillRect(0, 0, W, H)
  ctx.globalAlpha = 1
  if (grain) { ctx.fillStyle = ctx.createPattern(grain, 'repeat')!; ctx.fillRect(0, 0, W, H) }

  const small = { weight: 600 }
  text(t(lang, 'card.final', { from: data.yearFrom, to: data.yearTo }), PAD, 66, 30, DIM, small)
  text(t(lang, 'card.mode', { mode: t(lang, 'mode.' + data.mode + '.name') }), W - PAD, 66, 30, DIM, { ...small, align: 'right' })

  // boneco no círculo central, os quatro números na parede ao lado dele
  ctx.strokeStyle = TEXT
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(W / 2, 372, 262, 0, Math.PI * 2)
  ctx.stroke()
  if (data.look) await drawFigure(ctx, data.look, W / 2, 634, 1.06).catch(() => {})

  const stat = (key: string, value: string, x: number, y: number, align: CanvasTextAlign, color = TEXT) => {
    text(value, x, y, 92, color, { align, max: 215 })
    text(t(lang, key), x, y + 38, 32, DIM, { ...small, align })
  }
  stat('card.points', totals.points.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US'), PAD, 230, 'left')
  stat('card.rings', String(counts.ring), PAD, 560, 'left')
  stat('card.mvps', String(counts.mvp), W - PAD, 230, 'right')
  stat('card.legacy', String(score), W - PAD, 560, 'right', ACCENT)

  // sem momentos marcantes sobra espaço: o nome desce um pouco
  const dy = data.memories.length > 0 ? 0 : 44

  // o nível pichado, em uma ou duas linhas no mesmo espaço
  const size = lines.length > 1 ? 118 : 196
  lines.forEach((l, i) => text(l, W / 2, dy + (lines.length > 1 ? 775 + i * 100 : 850), size, ACCENT, { font: SPRAY, align: 'center', max: W - PAD * 2 }))
  text(data.name, W / 2, 945 + dy, 58, TEXT, { align: 'center', max: W - PAD * 2 })
  text(t(lang, 'card.teamSeasons', { team: data.teamLabel, n: data.seasons }), W / 2, 988 + dy, 32, DIM, { ...small, align: 'center' })

  if (data.memories.length > 0) {
    ctx.fillStyle = TEXT
    ctx.fillRect(PAD, 1014, W - PAD * 2, 4)
    data.memories.slice(0, 2).forEach((m, i) => {
      text(String(m.year), PAD, 1062 + i * 46, 34, ACCENT)
      text(m.text, PAD + 90, 1062 + i * 46, 34, TEXT, { weight: 600, max: W - PAD * 2 - 90 })
    })
  }

  // onde esta carreira fica entre todas
  const p = percentileOf(score), barW = W - PAD * 2
  ctx.fillStyle = SURFACE
  ctx.fillRect(0, 1130, W, 140)
  text(t(lang, 'card.pct', { p }), PAD, 1168, 30, TEXT, small)
  text(t(lang, 'card.tierSub.' + tier), W - PAD, 1168, 30, ACCENT, { ...small, align: 'right' })
  ctx.fillStyle = LINE
  ctx.fillRect(PAD, 1186, barW, 16)
  ctx.fillStyle = ACCENT
  ctx.fillRect(PAD, 1186, barW * (p / 100), 16)
  const scale = ['reserva', 'titular', 'estrela', 'lenda', 'goat']
  scale.forEach((key, i) => text(t(lang, 'card.scale.' + key), PAD + (barW * i) / (scale.length - 1), 1240, 28, DIM,
    { ...small, align: i === 0 ? 'left' : i === scale.length - 1 ? 'right' : 'center' }))

  ctx.fillStyle = ACCENT
  ctx.fillRect(0, 1270, W, 80)
  text('thegoatgame.app', PAD, 1323, 40, ON_ACCENT)
  text(t(lang, 'share.card.hook'), W - PAD, 1323, 36, ON_ACCENT, { align: 'right' })
}

/** Corpo do título na tela: a linha mais comprida manda. */
export const tierSize = (lines: string[]): number =>
  nameSize(lines.reduce((a, b) => (b.length > a.length ? b : a)), 330, lines.length > 1 ? 46 : 76)

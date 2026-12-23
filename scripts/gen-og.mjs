// node scripts/gen-og.mjs — imagem de prévia do link, com o boneco e as cores do jogo (Node 23.6+ lê o .ts direto)
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { FIGURE_VIEWBOX, figureSvg } from '../src/ui/figure/rig.ts'

// sem o grão: ele leva o PNG para mais de 300 KB, e o WhatsApp deixa de mostrar a prévia
const tokens = readFileSync('src/styles/tokens.css', 'utf8').replace(/url\([^)]*grain\.png[^)]*\)/g, 'none')
const me = figureSvg({ pose: 'finishing', era: '2020s', side: 'you', num: 8, sleeve: true, wrist: true, ball: true })

const LANGS = [
  { out: 'public/og-image.png', line: 'Roube atributos das lendas e viva uma carreira inteira na NBA.', free: 'grátis' },
  { out: 'public/og-image-en.png', line: 'Steal attributes from the legends and live a full NBA career.', free: 'free' },
]

const html = ({ line, free }) => `<!doctype html>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Rubik+Spray+Paint&display=block">
<style>${tokens}
  * { margin: 0; box-sizing: border-box; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; color: var(--text); font: 600 40px/1.15 var(--ui); background: var(--asphalt) var(--bg); }
  .court { position: absolute; inset: 0; fill: none; stroke: var(--line-soft); stroke-width: 5; }
  .me { position: absolute; right: 20px; top: 8px; height: 612px; overflow: visible; }
  .fig-num { font: 700 46px var(--ui); }
  h1 { position: absolute; left: 60px; top: 40px; font: 400 150px/0.94 var(--title); }
  h1 span { display: block; font-size: 214px; color: var(--accent); }
  p { position: absolute; left: 64px; top: 408px; width: 640px; font-size: 42px; }
  b { position: absolute; left: 64px; bottom: 36px; padding: 8px 22px 10px; font-size: 38px; color: var(--on-accent); background: var(--accent); border-radius: var(--radius); }
</style>
<svg class="court" viewBox="0 0 1200 630"><circle cx="932" cy="330" r="270"/><path d="M0 596H1200"/></svg>
<svg class="me" viewBox="${FIGURE_VIEWBOX}">${me}</svg>
<h1>THE<span>GOAT</span></h1>
<p>${line}</p>
<b>thegoatgame.app · ${free}</b>`

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
for (const lang of LANGS) {
  await page.setContent(html(lang), { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: lang.out })
  console.log(lang.out)
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
process.exit()

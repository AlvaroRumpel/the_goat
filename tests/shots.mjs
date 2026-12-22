// Capturas das telas até a pré-temporada, nos tamanhos do design (§8). Não entra no vitest.
// Falha se algo passar da largura, ou se o botão principal do draft/arquétipo sair da tela.
//
//   npm run dev -- --port 5190        (em outro terminal)
//   node tests/shots.mjs              todos os tamanhos, pt
//   node tests/shots.mjs 390x664 en   filtra por tamanho e língua; "off" desliga as animações
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const URL_BASE = process.env.SHOTS_URL ?? 'http://localhost:5190'
const OUT = '.superpowers/shots'
const args = process.argv.slice(2)
const lang = args.includes('en') ? 'en' : 'pt'
const motion = args.includes('off') ? '0' : '1'
const SIZES = [
  { id: '390x664', w: 390, h: 664 },
  { id: '390x664-ad', w: 390, h: 664, ad: 60 },
  { id: '390x844', w: 390, h: 844 },
  { id: '360x640', w: 360, h: 640 },
  { id: '1440x900', w: 1440, h: 900 },
]
const wanted = args.filter(a => /^\d+x\d+/.test(a))
const sizes = wanted.length ? SIZES.filter(s => wanted.includes(s.id)) : SIZES

mkdirSync(OUT, { recursive: true })
const problems = []
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })

for (const { id, w, h, ad } of sizes) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.on('pageerror', e => problems.push(`${id}: ${e.message}`))
  await page.route(/googlesyndication|posthog/, r => r.abort()) // sem anúncio nem analytics nas capturas
  await page.addInitScript(m => localStorage.setItem('thegoat:motion', m), motion)
  await page.goto(`${URL_BASE}/?lang=${lang}`)
  if (ad) await page.addStyleTag({ content: `:root { --ad-h: ${ad}px !important; }` })
  await page.evaluate(() => document.fonts.ready)

  const shot = async (name, { button } = {}) => {
    await page.waitForTimeout(motion === '1' ? 1800 : 300)
    await page.screenshot({ path: `${OUT}/${lang}-${id}-${name}${motion === '1' ? '' : '-off'}.png` })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) problems.push(`${id} ${name}: passa ${wide}px da largura`)
    if (button) {
      const bottom = await page.locator('.btn--primary').first().evaluate(b => b.getBoundingClientRect().bottom)
      if (bottom > h - (ad ?? 0)) problems.push(`${id} ${name}: botão principal sai ${Math.round(bottom - h + (ad ?? 0))}px da tela`)
    }
  }
  const tap = selector => page.locator(selector).first().click()

  await shot('1-inicio')
  await tap('.btn--ink')
  await shot('2-modo')
  await tap('.btn--ink')
  await page.fill('#setup-name', 'Ana Clara Souza')
  await tap('button.card')
  await shot('3-camisa')
  await tap('.btn--primary')
  await page.waitForTimeout(900)
  await tap('button[data-testid="attr-row"]:not([disabled])')
  await shot('4-draft', { button: true })
  for (let i = 0; i < 8; i++) {
    if (i) await tap('button[data-testid="attr-row"]:not([disabled])')
    if (i === 5) await shot('5-draft-meio', { button: true })
    await tap('.btn--primary')
    await page.waitForTimeout(900)
  }
  await shot('6-arquetipo', { button: true })
  await tap('.btn--primary')
  await shot('7-draft-nba')
  await tap('.btn--ink')
  await shot('8-pre-temporada')
  console.log('ok', id)
}

// o Edge às vezes não responde ao fechar
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
if (problems.length) console.error(problems.join('\n'))
process.exit(problems.length ? 1 : 0)

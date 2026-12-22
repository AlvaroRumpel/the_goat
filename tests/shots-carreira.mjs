// Capturas das telas da carreira, a partir de um save montado aqui mesmo. Não entra no vitest.
// Falha se algo passar da largura ou se a última opção do momento nascer fora da tela.
//
//   npm run dev -- --port 5190            (em outro terminal)
//   node tests/shots-carreira.mjs         todos os tamanhos, pt
//   node tests/shots-carreira.mjs 390x664 en off final   filtra; "final" = final da NBA com cinco momentos
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const URL_BASE = process.env.SHOTS_URL ?? 'http://localhost:5190'
const OUT = '.superpowers/shots', SAVE = `${OUT}/save-jogo.json`   // apague para montar outra carreira
const args = process.argv.slice(2)
const lang = args.includes('en') ? 'en' : 'pt', off = args.includes('off'), final = args.includes('final')
const SIZES = ['390x664', '390x664-ad', '390x844', '360x640', '844x390', '1440x900']
const wanted = args.filter(a => /^\d+x\d+/.test(a))
mkdirSync(OUT, { recursive: true })
const problems = []
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })

const open = async (width, height) => {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage()
  page.on('pageerror', e => problems.push(`${width}x${height}: ${e.message}`))
  await page.route(/googlesyndication|posthog/, r => r.abort())
  await page.addInitScript(m => localStorage.setItem('thegoat:motion', m), off ? '0' : '1')
  await page.goto(`${URL_BASE}/?lang=${lang}`)
  return page
}

// Joga do início até o primeiro jogo-chave.
if (!existsSync(SAVE)) {
  const page = await open(390, 844)
  const tap = s => page.locator(s).first().click()
  await tap('.btn--ink'); await tap('.btn--ink')
  await page.fill('#setup-name', 'Ana Clara Souza'); await tap('button.card'); await tap('.btn--primary')
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(900); await tap('button[data-testid="attr-row"]:not([disabled])'); await tap('.btn--primary') }
  await page.waitForTimeout(900)
  await tap('.btn--primary'); await tap('.screen button:not(.btn):not(.topbar__link)'); await tap('.btn--ink'); await tap('.btn--primary')
  for (let i = 0; i < 25 && !await page.locator('.game-score').count(); i++) {
    const modal = page.locator('.modal-veil button.btn--outline')
    if (await modal.count()) await modal.first().click()
    else await page.locator('.screen .btn').first().click({ timeout: 500 }).catch(() => {})
    await page.waitForTimeout(600)
  }
  writeFileSync(SAVE, await page.evaluate(() => localStorage.getItem('thegoat:v7')))
}
const save = JSON.parse(readFileSync(SAVE, 'utf8'))
if (final) {
  // só para medir a tela: cinco momentos e o cabeçalho mais comprido que existe
  const [first] = save.pendingGame.moments
  const at = [2, 14, 26, 38.2, 47.65], ids = ['openTone', 'q2tactic', 'q3swing', 'q4pressure', 'clutch']
  save.pendingGame.moments = ids.map((id, i) => ({ ...first, id, at: at[i], situationKey: `moment.${id}.s2` }))
  save.pendingGame.context = { ...save.pendingGame.context, kind: 'finals', gameNumber: 7 }
  save.pendingPlayoffs = { bracket: { round: 3 }, seriesUs: 3, seriesThem: 3, opponentTeamId: save.pendingGame.context.opponentTeamId, lastSeriesOpponentId: 'den', finalOffer: save.currentOffer }
  save.phase = 'playoffGame'
}

const run = async id => {
  const [w, h] = id.split('-')[0].split('x').map(Number), ad = id.endsWith('-ad') ? 60 : 0
  const page = await open(w, h)
  await page.evaluate(s => localStorage.setItem('thegoat:v7', s), JSON.stringify(save))
  await page.reload()
  if (ad) await page.addStyleTag({ content: `:root { --ad-h: ${ad}px !important; }` })
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.btn--primary').first().click()
  const shot = async name => {
    await page.screenshot({ path: `${OUT}/jogo-${lang}${final ? '-final' : ''}-${id}-${name}${off ? '-off' : ''}.png` })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) problems.push(`${id} ${name}: passa ${wide}px da largura`)
  }
  await page.waitForTimeout(3500)
  await shot('1-correndo')
  const moments = await page.locator('.moment-card').count()
  for (let i = 0; i < moments; i++) {
    for (let k = 0; k < 8 && !await page.locator('.game-option').count(); k++) { await page.locator('.game-plays').click({ position: { x: 30, y: 30 } }); await page.waitForTimeout(250) }
    await page.waitForTimeout(300)
    if (i === 0 || i === moments - 1) await shot(i ? '3-ultimo' : '2-escolha')
    const over = await page.locator('.game-option').last().evaluate(o => o.getBoundingClientRect().bottom + scrollY) - (h - ad)
    if (over > 0) problems.push(`${id} momento ${i + 1}: última opção ${Math.round(over)}px abaixo da tela`)
    await page.locator('.game-option').nth(i % 2).click()
    await page.waitForTimeout(400)
    if (i === 0) await shot('2b-desfecho')
  }
  console.log('ok', id)
}
const ids = wanted.length ? wanted : SIZES
for (let i = 0; i < ids.length; i += 3) await Promise.all(ids.slice(i, i + 3).map(run))   // três por vez: com a máquina cheia o relógio de 8 s vence antes da foto
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
if (problems.length) console.error(problems.join('\n'))
process.exit(problems.length ? 1 : 0)

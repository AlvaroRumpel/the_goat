// PROTÓTIPO do embate: joga do começo ao fim em cada tamanho e fotografa. Não entra no vitest.
//   npm run dev -- --port 5196   (em outro terminal) ; node tests/shots-duelo.mjs [390x664 …]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const URL_BASE = process.env.SHOTS_URL ?? 'http://localhost:5196', OUT = '.superpowers/shots'
const wanted = process.argv.slice(2), SIZES = ['390x664', '360x640', '1440x900', '844x390'].filter(s => !wanted.length || wanted.includes(s))
mkdirSync(OUT, { recursive: true })
const problems = [], browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })
const PLANS = [['Cruza ▶', 'Entre as pernas', 'De três'], ['Giro', 'Infiltra ▶'], ['◀ Cruza', 'Hesitação', 'Finta'], ['Giro', 'Hesitação', '◀ Cruza', '◀ Infiltra'], ['Hesitação', 'De três']]

async function run(size) {
  const [w, h] = size.split('x').map(Number)
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900 })).newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', e => problems.push(`${size}: ${e.message}`))
  page.on('console', m => m.type() === 'error' && problems.push(`${size}: ${m.text().slice(0, 160)}`))
  await page.goto(`${URL_BASE}/lab.html?duelo`, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => document.fonts.ready)
  const shot = async name => {
    await page.screenshot({ path: `${OUT}/duelo-${size}-${name}.png` })
    problems.push(...(await page.evaluate(() => {
      const out = []
      if (document.documentElement.scrollWidth > innerWidth) out.push('passa da largura')
      const frame = document.querySelector('.mg-frame')
      if (document.querySelector('.pd-stage') && frame.scrollHeight > frame.clientHeight + 1) out.push(`rola ${frame.scrollHeight - frame.clientHeight}px durante o lance`)
      for (const b of document.querySelectorAll('.mg-frame button')) if (b.scrollWidth > b.clientWidth + 1) out.push('texto cortado: ' + b.textContent)
      if (document.querySelectorAll('.mg-frame .mg-btn--red').length > 1) out.push('mais de um botão laranja')
      return out
    })).map(p => `${size} ${name}: ${p}`))
  }
  const tap = name => page.getByRole('button', { name }).first().click()
  await page.waitForTimeout(900); await shot('1-inicio')
  await tap('Montar meus ataques')
  for (const [i, plan] of PLANS.entries()) {
    if (i === 0) await shot('2-montar')
    for (const [j, b] of plan.entries()) { await tap(new RegExp('^' + b)); if (i === 0 && j === 1) { await page.waitForTimeout(750); await shot('3-montando') } }
    await page.waitForTimeout(900)
    if (i === 0) await shot('4-pronto')
    await tap(i === 4 ? 'Revisar os cinco' : 'Próximo ataque')
  }
  await shot('5-revisar'); await tap('Travar os ataques')
  await page.waitForTimeout(1500); await shot('6-rafa-defende')
  await page.waitForSelector('.pd-rim', { timeout: 8000 }).then(async () => { await page.waitForTimeout(650); await shot('7-aro') }, () => {})
  for (let i = 0; i < 5; i++) { await page.locator('.pd-next').waitFor(); if (i === 0) await shot('8-desfecho'); await page.locator('.pd-next').click() }
  await page.waitForTimeout(200); await shot('9-virada'); await tap('Defender')
  for (let i = 0; i < 5; i++) {
    // acompanha o atacante e tenta o roubo com a bola acesa, uma vez por posse
    await page.evaluate(() => {
      clearInterval(window.bot)
      const x = g => Number(/translate\(([-\d.]+)px/.exec(g.getAttribute('style'))[1])
      let held = null, stole = false
      const key = (type, k) => k && window.dispatchEvent(new KeyboardEvent(type, { key: k }))
      window.bot = setInterval(() => {
        const men = [...document.querySelectorAll('g.mg-df__pos')].filter(g => g.querySelector('.ink'))
        const you = men.find(g => g.querySelector('text')?.textContent === '23'), him = men.find(g => g !== you)
        const d = you && him ? x(him) - x(you) : 0, want = d > 10 ? 'ArrowRight' : d < -10 ? 'ArrowLeft' : null
        if (want !== held) { key('keyup', held); key('keydown', want); held = want }
        if (!stole && document.querySelector('.mg-df__halo')) { stole = true; key('keydown', 'ArrowDown') }
        if (/subir/.test(document.querySelector('.mg-df__move')?.textContent ?? '')) key('keydown', 'ArrowUp')
      }, 60)
    })
    if (i === 0) { await page.waitForTimeout(1300); await shot('10-defender') }
    await page.locator('.pd-next').waitFor(); if (i === 0) await shot('11-desfecho')
    await page.locator('.pd-next').click()
  }
  await page.evaluate(() => clearInterval(window.bot))
  await page.waitForTimeout(900); await shot('12-final')
  const board = await page.locator('.mg-board').innerText(), face = await page.locator('.pd-face b').innerText()
  console.log(size, '|', board.replace(/\s+/g, ' '), '|', face)
}
await Promise.all(SIZES.map(s => run(s).catch(e => problems.push(`${s}: ${e.message.split('\n').slice(0, 3).join(' ')}`))))
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
if (problems.length) console.error([...new Set(problems)].join('\n'))
process.exit(problems.length ? 1 : 0)

// Capturas dos três minigames em cada fase, pelo laboratório. Não entra no vitest.
// Falha com erro na página, algo passando da largura ou botão de ação fora da tela.
//
//   npm run dev -- --port 5190        (em outro terminal)
//   node tests/shots-minigames.mjs [390x664 …] [en] [off]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const URL_BASE = process.env.SHOTS_URL ?? 'http://localhost:5190'
const OUT = '.superpowers/shots'
const args = process.argv.slice(2)
const lang = args.includes('en') ? 'en' : 'pt', motion = args.includes('off') ? '0' : '1'
const wanted = args.filter(a => /^\d+x\d+/.test(a))
const SIZES = ['390x664', '390x664-ad', '390x844', '360x640', '1440x900', '844x390'].filter(s => !wanted.length || wanted.includes(s))
mkdirSync(OUT, { recursive: true })
const problems = []
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })

const PLAY = {
  async playbook(page, shot) {
    await shot('1-ler')
    await page.waitForTimeout(1500)
    await page.locator('.mg-pb__chips .mg-btn').first().click()
    await shot('2-desenhar')
    await page.locator('.mg-frame .mg-btn--red').click()
    await page.waitForTimeout(700)
    await shot('3-rodar')
    await page.locator('.mg-frame .mg-btn--red').click({ timeout: 8000 })
    await page.waitForTimeout(250)
    await shot('4-arremesso')
    // rebote de ataque devolve a posse: arremessa de novo até acabar
    for (let i = 0; i < 6 && !await page.locator('.mg-result').count(); i++) {
      await page.locator('.mg-frame .mg-btn--red:enabled').click({ timeout: 3000 }).catch(() => {})
      await page.waitForTimeout(700)
    }
  },
  async shot(page, shot) {
    await shot('1-mira')
    const b = await page.locator('.mg-sh-svg').boundingBox()
    const x = b.x + b.width * 0.4, y = b.y + b.height * 0.5
    await page.mouse.move(x, y); await page.mouse.down()
    await page.mouse.move(x - Math.min(48, b.width * 0.12), y + Math.min(80, b.width * 0.2), { steps: 5 })
    await shot('2-puxada')
    await page.mouse.up()
    await page.waitForTimeout(450)
    await shot('3-voo')
  },
  async defense(page, shot) {
    await shot('1-cartao')
    await page.waitForTimeout(1300)
    await shot('2-duelo')
    // acompanha o atacante com as setas, para o duelo durar até a bola acender
    await page.evaluate(() => {
      const x = g => Number(/translate\(([-\d.]+)px/.exec(g.getAttribute('style'))[1])
      let held = null
      const key = (type, k) => k && window.dispatchEvent(new KeyboardEvent(type, { key: k }))
      window.bot = setInterval(() => {
        const men = [...document.querySelectorAll('g.mg-df__pos')].filter(g => g.querySelector('.ink'))
        const you = men.find(g => g.querySelector('text')), him = men.find(g => g !== you)
        const d = you && him ? x(him) - x(you) : 0, want = d > 8 ? 'ArrowRight' : d < -8 ? 'ArrowLeft' : null
        if (want !== held) { key('keyup', held); key('keydown', want); held = want }
      }, 40)
    })
    await page.waitForSelector('.mg-df__halo', { timeout: 9000 }).then(() => shot('3-bola-acesa'), () => problems.push('defense: a bola não acendeu com esta seed'))
    await page.keyboard.press('ArrowDown')
  },
}

async function run(size, kind) {
  const [w, h] = size.split('-')[0].split('x').map(Number), ad = size.endsWith('-ad') ? 60 : 0
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => problems.push(`${size} ${kind}: ${e.message}`))
  await page.addInitScript(m => localStorage.setItem('thegoat:motion', m), motion)
  await page.goto(`${URL_BASE}/lab.html`, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => document.fonts.ready)
  const side = page.locator('.lab__side select')
  await side.nth(4).selectOption(lang)
  if (ad) await page.addStyleTag({ content: `:root { --ad-h: ${ad}px !important; }` })
  await page.addStyleTag({ content: `.lab { display: block } .lab__stage { padding: 0 }
    .lab .game-decision.mg-frame.lab__frame { --side: max(12px, calc((100vw - 920px) / 2)); max-width: none; height: 100dvh; padding: 10px var(--side) calc(36px + var(--ad-h)); }` })
  await page.locator('.lab__side input[type=number]').first().fill(process.env.SEED ?? '4')
  await side.nth(0).selectOption('shot')            // troca duas vezes: remonta com os estilos já aplicados
  await side.nth(0).selectOption(kind === 'shot' ? 'playbook' : kind)
  if (kind === 'shot') await side.nth(0).selectOption(kind)
  await page.addStyleTag({ content: '.lab__side { display: none !important }' })
  if (motion === '0') await page.evaluate(() => { document.documentElement.dataset.motion = 'off' })   // o laboratório não lê a opção
  const shot = async name => {
    await page.screenshot({ path: `${OUT}/mg-${lang}-${size}-${kind}-${name}${motion === '1' ? '' : '-off'}.png` })
    const bad = await page.evaluate(limit => {
      const out = []
      const st = document.querySelector('.mg-sh-stage')
      if (st && getComputedStyle(st).overflowY !== 'visible') out.push('arco alto cortado')
      if (document.documentElement.scrollWidth > innerWidth) out.push(`passa ${document.documentElement.scrollWidth - innerWidth}px da largura`)
      for (const b of document.querySelectorAll('.mg-frame button, .mg-card')) {
        const r = b.getBoundingClientRect()
        if (r.bottom > limit + 1 || r.right > innerWidth + 1 || r.left < -1) out.push(`fora da tela: ${b.textContent.slice(0, 24)} (${Math.round(r.bottom)})`)
        if (b.matches('.mg-btn--red') && document.querySelectorAll('.mg-frame .mg-btn--red').length > 1) out.push('mais de um botão laranja')
        if (b.scrollWidth > b.clientWidth + 1) out.push(`texto cortado: ${b.textContent.slice(0, 24)}`)
      }
      return out
    }, h - ad)
    problems.push(...bad.map(b => `${size} ${kind} ${name}: ${b}`))
  }
  await PLAY[kind](page, shot)
  await page.waitForSelector('.mg-result', { timeout: 15000 })
  await shot('9-desfecho')
  await context.close()
}

for (const size of SIZES) {
  await Promise.all(Object.keys(PLAY).map(k => run(size, k).catch(e => problems.push(`${size} ${k}: ${e.message.split('\n')[0]}`))))
  console.log('ok', size)
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
if (problems.length) console.error([...new Set(problems)].join('\n'))
process.exit(problems.length ? 1 : 0)

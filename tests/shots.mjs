// Capturas das telas até a pré-temporada, nos tamanhos do design (§8). Não entra no vitest.
// Falha se algo passar da largura, ou se o botão principal do draft/arquétipo sair da tela.
//
//   npm run dev -- --port 5190        (em outro terminal)
//   node tests/shots.mjs              todos os tamanhos, pt
//   node tests/shots.mjs 390x664 en   filtra por tamanho e língua; "off" desliga as animações, "goat" joga às cegas, "nofont" bloqueia as fontes do Google
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const URL_BASE = process.env.SHOTS_URL ?? 'http://localhost:5190'
const OUT = '.superpowers/shots'
const args = process.argv.slice(2)
const lang = args.includes('en') ? 'en' : 'pt'
const goat = args.includes('goat')
const motion = args.includes('off') ? '0' : '1'
const SIZES = [
  { id: '390x664', w: 390, h: 664 },
  { id: '390x664-ad', w: 390, h: 664, ad: 60 },
  { id: '390x844', w: 390, h: 844 },
  { id: '360x640', w: 360, h: 640 },
  { id: '1440x900', w: 1440, h: 900 },
  { id: '844x390', w: 844, h: 390, only: 'inicio' },
  { id: '667x375', w: 667, h: 375, only: 'inicio' },
  { id: '568x320', w: 568, h: 320, only: 'inicio' },
]
// Nomes que mais apertam: o draft é salvo e reaberto com cada um (§ Review Focus do plano).
const LONG = ['Giannis Antetokounmpo', 'Kareem Abdul-Jabbar', "Shaquille O'Neal", 'Shai Gilgeous-Alexander']
const wanted = args.filter(a => /^\d+x\d+/.test(a))
const sizes = wanted.length ? SIZES.filter(s => wanted.includes(s.id)) : SIZES

mkdirSync(OUT, { recursive: true })
const problems = []
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })

for (const { id, w, h, ad, only } of sizes) {
  const context = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await context.newPage()
  page.on('pageerror', e => problems.push(`${id}: ${e.message}`))
  if (args.includes('nofont')) await page.route(/fonts\.g/, r => r.abort())
  await page.route(/googlesyndication|posthog/, r => r.abort()) // sem anúncio nem analytics nas capturas
  await page.addInitScript(m => localStorage.setItem('thegoat:motion', m), motion)
  await page.goto(`${URL_BASE}/?lang=${lang}`)
  const anuncio = () => ad && page.addStyleTag({ content: `:root { --ad-h: ${ad}px !important; }` }) // recarregar apaga
  await anuncio()
  await page.evaluate(() => document.fonts.ready)

  const shot = async (name, { button } = {}) => {
    await page.waitForTimeout(motion === '1' ? 1800 : 300)
    await page.screenshot({ path: `${OUT}/${lang}${goat ? '-goat' : ''}${args.includes('nofont') ? '-nofont' : ''}-${id}-${name}${motion === '1' ? '' : '-off'}.png` })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) problems.push(`${id} ${name}: passa ${wide}px da largura`)
    if (button) {
      const bottom = await page.locator(button === true ? '.btn--primary' : button).first().evaluate(b => b.getBoundingClientRect().bottom)
      if (bottom > h - (ad ?? 0)) problems.push(`${id} ${name}: botão principal sai ${Math.round(bottom - h + (ad ?? 0))}px da tela`)
    }
  }
  const tap = selector => page.locator(selector).first().click()

  await shot('1-inicio', { button: '.btn--ink' })
  const largo = await page.locator('.home__title').evaluate(h => Math.max(...[...h.children].map(s => { const r = document.createRange(); r.selectNodeContents(s); const b = r.getBoundingClientRect(); return Math.max(b.right - innerWidth, -b.left) })))
  if (largo > 0) problems.push(`${id}: título passa ${Math.round(largo)}px`)
  await page.screenshot({ path: `${OUT}/${lang}-${id}-1c-inicio-inteiro.png`, fullPage: true })
  await tap('.btn--ink')
  await shot('2-modo')
  if (goat) await page.locator('button', { hasText: 'Modo GOAT' }).or(page.locator('button', { hasText: 'GOAT Mode' })).first().click()
  await tap('.btn--ink')
  await page.fill('#setup-name', 'Ana Clara Souza')
  await tap('button.card')
  await shot('3-camisa')
  await tap('.btn--primary')
  await page.waitForTimeout(900)
  // camisa 0 e nome de 22 letras sem espaço: o pior caso da linha do save
  const original = await page.evaluate(() => {
    const s = localStorage.getItem('thegoat:v7'), v = JSON.parse(s)
    localStorage.setItem('thegoat:v7', JSON.stringify({ ...v, career: { ...v.career, name: 'Wolfeschlegelsteinhaus', lastName: 'Wolfeschlegelsteinhaus', number: 0 } }))
    return s
  })
  await page.reload()
  await anuncio()
  const casa = await page.evaluate(() => {
    const r = q => document.querySelector(q).getBoundingClientRect()
    return { camisa: document.querySelector('.fig-num')?.textContent, invade: Math.round(r('.home__note').bottom - r('.home__more').top), nome: Math.round(r('.home__save b').right - r('.home__act').right) }
  })
  if (casa.camisa !== '0') problems.push(`${id}: camisa 0 aparece como ${casa.camisa}`)
  if (casa.invade > 0) problems.push(`${id}: aviso invade "Em três passos" em ${casa.invade}px`)
  if (casa.nome > 0) problems.push(`${id}: nome passa ${casa.nome}px da coluna`)
  await shot('1b-inicio-salvo', { button: true })
  await page.evaluate(s => localStorage.setItem('thegoat:v7', s), original)
  await page.reload()
  await anuncio()
  if (only) { await context.close(); console.log('ok', id); continue }
  await tap('.btn--primary')
  if (w === 360) {
    const ids = await page.evaluate(async names => {
      const { PLAYERS } = await import('/src/data/players.ts')
      return names.map(n => PLAYERS.find(p => p.name === n)?.id)
    }, LONG)
    const save = await page.evaluate(() => localStorage.getItem('thegoat:v7'))
    for (const playerId of ids) {
      if (!playerId) { problems.push(`lenda não encontrada: ${LONG[ids.indexOf(playerId)]}`); continue }
      await page.evaluate(([s, id]) => localStorage.setItem('thegoat:v7', JSON.stringify({ ...JSON.parse(s), currentPlayerId: id })), [save, playerId])
      await page.reload()
      await tap('.btn--primary')
      await shot('4-nome-' + playerId, { button: true })
      const over = await page.locator('.draft__name').evaluate(el => Math.max(...[...el.children].map(c => c.scrollWidth - el.clientWidth)))
      if (over > 0) problems.push(`${id} ${playerId}: nome passa ${over}px`)
    }
  }
  await tap('button[data-testid="attr-row"]:not([disabled])')
  await shot('4-draft', { button: true })
  // toque duplo em Roubar rouba uma vez só
  const mine = () => page.locator('.tile--mine').count()
  await page.locator('.btn--primary').evaluate(b => { b.click(); b.click() })
  await page.waitForTimeout(100)
  if (await mine() !== 1) problems.push(`${id}: toque duplo roubou ${await mine()}`)
  await page.screenshot({ path: `${OUT}/${lang}-${id}-4b-riscado.png` })
  await page.waitForTimeout(900)
  for (let i = 1; i < 8; i++) {
    await tap('button[data-testid="attr-row"]:not([disabled])')
    if (i === 5) await shot('5-draft-meio', { button: true })
    if (i < 7) await tap('.btn--primary')
    else {
      // segundo toque do 8º roubo cai onde nasce "Ir para o Draft da NBA": não pode pular o arquétipo
      await page.locator('.btn--primary').evaluate(b => { b.click(); return new Promise(r => setTimeout(() => { document.querySelector('.btn--primary').click(); r() }, 120)) })
      await page.waitForTimeout(100)
      if (!await page.locator('.arch').count()) { console.error(`${id}: toque duplo no 8º roubo pulou o arquétipo`); process.exit(1) }
    }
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

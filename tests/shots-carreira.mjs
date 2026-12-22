// Capturas das telas da carreira. Um robô joga carreiras inteiras direto no reducer (segundos) e guarda
// uma amostra de cada tela; as capturas partem delas. Não entra no vitest.
// Falha se algo passar da largura, se a última opção do momento nascer fora da tela, ou se o botão
// principal de qualquer tela não estiver à vista.
//
//   npm run dev -- --port 5190            (em outro terminal)
//   node tests/shots-carreira.mjs         o Jogo, todos os tamanhos, pt
//   node tests/shots-carreira.mjs 390x664 en off final   filtra; "final" = final da NBA com cinco momentos
//   node tests/shots-carreira.mjs telas 390x664          as outras telas; aceita nomes: "telas=pre,serie"
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const URL_BASE = process.env.SHOTS_URL ?? 'http://localhost:5190'
const OUT = '.superpowers/shots', SAVES = `${OUT}/saves-carreira.json`   // apague para montar outras carreiras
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

// Uma amostra de cada tela, da carreira mais cheia que aparecer.
if (!existsSync(SAVES)) {
  const page = await open(390, 844)
  const saves = await page.evaluate(async () => {
    const { gameReducer, initialState } = await import('/src/state.ts')
    const { SLOT_ORDER } = await import('/src/engine/types.ts')
    const out = {}
    const keep = (k, s, score = 0) => { if (!out[k] || score > out[k].score) out[k] = { score, s: structuredClone({ ...s, resumePhase: null }) } }
    for (let seed = 1; seed <= 60; seed++) {
      let s = initialState('pt')
      const go = a => { s = gameReducer(s, a) }
      go({ type: 'START_SETUP' }); keep('modo', s)
      go({ type: 'SET_MODE', mode: 'normal' }); keep('identidade', s)
      go({ type: 'BEGIN_CAREER', seed: seed * 104729, name: 'Giannis Antetokounmpo', number: 34 })
      for (const slot of SLOT_ORDER) go({ type: 'DRAFT_STEAL', slot })
      go({ type: 'CONFIRM_BUILD' }); keep('draftnba', s)
      for (let i = 0; i < 4000 && s.phase !== 'verdict'; i++) {
        const n = s.career.seasons.length
        switch (s.phase) {
          case 'nbaDraft': go({ type: 'CHOOSE_OFFER', offer: s.offers[0] }); break
          case 'preseason': keep(n ? 'pre' : 'pre1', s, n ? s.headlines.length : 0); if (n === 3) keep('pre4', s, s.headlines.filter(h => h.kind === 'mentor').length); go({ type: 'PLAY_SEASON', focus: ['scoring', 'defense', 'leadership', 'health'][i % 4] }); break
          case 'seasonAdvance': keep('temporada', s, s.calendar.played > 30 ? s.calendar.played : 0); go(n > 3 ? { type: 'RUN_TO_PLAYOFFS' } : { type: 'TAKE_NEXT_GAME' }); break
          case 'tradeDecision': keep('troca', s); go({ type: 'TRADE_DECISION', accept: i % 2 === 0 }); break
          case 'eventDecision': keep('evento-' + s.pendingEvents.find(e => ['injury', 'lockerroom'].includes(e)), s); go({ type: 'EVENT_DECISION', choice: 'b' }); break
          case 'keyGame': if (!s.pendingGame.outcomes.length && s.pendingGame.moments.length === 2 && !n) keep('jogo', s, -seed)
          // falls through
          case 'playoffGame':
            if (!s.pendingGame) { keep('serie', s, s.pendingPlayoffs.seriesUs + s.pendingPlayoffs.seriesThem); go({ type: 'ADVANCE_GAME' }) }
            else go({ type: 'DECIDE_MOMENT', optionId: s.pendingGame.moments[s.pendingGame.momentIndex].options[i % 2].id })
            break
          case 'gameResult': {
            const { result: r, context } = s.lastGame, pp = s.pendingPlayoffs
            const champ = pp && pp.bracket.round === 3 && pp.seriesUs === 4
            keep(champ ? 'campeao' : r.won ? 'vitoria' : 'derrota', s, r.iconics.length * 10 + r.outcomes.length + (context.kind === 'playoff' ? 5 : 0)); go({ type: 'CONTINUE' }); break
          }
          case 'seasonResult': { const z = s.career.seasons.at(-1); if (n === 1 || n === 3 || n === 14) keep('balanco' + n, s, z.awards.length); keep(z.wonTitle ? 'balanco-titulo' : 'balanco', s, z.events.length * 3 + z.awards.length + z.iconicMoments.length * 2 + (n > 8 ? 8 : n)); keep('painel', s, n + s.career.seasons.filter(x => x.wonTitle).length * 3 + s.career.seasons.flatMap(x => x.iconicMoments).length); go({ type: 'ADVANCE' }); break }
          case 'freeAgency': keep('propostas', s, s.age); go({ type: 'CHOOSE_OFFER', offer: s.offers[1] }); break
          case 'retireDecision': keep('aposentadoria', s, n); go({ type: 'RETIRE_DECISION', retire: n >= 17 }); break
          default: throw new Error('fase sem ação: ' + s.phase)
        }
      }
      keep('veredito', s, s.career.seasons.length)
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.s]))
  })
  writeFileSync(SAVES, JSON.stringify(saves))
  console.log('amostras:', Object.keys(saves).join(' '))
}
const saves = JSON.parse(readFileSync(SAVES, 'utf8'))
const save = saves.jogo
// o nível mais alto quase nunca sai do robô: força no veredito para ver a luz inteira e números grandes
saves.goat = structuredClone(saves.veredito)
Object.assign(saves.goat.verdict, { tier: 'goat', score: 2140 })
Object.assign(saves.goat.verdict.totals, { points: 34512, seasons: 19 })
saves.goat.career.seasons[3].iconicMoments = ['finalsBuzzer', 'comeback']
Object.assign(saves.goat.verdict.counts, { ring: 7, mvp: 5, allstar: 16, fmvp: 6, scoring: 4, dpoy: 2 })
// primeiro jogo da carreira: a dica de como jogar ocupa a coluna das opções
if (args.includes('primeiro')) { save.career.seasons = []; save.keyGameResults = [] }
if (final) {
  // só para medir a tela: cinco momentos e o cabeçalho mais comprido que existe
  const [first] = save.pendingGame.moments
  const at = [2, 14, 26, 38.2, 47.65], ids = ['openTone', 'q2tactic', 'q3swing', 'q4pressure', 'clutch']
  save.pendingGame.moments = ids.map((id, i) => ({ ...first, id, at: at[i], situationKey: `moment.${id}.s2` }))
  save.pendingGame.context = { ...save.pendingGame.context, kind: 'finals', gameNumber: 7 }
  save.pendingPlayoffs = { bracket: { round: 3 }, seriesUs: 3, seriesThem: 3, opponentTeamId: save.pendingGame.context.opponentTeamId, lastSeriesOpponentId: 'den', iconics: [], finalOffer: save.currentOffer }
  save.phase = 'playoffGame'
}

const run = async id => {
  const [w, h] = id.split('-')[0].split('x').map(Number), ad = id.endsWith('-ad') ? 60 : 0
  const page = await open(w, h)
  await page.evaluate(s => localStorage.setItem('thegoat:v7', s), JSON.stringify(save))
  await page.reload({ waitUntil: 'domcontentloaded' })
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
    const feed = await page.locator('.game-play').last().evaluate(o => o.getBoundingClientRect().bottom + scrollY) - (h - ad)
    if (feed > 0) problems.push(`${id} momento ${i + 1}: último lance ${Math.round(feed)}px abaixo da tela`)
    await page.locator('.game-option').nth(i % 2).click()
    await page.waitForTimeout(400)
    if (i === 0) await shot('2b-desfecho')
  }
  console.log('ok', id)
}
// As outras telas, uma foto da parte visível e uma da página inteira.
const only = args.find(a => a.startsWith('telas'))?.split('=')[1]?.split(',')
const screens = async ([id, names]) => {
  const [w, h] = id.split('-')[0].split('x').map(Number), ad = id.endsWith('-ad') ? 60 : 0
  const page = await open(w, h)
  for (const name of names) {
    await page.evaluate(s => localStorage.setItem('thegoat:v7', s), JSON.stringify(saves[name]))
    await page.reload({ waitUntil: 'domcontentloaded' })
    if (ad) await page.addStyleTag({ content: `:root { --ad-h: ${ad}px !important; }` })
    if (name === 'modo') await page.locator('.btn--ink').first().click()
    else if (name === 'identidade') { await page.locator('.btn--ink').first().click(); await page.locator('.btn--ink').first().click() }
    else await page.locator('.btn--primary').first().click()
    const shot = async n => {
      await page.waitForTimeout(off ? 600 : 1700)
      await page.screenshot({ path: `${OUT}/c-${lang}-${id}-${n}${off ? '-off' : ''}.png` })
      const m = await page.evaluate(() => {
        const root = document.querySelector('.hub') ?? document.documentElement
        const b = [...document.querySelectorAll('.btn--primary, .btn--ink:not(.btn--quiet)')].at(-1)?.getBoundingClientRect()
        const wide = [...document.querySelectorAll('#root *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('[aria-hidden]') })
        return { alt: root.scrollHeight - innerHeight, btn: b && Math.round(b.bottom), wide: root.scrollWidth - innerWidth, who: wide[0]?.className }
      })
      if (m.wide > 0) problems.push(`${id} ${n}: passa ${m.wide}px da largura (${m.who})`)
      if (m.btn > h - ad) problems.push(`${id} ${n}: botão principal ${m.btn - h + ad}px abaixo da tela`)
      // boneco no meio do palco, e nada que recebe o foco do teclado fica escondido atrás do botão preso
      const bad = await page.evaluate(() => {
        const out = [], mid = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2 }
        const stage = document.querySelector('.setup__stage')
        if (stage) { const d = Math.round(mid(stage.firstElementChild) - mid(stage)); if (Math.abs(d) > 2) out.push(`boneco ${d}px fora do centro`) }
        const me = document.querySelector('.pick__me')?.getBoundingClientRect(), line = document.querySelector('.offers')?.getBoundingClientRect()
        if (me && me.right > line.right + 1) out.push(`boneco ${Math.round(me.right - line.right)}px fora da margem`)
        const dock = document.querySelector('.dock')
        if (dock && !document.querySelector('.hub')) {
          for (const e of document.querySelectorAll('.screen :is(button, input, a)')) {
            if (dock.contains(e)) continue
            scrollTo(0, 0); e.focus()
            const under = Math.round(e.getBoundingClientRect().bottom - dock.getBoundingClientRect().top)
            if (under > 0) out.push(`foco ${under}px atrás do botão: ${e.textContent.slice(0, 20) || e.id}`)
          }
          document.activeElement.blur(); scrollTo(0, 0)
        }
        return out
      })
      problems.push(...bad.map(b => `${id} ${n}: ${b}`))
      if (m.alt > 0) await page.screenshot({ path: `${OUT}/c-${lang}-${id}-${n}-inteira${off ? '-off' : ''}.png`, fullPage: true })
    }
    if (name === 'identidade') { await page.fill('#setup-name', 'Giannis Antetokounmpo'); await page.locator('button.card').nth(2).click() }
    if (name === 'painel') await page.locator('.topbar__link').first().click()
    await shot(name)
    if (name === 'veredito' || name === 'goat') {
      if (!await page.locator('.verdict-screen .fig').count()) problems.push(`${id} ${name}: veredito sem boneco`)
      if (/\p{Extended_Pictographic}/u.test(await page.locator('.verdict-layer--1 .headline').first().innerText())) problems.push(`${id} ${name}: emoji no título`)
      const [tierEnd, dockTop] = await page.evaluate(() => [document.querySelector('.verdict-layer--1 .headline').getBoundingClientRect().bottom, document.querySelector('.dock').getBoundingClientRect().top])
      if (tierEnd > dockTop + 1) problems.push(`${id} ${name}: nível ${Math.round(tierEnd - dockTop)}px atrás do botão`)
      const png = await page.locator('canvas:not(.dust)').evaluate(c => c.toDataURL('image/png'))
      writeFileSync(`${OUT}/cartao-${lang}-${name}.png`, Buffer.from(png.split(',')[1], 'base64'))
    }
    if (name.startsWith('balanco')) { await page.locator('.btn--ink').click(); await shot(name + '-2') }
  }
  await page.context().close()
  console.log('ok telas', id, names[0])
}

const ids = wanted.length ? wanted : SIZES
const list = only ?? Object.keys(saves).filter(k => k !== 'jogo')
const jobs = args.some(a => a.startsWith('telas'))
  ? ids.flatMap(id => [0, 1, 2].map(k => () => screens([id, list.filter((_, i) => i % 3 === k)])).slice(0, list.length))
  : ids.map(id => () => run(id))
// poucas por vez: com a máquina cheia o relógio de 8 s vence antes da foto
await Promise.all(Array.from({ length: args.some(a => a.startsWith('telas')) ? 3 : 2 }, async () => {
  while (jobs.length) {
    const job = jobs.shift()
    // com várias abas grandes o Edge às vezes derruba uma: repete uma vez, avisando
    await job().catch(e => { if (!/crashed/.test(e.message)) throw e; console.warn('aba caiu, repetindo'); return job() })
  }
}))
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
if (problems.length) console.error(problems.join('\n'))
process.exit(problems.length ? 1 : 0)

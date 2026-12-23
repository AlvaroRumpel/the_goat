// Duelo inteiro pela interface, contra o servidor local. Não entra no vitest.
//   npm run dev:duelo   (em outro terminal) ; PW_CHANNEL=msedge node tests/e2e-duelo.mjs
// Quatro cenas em paralelo: um duelo completo, um que termina com o computador, um convite que vence e as idas e voltas.
import { chromium } from 'playwright'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const URL_BASE = process.env.E2E_URL ?? 'http://localhost:8788', OUT = '.superpowers/shots'
mkdirSync(OUT, { recursive: true })
const dict = Object.fromEntries(['pt', 'en'].map(l => [l, JSON.parse(readFileSync(`src/data/i18n/${l}.json`, 'utf8'))]))
const M = Number(readFileSync('src/ui/minigames/shotScene.tsx', 'utf8').match(/\bM = (\d+)/)[1])      // unidades do palco por metro
const problems = [], DAY = 864e5, actors = []
const check = (ok, what) => { if (!ok) problems.push(what) }
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })
// direto no arquivo do D1 local: chamar o wrangler custa segundos, ou minutos com a máquina ocupada
const D1 = '.wrangler/state/v3/d1/miniflare-D1DatabaseObject/'
const sql = q => {
  // um arquivo por database_id que o wrangler.toml já teve
  const hit = readdirSync(D1).filter(f => f.endsWith('.sqlite') && f !== 'metadata.sqlite').some(f => {
    const db = new DatabaseSync(D1 + f, { timeout: 10_000 })
    try { return db.prepare(q).run().changes === 1 } catch (e) { if (/no such table/.test(e.message)) return false; throw e } finally { db.close() }
  })
  check(hit, 'o duelo não está no banco local')
}

async function actor(who, size, lang, num) {
  const [width, height] = size.split('x').map(Number)
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900, locale: lang === 'pt' ? 'pt-BR' : 'en-US', permissions: ['clipboard-read', 'clipboard-write'] })
  await ctx.route(/googlesyndication|doubleclick|posthog|cloudflareinsights/, r => r.abort())
  await ctx.addInitScript(() => {
    delete Navigator.prototype.share                         // o compartilhar do Windows abre fora da página
    let text = ''                                            // a área de transferência é uma só para as quatro cenas
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { text = t }, readText: async () => text } })
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('requestfailed', r => r.url().includes('/api/') && console.log(`rede: ${who} ${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText}`))
  page.on('pageerror', e => problems.push(`${who}: ${e.message}`))
  page.on('console', m => m.type() === 'error' && !/adsbygoogle|googlesyndication|ERR_|status of 4/.test(m.text()) && problems.push(`${who}: ${m.text().slice(0, 200)}`))
  const T = (k, vars = {}) => Object.entries(vars).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, b), dict[lang][k])
  const btn = (k, vars) => page.getByRole('button', { name: T(k, vars), exact: true }).first()
  const shot = async name => {
    await page.screenshot({ path: `${OUT}/duelo-${size}-${who}-${name}.png` })
    const bad = await page.evaluate(() => {
      const out = [], frame = document.querySelector('.mg-frame'), seen = e => e.getClientRects().length > 0
      if (document.documentElement.scrollWidth > innerWidth) out.push('passa da largura')
      if (document.querySelector('.du-stage') && frame.scrollHeight > frame.clientHeight + 1) out.push(`rola ${frame.scrollHeight - frame.clientHeight}px durante o lance`)
      for (const b of document.querySelectorAll('.duel button')) if (seen(b) && b.scrollWidth > b.clientWidth + 1) out.push('texto cortado: ' + b.textContent)
      const orange = [...document.querySelectorAll('.duel :is(.btn--primary, .btn--ink, .mg-btn--red):not(:disabled)')].filter(seen)
      if (orange.length > 1) out.push('mais de um botão laranja: ' + orange.map(b => b.textContent).join(' | '))
      const raw = document.body.innerText.match(/\bduel\.[a-z.]+|\{\w+\}/i)
      if (raw) out.push('texto sem tradução: ' + raw[0])
      return out
    })
    problems.push(...bad.map(p => `${size} ${who} ${name}: ${p}`))
  }
  const reload = async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForSelector('.duel', { state: 'attached' }) }
  const me = { who, size, lang, num, ctx, page, T, btn, shot, reload }

  actors.push(me)
  me.identity = async name => {
    await page.fill('#setup-name', name)
    await btn('setup.typeOther').click()
    await page.fill('input[type=number]', String(num))
  }
  me.create = async () => {
    await page.goto(`${URL_BASE}/?lang=${lang}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(700); await shot('01-home')
    await btn('duel.home').click()
    await me.identity(who); await page.waitForTimeout(500); await shot('02-criar')
    await btn('duel.create.go').click()
    const code = (await page.locator('.du-code').innerText()).trim()
    await page.waitForTimeout(300); await shot('03-convite')
    await btn('duel.invite.send').click()
    await page.getByText(T('duel.copied')).waitFor()
    check((await page.evaluate(() => navigator.clipboard.readText())).endsWith('/#duelo=' + code), `${who}: convite copiado sem o endereço`)
    await btn('duel.invite.play').click()
    return code
  }
  me.join = async code => {
    await page.goto(`${URL_BASE}/#duelo=${code.toLowerCase()}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#setup-name')
    check(await page.evaluate(() => location.hash) === '', `${who}: o código ficou no endereço`)
    check(await page.evaluate(() => document.documentElement.lang.slice(0, 2)) === lang, `${who}: convite não abriu no idioma do navegador`)
    await me.identity(who); await page.waitForTimeout(500); await shot('02-entrar')
    await btn('duel.join.go').click()
  }
  /** Puxa como um dedo: a distância vem do rodapé, a escala vem do palco. `off` estraga a força. */
  const shoot = async off => {
    const [d, k, x, y] = await page.evaluate(() => {
      const svg = document.querySelector('.mg-sh-svg'), r = svg.getBoundingClientRect(), m = svg.getScreenCTM()
      return [Number(document.querySelector('.mg-sh-bar span').textContent.match(/([\d.,]+) m/)[1].replace(',', '.')), m.a, r.x + r.width * 0.6, r.y + r.height * 0.3]
    })
    const a = 60 * Math.PI / 180, h = 3.05 - 2.15, v = Math.sqrt(9.81 * d * d / (2 * Math.cos(a) ** 2 * (d * Math.tan(a) - h))) * off, len = v / 2.2 * k * M
    await page.mouse.move(x, y); await page.mouse.down()
    await page.mouse.move(x - len * Math.cos(a) / 2, y + len * Math.sin(a) / 2)
    await page.mouse.move(Math.round(x - len * Math.cos(a)), Math.round(y + len * Math.sin(a)))   // pixel inteiro, como na mão
  }
  /** As duas rodadas de arremesso e a jogada; erra de propósito as bolas de `miss`. */
  me.challenges = async (miss = who.length % 3 + 1) => {
    for (let round = 0; round < 2; round++) {
      await btn('duel.shots.go').waitFor(); await shot(`40-arremesso${round}-largada`); await btn('duel.shots.go').click()
      for (let i = 0; i < 5; i++) {
        await page.waitForFunction(n => document.querySelector('.mg-sh-svg') && !document.querySelector('.mg-result') && document.querySelectorAll('.du-balls i:not(.is-next)').length === n, i)
        await shoot(i < miss ? 0.8 : 1)
        if (i === 4) await shot(`41-arremesso${round}-mira`)
        await page.mouse.up()
        if (round === 0 && i === 1) { await page.waitForTimeout(150); await reload(); continue }     // a bola no ar já conta
        // o aviso dura cerca de 1 s: com a máquina cheia ele já pode ter dado lugar à bola seguinte
        await page.waitForFunction(n => document.querySelector('.mg-result') || document.querySelectorAll('.du-balls i:not(.is-next)').length > n, i); if (i === 0 || i === 4) await shot(`42-arremesso${round}-${i ? 'cesta' : 'erro'}`)
      }
      await page.locator('.du-page .du-balls').waitFor(); await shot(`43-arremesso${round}-fim`)
      const text = await page.locator('.du-page .du-big').innerText()
      check(text === T('duel.shots.count', { n: 5 - miss }), `${who}: rodada ${round + 1} deu ${text}, esperava ${5 - miss}`)
      await btn(round ? 'duel.play.next' : 'duel.shots.next').click()
    }
    await btn('duel.play.go').waitFor(); await shot('44-tatica-largada'); await btn('duel.play.go').click()
    await page.locator('.mg-pb__chip:enabled').first().waitFor(); await page.locator('.mg-pb__chip').nth(who.length % 6).click(); await shot('45-tatica')
    await btn('mg.pb.run').click(); await page.waitForTimeout(1200)
    for (const end = Date.now() + 20000; Date.now() < end && !await page.locator('.mg-result').count();) {      // rebote pede outro arremesso
      await page.locator('.mg-row .mg-btn--red:enabled').first().click({ timeout: 700 }).catch(() => {}); await page.waitForTimeout(200)
    }
    await page.locator('.mg-result').waitFor({ timeout: 3000 }); await shot('46-tatica-desfecho')
    await btn('duel.play.done').waitFor(); await shot('47-tatica-fim'); await btn('duel.play.done').click()
  }
  /** Montagem, time, temporadas e ataques; recarrega a página no meio de cada parte. */
  me.prepare = async () => {
    for (let i = 0; i < 8; i++) {
      await page.waitForFunction(n => document.querySelectorAll('.draft__steps .is-done').length === n, i)
      if (i === 3) { await reload(); await page.waitForFunction(() => document.querySelectorAll('.draft__steps .is-done').length === 3) }
      if (i === 1) await page.waitForTimeout(900)
      await page.getByTestId('attr-row').first().click()
      if (i === 1) await shot('04-montagem')
      await page.locator('.draft__actions .btn--primary').click()
    }
    await page.waitForTimeout(1300); await shot('05-jogador')
    await btn('duel.team.title').click()
    await page.waitForSelector('.offers'); await shot('06-time')
    await page.locator('.dock .btn').click()
    for (let s = 0; s < 3; s++) {
      if (s === 1) await reload()
      await page.waitForSelector('.plays')
      if (s < 2) await shot(`07-treino${s + 1}`)
      await page.locator('.play').nth(s).click()
      await page.locator('.dock .btn').click()
      await page.waitForSelector('.crossroads-card, .evo')
      if (await page.locator('.crossroads-card').count()) { await shot('08-evento'); if (s === 1) { await reload(); await page.waitForSelector('.crossroads-card') } await page.locator('.crossroads-card .btn').first().click() }
      await page.waitForSelector('.evo')
      await shot(`09-balanco${s + 1}`)
      await btn(s === 2 ? 'duel.season.shots' : 'duel.season.next').click()
    }
    await me.challenges()
    const plans = [[1, 4, 3], [2, null, 1], [0, 3, 2]]
    for (const [i, [a, b, fin]] of plans.entries()) {
      if (i === 2) { await reload(); await page.getByText(T('duel.attack.clock', { n: 3 })).waitFor() }
      await page.waitForSelector('.du-pad--fin')
      if (i === 0) { await page.waitForTimeout(300); await shot('10-montar') }
      await page.locator('.du-pad:not(.du-pad--fin) .mg-btn').nth(a).click()
      if (b !== null) await page.locator('.du-pad:not(.du-pad--fin) .mg-btn').nth(b).click()
      if (i === 0) { await page.waitForTimeout(700); await shot('11-montando') }
      await page.locator('.du-pad--fin .mg-btn').nth(fin).click()
      if (i === 0) { await page.waitForTimeout(1500); await shot('12-pronto') }
      await page.locator('.du-pad--done .mg-btn--red').click()
    }
    await page.waitForSelector('.du-list'); await shot('13-revisar')
    await btn('duel.review.lock').click()
    await page.waitForSelector('.du-face')
  }
  const bot = () => page.evaluate(num => {
    clearInterval(window.bot)
    const x = g => Number(/translate\(([-\d.]+)px/.exec(g.getAttribute('style'))[1])
    let held = null, stole = false
    const key = (type, k) => k && window.dispatchEvent(new KeyboardEvent(type, { key: k }))
    window.bot = setInterval(() => {
      const men = [...document.querySelectorAll('g.mg-df__pos')].filter(g => g.querySelector('.ink'))
      const you = men.find(g => g.querySelector('text')?.textContent === String(num)), him = men.find(g => g !== you)
      if (document.querySelector('.du-end')) stole = false
      const d = you && him ? x(him) - x(you) : 0, want = d > 10 ? 'ArrowRight' : d < -10 ? 'ArrowLeft' : null
      if (want !== held) { key('keyup', held); key('keydown', want); held = want }
      if (!stole && document.querySelector('.mg-df__halo')) { stole = true; key('keydown', 'ArrowDown') }
    }, 60)
  }, num)
  /** Treino a partir da tela de espera: duas posses, sem tocar no save do duelo. */
  me.train = async code => {
    const save = () => page.evaluate(c => { const { at, ...d } = JSON.parse(localStorage.getItem('thegoat:duelo:' + c)); return JSON.stringify(d) }, code), before = await save()
    await btn('duel.train.go').click(); await btn('duel.train.start').waitFor(); await shot('35-treino'); await btn('duel.train.start').click()
    for (let i = 0; i < 2; i++) {
      await page.waitForFunction(() => document.querySelector('.mg-df-pad') && !document.querySelector('.du-count')); await bot()
      await page.waitForTimeout(700); if (i === 0) await shot('36-treinando')
      await page.locator('.du-next').waitFor(); await page.waitForTimeout(200); if (i === 0) await shot('37-treino-desfecho')
      if (i === 0) await page.locator('.du-next').click()
    }
    const [us, them] = await page.locator('.mg-board b').allInnerTexts()
    check(Number(us.match(/\d+/)) + Number(them.match(/\d+/)) === 2, `${who}: placar do treino não somou 2: ${us} ${them}`)
    check(await save() === before, `${who}: o treino mexeu no save do duelo`)
    await page.evaluate(() => clearInterval(window.bot))
  }
  const shots = new Set()
  const once = async (name, wait = 0) => { if (!shots.has(name)) { shots.add(name); await page.waitForTimeout(wait); await shot(name) } }
  /** Joga até o resultado (ou até `stopAt` defesas). `redo`: recarrega no meio da segunda posse. */
  me.play = async ({ stopAt = 99, redo = false, until = '.du-final' } = {}) => {
    let done = 0, redone = !redo
    for (const end = Date.now() + 150000; Date.now() < end;) {
      if (await page.locator(until).count()) return
      const ready = page.locator('.mg-ready__go:enabled', { hasText: new RegExp(`^(${T('duel.defend.go')}|${T('duel.defend.resume', { n: '\\d' })})$`) }), next = page.locator('.du-next:enabled')
      const watching = await page.getByRole('heading', { name: T('duel.title.foeDefends') }).count()
      if (await btn('duel.compare.go').count()) { await once('15-comparacao', 700); check(await page.locator('.du-season').count() === 7, `${who}: a comparação não mostra os três desafios`); await page.locator('.du-season').nth(5).scrollIntoViewIfNeeded(); await once('15-comparacao-desafios'); await btn('duel.compare.go').click() }
      else if (await btn('duel.watch.go').count()) { await once('18-assista', 300); await btn('duel.watch.go').click() }
      else if (watching) {
        await once('18-replay-meio', 1000)
        await next.waitFor(); await once('18-replay')
        check(await page.locator('.du-stage').count() === 1, `${who}: replay não animou`)
        await next.click()
      } else if (await ready.count()) { await once('16-largada'); check(await btn('duel.options').count() === 1, `${who}: largada da defesa sem Opções`); if (done >= stopAt) return; await ready.click(); await page.waitForSelector('.mg-df-pad'); await bot() }
      else if (await page.locator('.mg-df-pad').count()) {
        if (done >= stopAt) { await page.evaluate(() => clearInterval(window.bot)); await reload(); return }
        if (await page.locator('.du-count').count()) await once('17-contagem')
        await page.waitForFunction(() => !document.querySelector('.du-count')); await page.waitForTimeout(1300); await once('17-defesa')
        if (done === 1 && !redone) { redone = true; await reload(); continue }
        await next.waitFor(); await once('17-desfecho'); await next.click(); done++
        await page.waitForTimeout(250)
      } else if (await btn('duel.wait.refresh').count()) { await once('14-espera', 500); await btn('duel.wait.refresh').click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(900) }
      else await page.waitForTimeout(150)
    }
    throw new Error('não chegou ao fim: ' + (await page.locator('.duel').innerText()).slice(0, 200))
  }
  me.score = async () => (await page.locator('.du-face b').first().innerText()).split(' x ').map(Number)
  return me
}

/** Voltar, trocar de navegador, reenviar o convite, duas abas. */
async function returning() {
  const a = await actor('Gabi', '390x664', 'pt', 11), b = await actor('Hugo', '390x664', 'en', 12)
  const code = await a.create(), steps = p => p.locator('.draft__steps .is-done').count()
  await a.page.waitForSelector('.draft')
  await a.btn('duel.options').click()
  const resend = a.page.locator('.du-options').getByRole('button', { name: a.T('duel.invite.copy') })
  check(await resend.count() === 1, 'Opções sem o convite enquanto ninguém entrou')
  await a.shot('28-opcoes-convite'); await a.page.locator('.du-options .topbar__link').click()

  // só com o código, digitado
  await b.page.goto(`${URL_BASE}/?lang=en`, { waitUntil: 'domcontentloaded' }); await b.btn('duel.home').click()
  const typed = b.page.locator('.du-typed input'), enter = b.page.locator('.du-typed button')
  await typed.fill('abc'); await enter.click(); await b.page.getByText(b.T('duel.typed.bad')).waitFor()
  await typed.fill('ZZZZZZ'); await enter.click(); await b.page.getByText(b.T('duel.error.missing')).waitFor(); await b.shot('34-codigo-errado')
  await typed.fill(`${code.slice(0, 3).toLowerCase()} ${code.slice(3)}`); await enter.click()
  await b.btn('duel.join.go').waitFor()
  check(await b.page.getByText(b.T('duel.join.you')).count() === 1, 'a entrada não avisa quem criou o duelo')
  await b.identity('Hugo'); await b.shot('29-entrar'); await b.btn('duel.join.go').click(); await b.page.waitForSelector('.draft')
  await b.btn('duel.options').click()
  check(await b.page.locator('.du-options').getByRole('button', { name: b.T('duel.invite.copy') }).count() === 0, 'Opções oferece convite com o duelo cheio')
  await b.page.locator('.du-options').getByRole('button', { name: b.T('duel.exit') }).click(); await b.page.waitForSelector('.home')
  check(await b.btn('duel.home').count() === 1, 'a Home voltou em português para quem joga em inglês')
  await b.page.locator('.home__duelrow').click(); await b.page.waitForSelector('.draft')
  check(await b.btn('duel.options').count() === 1, 'o duelo trocou de idioma ao reabrir')

  // aviso "já tem duas pessoas" e o link pessoal colado na mesma aba
  const key = await a.page.evaluate(c => JSON.parse(localStorage.getItem('thegoat:duelo:' + c)).key, code)
  const c = await actor('Gabi 2', '390x664', 'pt', 11)
  await c.page.goto(`${URL_BASE}/#duelo=${code}`, { waitUntil: 'domcontentloaded' }); await c.page.getByText(c.T('duel.error.full.title')).waitFor()
  await c.page.evaluate(h => { location.hash = h }, `#duelo=${code}.${key}`)
  await c.page.waitForSelector('.draft', { timeout: 5000 }).catch(() => problems.push('link pessoal colado na aba do erro não abriu o duelo'))

  // duas abas do mesmo navegador: a parada acompanha a que andou
  const two = await a.ctx.newPage()
  await two.goto(URL_BASE, { waitUntil: 'domcontentloaded' }); await two.locator('.home__duelrow').click()
  await two.getByTestId('attr-row').first().click(); await two.locator('.draft__actions .btn--primary').click()
  await two.waitForFunction(() => document.querySelectorAll('.draft__steps .is-done').length === 1)
  await a.page.waitForTimeout(400)
  check(await steps(a.page) === 1, 'a aba parada ficou no passado')
  await two.close()

  // a lista da Home confere com o servidor quem estava esperando
  await a.page.evaluate(c => { const k = 'thegoat:duelo:' + c, d = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...d, last: 'wait' })) ; sessionStorage.removeItem('thegoat:duelo-open') }, code)
  await a.page.reload({ waitUntil: 'domcontentloaded' })
  await a.page.locator('.home__duelrow', { hasText: a.T('duel.status.yours') }).waitFor({ timeout: 5000 }).catch(() => problems.push('a Home continuou dizendo Esperando'))

  // o pedaço do duelo não baixou: o convite não se perde
  const d = await actor('Rede ruim', '390x664', 'pt', 1)
  await d.ctx.route(/DuelApp-.*\.js/, r => r.abort())
  await d.page.goto(`${URL_BASE}/#duelo=${code}`, { waitUntil: 'domcontentloaded' })
  await d.page.getByRole('heading', { name: d.T('duel.error.offline.title') }).waitFor({ timeout: 5000 }).catch(() => problems.push('sem o aviso de rede quando o duelo não baixa'))
  await d.shot('30-nao-baixou'); await d.ctx.unroute(/DuelApp-.*\.js/)
  await d.btn('duel.retry').click({ timeout: 3000 }).catch(() => d.page.reload())
  await d.page.getByText(d.T('duel.error.full.title')).waitFor({ timeout: 5000 }).catch(() => problems.push('tentar de novo perdeu o convite'))
  return 'voltas e abas'
}

async function complete() {
  const a = await actor('Alvaro', '390x664', 'pt', 23), b = await actor('Bartholomew Longname J', '1440x900', 'en', 8)
  // carreira solo em andamento, que o duelo não pode tocar
  await a.page.goto(URL_BASE, { waitUntil: 'domcontentloaded' })
  await a.btn('home.play').click(); await a.btn('setup.continue').click()
  await a.identity('Solo'); await a.btn('setup.begin').click(); await a.page.waitForSelector('.draft')
  const solo = await a.page.evaluate(() => localStorage.getItem('thegoat:v7'))
  const code = await a.create()
  await b.join(code); await b.page.waitForSelector('.draft')
  const c = await actor('Intruso', '390x664', 'pt', 1)
  await c.page.goto(`${URL_BASE}/#duelo=${code}`, { waitUntil: 'domcontentloaded' })
  await c.page.getByText(c.T('duel.error.full.title')).waitFor(); await c.shot('19-cheio'); await c.ctx.close()
  await Promise.all([a.prepare(), b.prepare()])
  await Promise.all([a.play({ redo: true }), b.play()])
  await a.page.waitForTimeout(900); await a.shot('20-resultado'); await b.shot('20-resultado')
  const [sa, sb] = [await a.score(), await b.score()]
  check(sa[0] === sb[1] && sa[1] === sb[0], `placares diferentes: ${sa} e ${sb}`)
  const redid = b.T('duel.result.redoFoe', { foe: 'Alvaro', list: '2' })
  check(await b.page.getByText(redid).count() === 1, 'a posse refeita não apareceu para o outro')
  check(await b.page.evaluate(() => localStorage.getItem('thegoat:v7')) === null, 'o duelo criou uma carreira solo')
  // link pessoal em outro navegador abre no mesmo lugar
  await a.btn('duel.options').click(); await a.shot('21-opcoes'); await a.btn('duel.personal.copy').click()
  await a.page.locator('.du-options').getByText(a.T('duel.copied')).waitFor()
  const link = await a.page.evaluate(() => navigator.clipboard.readText())
  const d = await actor('Outro', '390x664', 'pt', 23)
  await d.page.goto(link, { waitUntil: 'domcontentloaded' }); await d.page.getByText(d.T('duel.title.watch')).first().waitFor()
  check(!(await d.page.evaluate(() => location.href)).includes('duelo='), 'a chave ficou no endereço')
  await d.ctx.close()
  await a.page.locator('.du-options').getByRole('button', { name: a.T('duel.exit') }).click()
  await a.page.getByText(a.T('duel.home.list')).waitFor()
  await a.page.locator('.home__more').scrollIntoViewIfNeeded(); await a.shot('22-home-lista')
  check(await a.page.evaluate(() => localStorage.getItem('thegoat:v7')) === solo, 'a carreira solo mudou')
  check(await a.btn('home.continue').count() === 1, 'a carreira solo sumiu da tela inicial')
  await a.page.locator('.home__duelrow').click(); await a.page.waitForSelector('.du-final')
  // revanche: quem pede espera; o outro vê o pedido na Home e no resultado, e aceita no mesmo duelo
  const at = p => p.page.evaluate(() => sessionStorage.getItem('thegoat:duelo-open'))
  await a.btn('duel.rematch').click(); await a.page.getByText(a.T('duel.rematch.sent', { foe: 'Bartholomew' })).waitFor(); await a.shot('31-revanche-pedida')
  await b.btn('duel.options').click(); await b.page.locator('.du-options').getByRole('button', { name: b.T('duel.exit') }).click()
  await b.page.locator('.home__duelrow', { hasText: b.T('duel.status.rematch') }).click()
  await b.btn('duel.rematch.accept').waitFor(); await b.shot('32-revanche-aceitar'); await b.btn('duel.rematch.accept').click()
  await b.page.waitForSelector('.draft')
  await a.page.getByText(a.T('duel.rematch.on', { foe: 'Bartholomew' })).waitFor(); await a.shot('33-revanche-aceita')
  await a.btn('duel.invite.play').click(); await a.page.waitForSelector('.draft')
  check(await at(a) === await at(b) && await at(a) !== code, `revanche em duelos diferentes: ${await at(a)} e ${await at(b)}`)
  await b.btn('duel.options').click(); await b.page.locator('.du-options').getByRole('button', { name: b.T('duel.exit') }).click()
  await b.page.locator('.home__duelrow', { hasText: b.T('duel.status.done') }).click()
  await b.btn('duel.rematch.open').click(); await b.page.waitForSelector('.draft')
  check(await at(a) === await at(b), 'voltar para a revanche abriu outro duelo')
  return `completo ${sa.join(' x ')}`
}

async function computer() {
  const a = await actor('Caio', '360x640', 'pt', 0), b = await actor('Dani', '844x390', 'en', 99)
  const code = await a.create()
  await b.join(code)
  await Promise.all([a.prepare(), b.prepare()])
  await Promise.all([a.play({ until: `text=${a.T('duel.wait.defending', { foe: 'Dani' })}` }), b.play({ stopAt: 2 })])
  await a.train(code); await a.btn('duel.train.exit').click()
  sql(`UPDATE duel SET data = json_set(data, '$.a.defendedAt', json_extract(data, '$.a.defendedAt') - ${3 * DAY}) WHERE code = '${code}'`)
  await a.btn('duel.wait.refresh').click({ timeout: 2000 }).catch(() => {})
  await a.btn('duel.wait.bot').waitFor(); await a.shot('23-computador'); await a.btn('duel.wait.bot').click()
  await a.play(); await a.page.waitForTimeout(700); await a.shot('24-resultado')
  await b.reload(); await b.play(); await b.page.waitForTimeout(700); await b.shot('24-resultado')
  const [sa, sb] = [await a.score(), await b.score()]
  check(sa[0] === sb[1] && sa[1] === sb[0], `placares diferentes com o computador: ${sa} e ${sb}`)
  check(await a.page.getByText(a.T('duel.result.botFoe', { foe: 'Dani', list: '3' })).count() === 1, 'não disse quais defesas foram do computador')
  return `computador ${sa.join(' x ')}`
}

async function expired() {
  const a = await actor('Edu', '390x664', 'en', 5)
  const code = await a.create()
  await a.prepare()
  await a.page.getByText(a.T('duel.wait.nobody')).waitFor(); await a.shot('25-ninguem')
  await a.btn('duel.wait.refresh').click()
  await a.page.getByText(a.T('duel.wait.same')).waitFor({ timeout: 4000 }).catch(() => problems.push('conferir a vez não responde nada'))
  if (process.env.E2E_URL) { await a.train(code); await a.btn('duel.train.exit').click(); await a.page.getByText(a.T('duel.wait.nobody')).waitFor(); return 'espera e treino (sem banco à mão, para aqui)' }
  await a.train(code)                                        // o prazo vence no meio do treino: avisa, não corta
  sql(`UPDATE duel SET data = json_set(data, '$.createdAt', json_extract(data, '$.createdAt') - ${8 * DAY}), expires = expires - ${8 * DAY} WHERE code = '${code}'`)
  await a.page.getByText(a.T('duel.train.news')).first().waitFor(); await a.shot('38-treino-aviso')
  await a.btn('duel.train.exit').click()
  await a.btn('duel.over.remake').waitFor(); await a.shot('26-vencido'); await a.btn('duel.over.remake').click()
  await a.page.waitForSelector('.du-code'); await a.btn('duel.invite.wait').click()
  await a.page.getByText(a.T('duel.wait.nobody')).waitFor()
  // sem internet na hora de conferir
  await a.ctx.setOffline(true); await a.page.reload().catch(() => {}); await a.ctx.setOffline(false)
  // código que não existe
  await a.page.goto(`${URL_BASE}/?x#duelo=ZZZZZZ`, { waitUntil: 'domcontentloaded' })
  await a.page.getByText(a.T('duel.error.missing.title')).waitFor(); await a.shot('27-sem-codigo')
  return 'vencido e reaproveitado'
}

const only = process.argv[2], scenes = { complete, computer, expired, returning }, t0 = Date.now()
await Promise.all(Object.entries(scenes).filter(([k]) => !only || k === only).map(([k, f]) =>
  f().then(r => console.log('ok', r, `${Math.round((Date.now() - t0) / 1000)}s`), e => problems.push(`${k}: ${e.message.split('\n').slice(0, 4).join(' ')}`))))
if (problems.length) for (const a of actors) await a.page.screenshot({ path: `${OUT}/duelo-falha-${a.who}.png` }).catch(() => {})
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])
if (problems.length) console.error([...new Set(problems)].join('\n'))
process.exit(problems.length ? 1 : 0)

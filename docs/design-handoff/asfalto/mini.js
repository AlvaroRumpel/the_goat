/* Minigames: a mesma cena e as mesmas regras simplificadas nas cinco direções; muda só a pele. */
const RIVAL = {
  A: { camisa: ['#3AA6A0', '#9FF0DF'], calcao: ['#2C8A86', '#9FF0DF'], pele: ['#6B3B28', '#FFB46B'] },
  B: { camisa: ['#FF4B2E', '#C93A22'], calcao: ['#FF4B2E', '#C93A22'], pele: PEL[1], det: '#fff' },
  C: { camisa: ['#1C1A16', 'url(#dots)'], calcao: ['#1C1A16', 'url(#dots)'], det: '#F1E9D8' },
  D: { risco: '#8EC5FF', camisa: ['#26292E'], calcao: ['#26292E'], tenis: ['#8EC5FF'], faixa: ['#8EC5FF'], cabelo: '#0E0F11', det: '#8EC5FF' },
  E: { camisa: [VM, '#8E001A'], calcao: [VM, '#8E001A'], pele: PEL[1], det: '#fff' },
}
const boneco = (d, o, rival) => `<svg viewBox="0 -40 400 540" width="100%" height="100%" aria-hidden="true">${Rig.draw({ era: '2010s', num: rival ? '0' : '08', pal: rival ? { ...PAL[d], ...RIVAL[d] } : PAL[d], light: d === 'A' ? [-7, 3] : [-6, -4], ballOn: false, ...o })}</svg>`
const bolinha = (d, r, id = '') => `<svg class="abs bl" ${id} style="left:0;top:0;z-index:9" width="1" height="1">${Rig.ball(r, PAL[d].bola)}</svg>`
const placar = (t, dica) => `<div class="hud"><b>Você 98</b><span>4º quarto, 0:21</span><b>BOS 99</b></div><div class="mt"><h3 class="d">${t}</h3><p>${dica}</p></div><div class="grito d" aria-live="polite"></div>`
const FUNDO = {
  A: () => torcida(210, 210) + chao(330) + feixes,
  B: () => `<div class="rays"></div><div class="abs" style="left:0;right:0;bottom:0;height:250px;background:#FF8A1F;border-top:10px solid #fff"></div>`,
  C: () => `<svg class="abs" style="left:0;top:0" width="390" height="800" viewBox="0 0 390 800">${reticula(200, 380, 190, '#F1E9D8')}</svg><div class="paper" style="left:0;right:0;bottom:0;height:230px;clip-path:${rasgo(30, 7)}"></div>`,
  D: () => asfalto + grade + `<svg class="abs" width="390" height="800">${giz('M0 646H390', 8)}</svg>`,
  E: () => faixas(-120) + taco(250),
}
const grita = (ph, tx, ruim) => { const g = $('.grito', ph); g.textContent = tx; g.classList.toggle('ruim', !!ruim); g.style.opacity = 1; anim(g, [{ transform: 'scale(2.4) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1) rotate(-4deg)', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.6,0,.8,.6)' }); clearTimeout(ph._g); ph._g = setTimeout(() => { g.style.opacity = 0 }, 1500) }
const ponto = (e, ph) => { const b = ph.getBoundingClientRect(), z = b.width / 390; return [(e.clientX - b.left) / z, (e.clientY - b.top) / z] }
const RASTRO = { A: { k: 'f', c: ['#FF6A2B', '#FFC24B'], s: 13, d: .05 }, B: { k: 'q', c: ['#FFD12E', '#fff', '#8ff5e4'], s: 7, d: .03 }, C: { k: 'i', c: ['#1C1A16'], s: 6, d: .035 }, D: { k: 'c', c: [GIZ], s: 6, d: .025 }, E: { k: 'q', c: ['#fff', VM, AZ], s: 6, d: .035 } }

/* ---------- arremesso ---------- */
function arremesso(ph, d, demo) {
  const fx = FXs.get(ph), M = [102, 428], A = [304, 322], CH = 634, RB = 15, G = 980
  tela(ph).innerHTML = FUNDO[d]() + placar('Arremesso', 'Arraste para trás e solte, como um estilingue.') +
    `<svg class="abs" style="left:0;top:0;z-index:4;overflow:visible" width="390" height="800"><path d="M372 640V300H346" fill="none" stroke="var(--tr)" stroke-width="9"/><rect x="340" y="232" width="9" height="104" fill="var(--tb)"/><g transform="translate(${A[0] - 30} ${A[1]})" class="aro"><g class="rede">${cesta('transparent', 'var(--tb)', .82)}</g><path d="M0 0H66" stroke="var(--ac)" stroke-width="8" stroke-linecap="round"/></g></svg>
    <div class="abs" style="left:150px;top:${CH - 205}px;width:152px;height:205px;transform:scaleX(-1);z-index:3">${boneco(d, { pose: 'defense', era: '2000s' }, true)}</div>
    <div class="abs eu" style="left:-6px;top:${CH - 240}px;width:190px;height:256px;z-index:5">${boneco(d, { pose: 'three' })}</div>
    <svg class="abs guia" style="left:0;top:0;z-index:6;pointer-events:none" width="390" height="800"></svg>${bolinha(d, RB)}
    <div class="rod"><span>De três, 7,2 m</span><span>Habilidade <i class="barra"><i style="width:82%"></i></i></span></div>`
  const bl = $('.bl', ph), guia = $('.guia', ph)
  let b = null, pux = null, ant = 0, vez = 0
  const poe = (x, y, r = 0) => { bl.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)` }
  poe(...M)
  const solta = (vx, vy) => { b = { x: M[0], y: M[1], vx, vy, r: 0, ok: 0, q: 0, t: 0 }; ant = performance.now(); guia.innerHTML = ''; anim($('.eu', ph), [{ transform: 'translateY(0)' }, { transform: 'translateY(-26px)', offset: .4 }, { transform: 'none' }], { duration: 620 }) }
  const perfeito = () => { const vy = -790, dy = A[1] - M[1], t = (-vy + Math.sqrt(vy * vy + 2 * G * dy)) / G; return [(A[0] - M[0]) / t, vy] }
  ph.onpointerdown = e => { if ((b && !b.fim) || e.target.closest('button')) return; b = null; poe(...M); pux = ponto(e, ph); ph.setPointerCapture(e.pointerId); vez = 1 }
  const vel = e => { const p = ponto(e, ph), dx = pux[0] - p[0], dy = pux[1] - p[1], n = Math.hypot(dx, dy), k = Math.min(1, 130 / (n || 1)); return [dx * k, dy * k] }
  const solto = ph.onpointermove
  ph.onpointermove = e => { if (!pux) return; const [x, y] = vel(e); poe(M[0] - x * .45, M[1] - y * .45); let s = ''; for (let i = 1; i < 13; i++) { const t = i * .062; s += `<circle cx="${M[0] + x * 7 * t}" cy="${M[1] + y * 7 * t + G * t * t / 2}" r="${5.4 - i * .25}" fill="var(--guia)"/>` } guia.innerHTML = s }
  ph.onpointerup = e => { if (!pux) return; const [x, y] = vel(e); pux = null; if (Math.hypot(x, y) < 18) { poe(...M); guia.innerHTML = ''; return } solta(x * 7, y * 7) }
  ph.onpointercancel = () => { pux = null; guia.innerHTML = ''; poe(...M) }
  const acaba = (tx, ruim) => { if (b.fim) return; b.fim = 1; grita(ph, tx, ruim) }
  fx.tick = () => {
    if (!b) return
    let dt = Math.min(.04, (performance.now() - ant) / 1000); ant = performance.now()
    for (let i = 0; i < 4; i++) {
      const h = dt / 4, py = b.y; b.vy += G * h; b.x += b.vx * h; b.y += b.vy * h; b.r += b.vx * h * 1.6; b.t += h
      if (!b.ok && py < A[1] && b.y >= A[1] && Math.abs(b.x - A[0]) < 15) { b.ok = 1; b.vx *= .25; b.vy *= .55; anim($('.rede', ph), [{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.45) skewX(5deg)' }, { transform: 'scaleY(.85)' }, { transform: 'none' }], { duration: 520 }); fx.burst(A[0], A[1] + 24, 80, CORES[d], { k: KIND[d], v: 10, s: d === 'C' ? 6 : 7 }); treme(ph, 6); acaba('Só rede') }
      if (!b.ok) for (const px of [A[0] - 30, A[0] + 26]) { const ex = b.x - px, ey = b.y - A[1], n = Math.hypot(ex, ey), v = (b.vx * ex + b.vy * ey) / n; if (n < RB + 3 && v < 0) { b.vx -= 1.55 * v * ex / n; b.vy -= 1.55 * v * ey / n; b.q++; fx.burst(px, A[1], 8, CORES[d], { k: KIND[d], v: 4, s: 4 }); if (b.q === 1) anim($('.aro', ph), [{ translate: '0 4px' }, { translate: '0 -2px' }, { translate: '0 0' }], { duration: 200 }) } }
      if (b.x + RB > 340 && b.x < 352 && b.y > 232 && b.y < 336 && b.vx > 0) { b.vx *= -.55; b.x = 340 - RB }
      if (!b.ok && Math.abs(b.x - 213) < 40 && b.y > CH - 172 && b.y < CH - 90 && b.vx > 0) { b.vx = -190; b.vy = -160; acaba('Toco na mão', 1) }
      if (b.y > CH - RB && b.vy > 0) { b.y = CH - RB; b.vy *= -.58; b.vx *= .8; if (!b.ok) acaba(b.q ? 'Girou e saiu' : b.x > A[0] ? 'Longo' : 'Curto', 1) }
    }
    poe(b.x, b.y, b.r)
    if (mov && !b.fim && fx.t % 2 === 0) { const r = RASTRO[d]; fx.add({ x: b.x, y: b.y, vx: R(-.4, .4), vy: R(-.4, .4), s: r.s * R(.5, 1), c: r.c[fx.t / 2 % r.c.length | 0], k: r.k, d: r.d, r: R(0, 6) }) }
    if (b.t > 3.1 || b.x < -40 || b.x > 440) { if (!b.ok) acaba(b.x > A[0] ? 'Longo' : 'Curto', 1); b = null; poe(...M) }
  }
  if (demo) setTimeout(() => { if (!vez && !b) solta(...perfeito()) }, 700)
}

/* ---------- jogada (prancheta, vista de cima) ---------- */
const QUADRA = {
  A: ['#CF8A48', '#FFF3DC', '#5B3FC4'], B: ['#FF8A1F', '#fff', '#FF4B2E'], C: ['#F1E9D8', '#1C1A16', '#D3271C'], D: ['none', GIZ, 'none'], E: ['#EBC591', '#fff', AZ],
}
function quadra(d) {
  const [f, l, p] = QUADRA[d]; let tab = ''
  if ('AE'.includes(d)) for (let i = 0; i < 15; i++) tab += `<rect x="${i * 26}" width="26" height="440" fill="#000" opacity="${[.05, 0, .09][i * 7 % 3]}"/>`
  return `<rect width="390" height="440" fill="${f}"/>${tab}<rect x="135" y="0" width="120" height="176" fill="${p}"/><g fill="none" stroke="${l}" stroke-width="${d === 'C' ? 7 : 5}" class="ln"><path pathLength="1" d="M135 0V176H255V0"/><path pathLength="1" d="M147 176A48 48 0 0 1 243 176A48 48 0 0 1 147 176"/><path pathLength="1" d="M28 0V96A190 190 0 0 0 362 96V0"/><path pathLength="1" d="M0 3H390"/><path pathLength="1" d="M165 26H225"/></g><circle cx="195" cy="44" r="13" fill="none" stroke="${d === 'C' ? l : 'var(--ac)'}" stroke-width="6"/>`
}
function peca(d, i, rival, nome) {
  const c = rival ? 'var(--riv)' : 'var(--nos)', t = rival ? 'var(--rivt)' : 'var(--nost)', x = 'M-15 -15L15 15M15 -15L-15 15'
  const corpo = 'CDG'.includes(d) ? (rival ? `<path d="${x}" stroke="${c}" stroke-width="9" stroke-linecap="round" fill="none"/>` : `<circle r="22" fill="${d === 'C' ? c : d === 'G' ? '#241A5E' : ASF}" stroke="${d === 'C' ? '#F1E9D8' : c}" stroke-width="${d === 'C' ? 3 : 6}"/>`)
    : d === 'E' ? `<path d="M-19 -19H25L19 19H-25Z" fill="${c}" stroke="#fff" stroke-width="3"/>` : d === 'B' ? `<rect x="-19" y="-24" width="38" height="48" rx="7" fill="${c}" stroke="#fff" stroke-width="4"/>` : `<ellipse cy="7" rx="24" ry="21" fill="#0008"/><circle r="22" fill="${c}" stroke="#FFF3DC" stroke-width="3"/>`
  return `<g class="pc ${rival ? 'rv' : 'ns'}" data-i="${i}">${corpo}${rival && 'CDG'.includes(d) ? '' : `<text y="7" text-anchor="middle" fill="${t}">${nome}</text>`}</g>`
}
const NOS = [[195, 352, 'M195 352C150 320 118 268 122 214'], [76, 292, 'M76 292C40 210 30 130 44 52'], [318, 292, 'M318 292C280 270 230 262 214 236'], [262, 118, 'M262 118C250 90 226 80 214 72'], [122, 132, 'M122 132C180 200 300 210 344 196']]
const CAM = ['08', '23', '5', '11', '34'], RIV = [[195, 296], [100, 246], [292, 246], [238, 92], [146, 108]]
function jogada(ph, d, demo) {
  const fx = FXs.get(ph), Y = 178
  tela(ph).innerHTML = (d === 'D' ? asfalto : d === 'G' ? lousa() : d === 'E' ? `<div class="abs" style="inset:0;background:${AZ}"></div>` : d === 'B' ? '<div class="rays"></div>' : d === 'A' ? '<div class="abs" style="inset:0;background:#1B1446"></div>' : '') + placar('Jogada', 'Rode o desenho, passe para quem abrir e arremesse.') +
    `<svg class="abs qd" style="left:0;top:${Y}px;z-index:3" width="390" height="440"><defs><marker id="s${d}${ph.dataset.i}" markerWidth="5" markerHeight="5" refX="3" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="var(--rota)"/></marker></defs>${quadra(d)}
    ${NOS.map(n => `<path class="rt" d="${n[2]}" fill="none" stroke="var(--rota)" stroke-width="5" stroke-dasharray="11 9" marker-end="url(#s${d}${ph.dataset.i})"/>`).join('')}
    ${RIV.map((r, i) => peca(d, i, true, 'DEF'[i % 3] && '')).join('')}${NOS.map((n, i) => peca(d, i, false, CAM[i])).join('')}<g class="aberto" style="opacity:0"><circle r="34" fill="none" stroke="var(--ac)" stroke-width="5"/><g class="et"><rect width="104" height="28" fill="var(--bg)"/><text x="52" y="20" text-anchor="middle" fill="var(--fg)" style="font-size:15px">Aberto 86%</text></g></g><g class="b2">${Rig.ball(12, PAL[d].bola)}</g></svg><div class="posse"><i></i></div><button class="cta"></button>`
  const ns = $$('.ns', ph), rv = $$('.rv', ph), rt = $$('.rt', ph), b2 = $('.b2', ph), ab = $('.aberto', ph), cta = $('.cta', ph)
  const comp = rt.map(p => p.getTotalLength()); let k = 0, rod = 0, com = 0, voo = null, fim = 0, ant = performance.now(), toque = 0
  const em = i => rt[i].getPointAtLength(comp[i] * k), ease = t => t * t * (3 - 2 * t)
  const rot = () => { cta.textContent = fim ? 'Jogar de novo' : k === 0 ? 'Rodar a jogada' : k < 1 ? 'Correndo…' : 'Arremessar'; cta.disabled = !fim && k > 0 && k < 1 }
  const desenhaTudo = () => {
    const pos = NOS.map((_, i) => em(i)); ns.forEach((g, i) => g.setAttribute('transform', `translate(${pos[i].x} ${pos[i].y})`))
    rv.forEach((g, i) => { const a = i === 4 ? .38 : .72, x = RIV[i][0] + (pos[i].x - NOS[i][0]) * a, y = RIV[i][1] + (pos[i].y - NOS[i][1]) * a - (i ? 0 : 4); g.setAttribute('transform', `translate(${x} ${y})`) })
    let p = pos[com], x = p.x + 21, y = p.y - 17
    if (voo) { const e = ease(Math.min(1, voo.t)), q = voo.cesta ? { x: 174, y: 61 } : pos[voo.para]; x = voo.x + (q.x + 21 - voo.x) * e; y = voo.y + (q.y - 17 - voo.y) * e - Math.sin(e * Math.PI) * (voo.cesta ? 60 : 18); const r = RASTRO[d]; if (mov) fx.add({ x, y: y + Y, s: r.s * .7, c: r.c[fx.t % r.c.length], k: r.k, d: r.d * 1.4 }) }
    b2.setAttribute('transform', `translate(${x} ${y}) scale(${voo && voo.cesta ? 1 + Math.sin(voo.t * 3.14) * .7 : 1})`)
    ab.style.opacity = k === 1 && !fim ? 1 : 0; ab.setAttribute('transform', `translate(${pos[4].x} ${pos[4].y})`); $('.et', ab).setAttribute('transform', `translate(${Math.min(-52, 276 - pos[4].x)} 36)`)
    return [x, y]
  }
  const passa = i => { if (voo || fim || i === com) return; const [x, y] = desenhaTudo(); voo = { t: 0, x, y, para: i }; anim(ns[i].firstElementChild, [{ transform: 'scale(1.4)' }, { transform: 'none' }], { duration: 300 }) }
  const chuta = () => { if (voo) return; const [x, y] = desenhaTudo(); voo = { t: 0, x, y, cesta: 1 } }
  ns.forEach((g, i) => g.onclick = () => { toque = 1; passa(i) })
  cta.onclick = () => { toque = 1; if (fim) return jogada(ph, d); if (k === 0) { rod = 1; k = .001; rot() } else chuta() }
  fx.tick = () => {
    const dt = Math.min(.05, (performance.now() - ant) / 1000); ant = performance.now(); if (!rod && !voo) return
    if (rod && k < 1) { k = Math.min(1, k + dt / 2.1); $('.posse i', ph).style.width = 100 - k * 55 + '%'; rt.forEach(p => { p.style.opacity = 1 - k * .75 }); if (k === 1) { rot(); if (demo && !toque) { setTimeout(() => passa(4), 500); setTimeout(() => !toque && chuta(), 1500) } } }
    if (voo) { voo.t += dt / (voo.cesta ? .75 : .38); if (voo.t >= 1) { if (voo.cesta) { fim = 1; const ok = com === 4; desenhaTudo(); voo = null; rod = 0; ok ? (fx.burst(195, 44 + Y, 90, CORES[d], { k: KIND[d], v: 10, s: 7 }), treme(ph, 7)) : 0; grita(ph, ok ? 'Três pontos' : 'No aro', !ok); b2.setAttribute('transform', ok ? 'translate(195 66)' : 'translate(262 84)'); rot(); return } com = voo.para; voo = null; const p = em(com); fx.burst(p.x, p.y + Y, 14, CORES[d], { k: KIND[d], v: 4, s: 4 }) } }
    desenhaTudo()
  }
  rot(); desenhaTudo()
  if ('DG'.includes(d)) desenha($$('.ln path', ph), 700); else if (mov) rt.forEach((p, i) => anim(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 150 * i }))
  if (demo) setTimeout(() => { if (!toque && k === 0 && cta.isConnected) { rod = 1; k = .001; rot() } }, 1100)
}

/* ---------- muralha (câmera atrás de você; mesmas posições x do minigame atual) ---------- */
function muralha(ph, d, demo) {
  const fx = FXs.get(ph)
  tela(ph).innerHTML = FUNDO[d]() + placar('Muralha', 'Fique na frente dele e roube quando a bola acender.') +
    `<div class="tend"><b>Jayson Tatum</b><span>Infiltra à direita <strong>45%</strong></span><span>Arremessa <strong>40%</strong></span><span>Passa <strong>15%</strong></span></div>
    <svg class="abs cone" style="left:0;top:0;z-index:3" width="390" height="800"><path fill="var(--ac)" opacity=".5"/></svg>
    <div class="abs ele" style="left:102px;top:268px;width:186px;height:251px;z-index:4"><div class="vira" style="height:100%">${boneco(d, { pose: 'handles', ballOn: true }, true)}</div></div>
    <div class="abs eu" style="left:76px;top:372px;width:238px;height:321px;z-index:6">${boneco(d, { pose: 'guarda', costas: true })}</div>
    <div class="medidor"><span>Contenção</span><i class="barra"><i style="width:50%"></i></i><b>8</b></div>
    <div class="pad"><button data-g="e">Esquerda</button><button data-g="r">Roubar</button><button data-g="c">Contestar</button><button data-g="d">Direita</button></div>`
  const ele = $('.ele', ph), eu = $('.eu', ph), vira = $('.vira', ph), cone = $('.cone path', ph), bola = $('.ele .bola', ph)
  let ax = 0, de = 0, para = 0, m = 1, vx = 0, dx = 0, t = 8, cont = .5, exp = 0, para2 = 0, ant = performance.now(), toque = 0, prox = .8, trava = 0
  const age = g => {
    if (trava > 0) return
    if (g === 'c') { anim(eu, [{ translate: '0 0' }, { translate: '0 -54px', offset: .4 }, { translate: '0 0' }], { duration: 560 }); return grita(ph, 'Mão em cima') }
    const ok = exp > 0 && Math.abs(ax - dx) < 70
    anim(eu, [{ scale: '1' }, { scale: '1.09', offset: .35 }, { scale: '1' }], { duration: 300 }); trava = 1.5
    if (ok) { fx.burst(195 + ax, 470, 90, CORES[d], { k: KIND[d], v: 11, s: 7 }); treme(ph, 9); grita(ph, 'Roubou'); t = 8; cont = .5; anim(ele, [{ opacity: 1 }, { opacity: .25, offset: .3 }, { opacity: 1 }], { duration: 1400 }) } else grita(ph, 'Errou o bote', 1)
  }
  $$('.pad button', ph).forEach(b => { const g = b.dataset.g, lado = g === 'e' ? -1 : g === 'd' ? 1 : 0; b.onpointerdown = () => { toque = 1; if (lado) vx = lado }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (lado) vx = 0 }; b.onclick = e => { if (!lado) { toque = 1; age(g) } else if (e.detail === 0) { toque = 1; dx = Math.max(-92, Math.min(92, dx + lado * 34)) } } })
  fx.tick = () => {
    const dt = Math.min(.05, (performance.now() - ant) / 1000); ant = performance.now(); if (!mov) return
    trava -= dt; exp -= dt; prox -= dt; if (trava <= 0) t -= dt; if (t <= 0) { t = 8; grita(ph, 'Estourou o relógio') }
    if (prox <= 0) { prox = R(.95, 1.5); de = ax; para = Math.max(-88, Math.min(88, (ax > 0 ? -1 : 1) * R(18, 88))); m = 0; if (Math.random() < .6) exp = .75; vira.style.transform = `scaleX(${para > ax ? 1 : -1})` }
    m = Math.min(1, m + dt / .45); ax = de + (para - de) * (m * m * (3 - 2 * m))
    dx += toque ? vx * 190 * dt : (ax - dx) * Math.min(1, dt * 4.2); dx = Math.max(-92, Math.min(92, dx))
    const perto = Math.abs(ax - dx) < 40; cont = Math.max(0, Math.min(1, cont + (perto ? .22 : -.3) * dt))
    if (demo && !toque && exp > .2 && exp < .4 && t < 5) age('r')
    ele.style.transform = `translateX(${ax}px)`; eu.style.transform = `translateX(${dx}px) rotate(${(ax - dx) * .06}deg)`
    cone.setAttribute('d', `M${195 + dx - 46} 520L${195 + ax - 40} 420H${195 + ax + 40}L${195 + dx + 46} 520Z`); cone.style.opacity = perto ? .55 : .12
    bola.classList.toggle('acesa', exp > 0); if (exp > 0 && fx.t % 3 === 0) fx.add({ x: 195 + ax + (para > de ? 34 : -34), y: 470, vx: R(-2, 2), vy: R(-2.4, 0), s: RASTRO[d].s, c: RASTRO[d].c[0], k: RASTRO[d].k, d: .05 })
    $('.medidor .barra i', ph).style.width = cont * 100 + '%'; $('.medidor b', ph).textContent = Math.ceil(t)
  }
  cone.setAttribute('d', 'M149 520L155 420H235L241 520Z')
}

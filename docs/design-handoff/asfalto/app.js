const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const SLOTS = [['three', 'Arremesso 3pt'], ['finishing', 'Finalização'], ['passing', 'Passe'], ['handles', 'Drible'], ['defense', 'Defesa'], ['rebounding', 'Rebote'], ['physical', 'Físico'], ['clutch', 'Clutch']]
const NOME = Object.fromEntries(SLOTS)
// notas reais de src/data/players.ts
const LEG = [
  { n: 'Allen Iverson', era: '2000s', e: 'Anos 2000', num: '3', pose: 'handles', best: 'handles', bulk: .94, v: [68, 85, 72, 96, 68, 42, 60, 88] },
  { n: 'Kareem Abdul-Jabbar', era: '70s', e: 'Anos 70', num: '33', pose: 'hook', best: 'finishing', bulk: 1, v: [45, 98, 78, 65, 88, 90, 90, 92] },
  { n: 'Bill Russell', era: '60s', e: 'Anos 60', num: '6', pose: 'defense', best: 'defense', bulk: 1, v: [40, 60, 60, 50, 99, 95, 85, 88] },
  { n: 'Stephen Curry', era: '2010s', e: 'Anos 2010', num: '30', pose: 'three', best: 'three', bulk: .94, v: [99, 82, 88, 94, 70, 55, 68, 95] },
]
LEG.forEach(l => l.a = Object.fromEntries(SLOTS.map(([k], i) => [k, l.v[i]])))
const DONO = { passing: 68, physical: 70 }
const custo = v => Math.min(5, Math.max(1, Math.round((v - 71) / 6)))
const fraca = (l, x) => SLOTS.map(s => s[0]).filter(s => s !== x).reduce((w, s) => l.a[s] < l.a[w] ? s : w)
const PEL = [['#B47345', '#7E4627'], ['#9A5F38', '#6A3A1E'], ['#7B4728', '#522C16']]
const PAL = {
  A: { pele: ['#8A4F35', '#FFB46B'], camisa: ['#F4511E', '#FFD08A'], calcao: ['#D8400F', '#FFC078'], tenis: ['#D9D2F2', '#fff'], meia: ['#D9D2F2', '#fff'], faixa: ['#FFF3DC', '#fff'], bola: ['#E8691F', '#FFC27A', '#4a1a08'], cabelo: '#160E2E', det: '#FFF3DC' },
  B: { pele: PEL[0], camisa: ['#fff', '#CBD0F2'], calcao: ['#fff', '#CBD0F2'], tenis: ['#fff', '#CBD0F2'], meia: ['#fff', '#CBD0F2'], faixa: ['#FFD12E', '#D9A400'], bola: ['#F2812B', '#C9581A', '#5b230c'], cabelo: '#21130f', det: '#2A2AD4' },
  C: { pele: ['#1C1A16', 'url(#dots)'], camisa: ['#F1E9D8', 'url(#dotsp)'], calcao: ['#F1E9D8', 'url(#dotsp)'], tenis: ['#F1E9D8', 'url(#dotsp)'], meia: ['#F1E9D8', 'url(#dotsp)'], faixa: ['#F1E9D8', '#fff'], bola: ['#F08A24', '#1C1A16', '#1C1A16'], cabelo: '#1C1A16', det: '#1C1A16' },
}
const bon = (d, l, extra = {}) => `<svg viewBox="0 -40 400 540" aria-hidden="true">${Rig.draw({ pose: l.pose, era: l.era, num: l.num, bulk: l.bulk, pal: PAL[d], light: d === 'A' ? [-7, 3] : d === 'C' ? [-10, -5] : [-6, -4], ...extra })}</svg>`
const EU = { pose: 'three', era: '2010s', num: '08', bulk: 1 }, VOO = { pose: 'finishing', era: '2010s', num: '08', bulk: 1 }

/* ---------- partículas: um laço só, um canvas por tela, parado fora da vista ---------- */
let mov = true
const FXs = new Map()
class FX {
  constructor(ph, amb) { this.c = $('canvas', ph); this.c.width = this.c.height = 0; this.g = this.c.getContext('2d'); this.p = []; this.amb = amb; this.t = 0; this.on = false; FXs.set(ph, this) }
  liga(v) { if (v === this.on) return; this.on = v; this.c.width = v ? 780 : 0; this.c.height = v ? 1600 : 0; if (v) this.g.scale(2, 2) }
  add(o) { if (this.p.length < 420) this.p.push({ vx: 0, vy: 0, gr: 0, dr: .99, s: 5, r: 0, vr: 0, l: 1, d: .012, k: 'q', ...o }) }
  burst(x, y, n, cols, o = {}) { if (!mov) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (o.v || 7) * (.25 + Math.random()); this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 2), gr: .22, dr: .965, s: (o.s || 6) * (.4 + Math.random()), r: a, vr: (Math.random() - .5) * .4, d: .008 + Math.random() * .014, c: cols[i % cols.length], k: o.k || 'q' }) } }
  step() {
    const g = this.g; g.clearRect(0, 0, 390, 800); this.t++; if (this.tick) this.tick(); if (mov && this.amb) this.amb(this, this.t)
    this.p = this.p.filter(p => p.l > 0 && p.y < 840)
    for (const p of this.p) {
      p.vx *= p.dr; p.vy = p.vy * p.dr + p.gr; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.l -= p.d
      g.globalAlpha = Math.min(1, p.l * 2.2) * (p.o || 1); g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.r)
      if (p.k === 'q') { g.scale(1, Math.abs(Math.cos(p.r * 2.3)) * .9 + .1); g.fillRect(-p.s / 2, -p.s * .8, p.s, p.s * 1.6) }
      else if (p.k === 'f') { const s = p.s * p.l; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? s * .16 : s; g.lineTo(Math.cos(a) * q, Math.sin(a) * q) } g.fill() }
      else if (p.k === 'i') { g.rotate(Math.atan2(p.vy, p.vx) - p.r); g.beginPath(); g.ellipse(0, 0, p.s * .6 * (1 + Math.hypot(p.vx, p.vy) * .07), p.s * .6, 0, 0, 7); g.fill() }
      else { g.beginPath(); g.arc(0, 0, p.s / 2, 0, 7); g.fill() }
      g.restore()
    }
    g.globalAlpha = 1
  }
}
const loop = () => { for (const f of FXs.values()) if (f.on) f.step(); requestAnimationFrame(loop) }
const R = (a, b) => a + Math.random() * (b - a)
const ambA = (f, t) => {
  if (t % 5 === 0) f.add({ x: R(60, 340), y: R(120, 640), vy: R(-.25, .1), vx: R(-.2, .2), s: R(1.5, 3.5), c: '#FFF3DC', k: 'c', d: .006, dr: 1, o: .55 })
  if (Math.random() < .07) f.add({ x: R(6, 384), y: R(250, 390), s: R(12, 26), c: '#fff', k: 'f', d: .07 })
}
const ambB = (f, t) => { if (t % 9 === 0) f.add({ x: R(0, 390), y: -10, vy: R(.7, 1.7), vx: R(-.4, .4), s: R(4, 9), c: ['#FFD12E', '#fff', '#8ff5e4', '#ff9ecb'][t % 4], r: R(0, 6), vr: R(-.06, .06), d: .0022, dr: 1 }) }
const ambC = (f, t) => { if (t % 8 === 0) f.add({ x: R(0, 390), y: R(500, 800), vy: R(-.7, -.2), vx: R(-.5, .5), s: R(2, 5), c: '#F1E9D8', k: 'c', d: .006, dr: 1, o: .7 }) }
const anim = (el, k, o) => el && mov && el.animate(k, { easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards', ...o })
const treme = (ph, n = 7) => anim($('.in', ph), [0, 1, -1, .6, -.4, 0].map(v => ({ transform: `translate(${v * n}px,${v * n * -.6}px)` })), { duration: 320 })
const conta = (el, ate, ms, dl = 0) => { if (!mov || !el) { if (el) el.textContent = ate; return } const t0 = performance.now() + dl; el.textContent = 40; const f = n => { const k = Math.min(1, Math.max(0, (n - t0) / ms)); el.textContent = Math.round(40 + (ate - 40) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }

/* ---------- cenários ---------- */
const chao = (h = 260) => { let s = ''; for (let i = -14; i < 30; i++) s += `<path d="M${195 + (i * 24 - 195) * .55} 0L${195 + (i * 24 - 195) * 2.1} ${h}L${195 + ((i + 1) * 24 - 195) * 2.1} ${h}L${195 + ((i + 1) * 24 - 195) * .55} 0Z" fill="${['#D08A47', '#C67E3C', '#D99654'][(i + 15) % 3]}"/>`
  return `<svg class="abs" style="left:0;bottom:0" width="390" height="${h}" viewBox="0 0 390 ${h}" preserveAspectRatio="none">${s}<path d="M120 0L20 ${h}H370L270 0Z" fill="#5B3FC4"/><path d="M120 0L20 ${h}M270 0L370 ${h}M0 4H390" stroke="#FFF3DC" stroke-width="5" fill="none"/><ellipse cx="195" cy="58" rx="150" ry="34" fill="#FFF3DC" opacity=".38"/></svg>` }
const torcida = (y, h) => { let s = ''; for (let r = 0; r < 7; r++) for (let i = -1; i < 17; i++) { const x = i * 26 + (r % 2) * 13, cy = r * 23 + 16; s += `<circle cx="${x}" cy="${cy}" r="8.5" fill="${['#3B2C86', '#33267A', '#45359A'][(i * 7 + r * 3 + 21) % 3]}"/><path d="M${x - 14} ${cy + 26}Q${x} ${cy + 1} ${x + 14} ${cy + 26}Z" fill="${['#33267A', '#3B2C86', '#2C2068'][(i * 5 + r + 21) % 3]}"/>` } return `<svg class="abs" style="left:0;top:${y}px" width="390" height="${h}" viewBox="0 0 390 180" preserveAspectRatio="xMidYMin slice">${s}</svg>` }
const feixes = `<i class="beam" style="left:-30px;--f:-22deg;--t:-6deg"></i><i class="beam b2" style="right:-30px;--f:22deg;--t:5deg"></i>`
const cesta = (c1, c2, s = 1) => `<g transform="scale(${s})"><path d="M0 0H74" stroke="${c1}" stroke-width="8" stroke-linecap="round"/><path d="M4 4L18 62M22 4L28 62M52 4L46 62M70 4L56 62M4 4L46 62M70 4L28 62M22 4L56 50M52 4L18 50" stroke="${c2}" stroke-width="3" fill="none"/></g>`
const reticula = (cx, cy, r, cor, passo = 11) => { let s = ''; for (let y = -r; y <= r; y += passo) for (let x = -r; x <= r; x += passo) { const xx = x + ((y / passo | 0) % 2) * passo / 2, d = Math.hypot(xx, y); if (d < r) s += `<circle cx="${(cx + xx).toFixed(1)}" cy="${cy + y}" r="${((1 - (y + r) / (2 * r)) * passo * .56 + 1).toFixed(1)}"/>` } return `<g fill="${cor}">${s}</g>` }
const rasgo = (n = 26, amp = 9) => 'polygon(' + Array.from({ length: n + 1 }, (_, i) => `${(i / n * 100).toFixed(1)}% ${(i * 7919 % 13) / 13 * amp}px`).join(',') + ',100% 100%,0 100%)'
const card = (l, extra = '') => `<div class="card e${l.r ? 'R' : l.era}" ${extra}><div class="art">${bon('B', l)}</div><div class="plate"><b>${l.r || l.n.replace(' ', '<br>')}</b><span class="ov">${l.top}</span></div><div class="holo"></div></div>`
LEG.forEach(l => l.top = l.a[l.best])

const HOME = {
  A: () => torcida(236, 210) + chao(300) + feixes + `<div class="abs d" style="left:0;right:0;top:44px;text-align:center;font-size:200px;line-height:.83;letter-spacing:-.02em">THE<br>GOAT</div>
    <svg class="abs" style="left:262px;top:300px;z-index:2" width="120" height="100">${cesta('#FF6A2B', '#FFF3DC', 1.3)}</svg>
    <div class="abs heroi" style="left:-38px;top:252px;width:400px;height:520px;z-index:3">${bon('A', VOO)}</div>
    <p class="abs" style="left:20px;right:20px;bottom:96px;z-index:9;font-weight:700;font-size:19px;line-height:1.25;text-align:right;padding-left:165px;color:#1B1446"><span style="background:#FFF3DC;box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:2px 7px">Roube das lendas. Viva uma carreira. Vire o GOAT.</span></p>`,
  B: () => `<div class="rays"></div><div class="abs d" style="left:0;right:0;top:30px;text-align:center;font-size:118px;line-height:.8;text-shadow:3px 3px 0 #FF4B2E,6px 6px 0 #FF4B2E,9px 9px 0 #1B1B8F"><span style="font-size:72px">THE</span><br>GOAT</div>
    <div class="persp leque" style="left:75px;top:246px">${[[LEG[1], -17, -62, 26, .84], [LEG[3], 16, 62, 30, .84], [LEG[0], -2, 0, 0, 1.02]].map(([l, r, x, y, s]) => `<div class="abs" style="transform:translate(${x}px,${y}px) rotate(${r}deg) scale(${s})">${card(l)}</div>`).join('')}</div>
    <p class="abs" style="left:24px;right:24px;bottom:98px;text-align:center;font-weight:600;font-size:18px;line-height:1.3;z-index:9">Roube das lendas. Viva uma carreira. Vire o GOAT.</p>`,
  C: () => `<svg class="abs" style="left:0;top:0" width="390" height="800" viewBox="0 0 390 800">${reticula(210, 330, 190, '#F1E9D8')}<g fill="none" stroke="#1C1A16" stroke-width="7"><path d="M-10 800A330 330 0 0 1 400 640"/></g></svg>
    <div class="big d" style="top:26px;font-size:186px;color:#1C1A16;transform:scaleY(1.12)">GOAT</div><div class="abs d" style="left:18px;top:212px;font-size:58px;line-height:1;background:#1C1A16;color:#F1E9D8;padding:0 10px;rotate:-5deg;z-index:4">THE</div>
    <div class="abs heroi" style="left:-42px;top:112px;width:448px;height:605px;z-index:3">${bon('C', VOO)}</div>
    <div class="paper" style="left:0;right:0;bottom:0;height:172px;z-index:5;clip-path:${rasgo()}"></div>
    <p class="abs" style="left:20px;right:20px;bottom:92px;font-weight:800;font-size:20px;line-height:1.15;z-index:9;font-stretch:88%">Roube das lendas. Viva uma carreira. Vire o GOAT.</p>`,
}
const DRAFT = {
  A: l => torcida(196, 130) + chao(480) + `<i class="beam spot" style="left:55px;width:280px;height:470px;opacity:.75;--f:0deg;--t:0deg"></i><div class="jumbo"><div class="d nome">${l.n}</div><p>${l.e}</p></div>
    <div class="abs fig" style="left:58px;top:166px;width:276px;height:300px;z-index:5">${bon('A', l)}</div><div class="dark"></div>`,
  B: l => `<div class="rays"></div><div class="persp fig" style="left:32px;top:62px">${card(l)}<div class="verso">THE<br>GOAT</div></div><div class="mini">Seu card<b>${l.media}</b><div>${Array.from({ length: 8 }, (_, i) => `<i class="${i < 2 ? 'on' : ''}"></i>`).join('')}</div></div>
    <p class="abs" style="right:18px;top:176px;width:84px;text-align:center;font-weight:700;font-size:16px;line-height:1.15">${l.e}</p>`,
  C: l => { const [p, ...r] = l.n.split(' '), s = r.join(' '), fs = Math.min(190, 760 / s.length)
    return `<div class="fig abs" style="inset:0 0 340px"><svg class="abs" style="left:0;top:0" width="390" height="460" viewBox="0 0 390 460">${reticula(195, 280, 160, '#F1E9D8')}</svg>
    <div class="abs d" style="left:20px;top:52px;font-size:44px;line-height:.9;color:#F1E9D8">${p}</div><div class="big d" style="top:96px;font-size:${fs}px;transform:scaleY(${(180 / fs).toFixed(2)});color:#1C1A16">${s}</div>
    <div class="abs" style="left:38px;top:92px;width:314px;height:392px">${bon('C', l)}</div><div class="abs d" style="right:16px;top:52px;font-size:30px;line-height:1;background:#F1E9D8;padding:3px 9px">${l.e}</div></div><div class="stamp">ROUBADO</div>` },
}
const WINS = [['Clutch', 97, 'Kobe Bryant'], ['Drible', 96, 'Allen Iverson'], ['Arremesso', 95, 'Stephen Curry']]
const wins = top => `<div class="wins" style="top:${top}px">${WINS.map(w => `<div><b>${w[0]}</b><strong>${w[1]}</strong><small>de ${w[2]}</small></div>`).join('')}</div>`
const FRASE = 'Você existe para marcar pontos, e todo mundo na liga sabe disso.', PRECO = 'O preço: Rebote 57 e Defesa 62.'
const ARQ = {
  A: () => torcida(150, 170) + chao(470) + feixes + `<div class="abs heroi" style="left:52px;top:26px;width:286px;height:386px;z-index:4">${bon('A', EU)}</div>
    <div class="abs d placar" style="right:18px;top:26px;z-index:5;background:#0D0826;box-shadow:0 0 0 4px #3A2D80;padding:4px 14px 8px;text-align:center;font-size:66px;line-height:.86;color:#FFC24B"><span class="ov">80</span><div style="font:600 14px Archivo;color:#FFF3DC;margin-top:4px">Overall</div></div>
    <div class="abs palavra d" style="left:0;right:0;top:402px;z-index:6;background:#FF6A2B;color:#1B1446;text-align:center;font-size:83px;line-height:.94;padding:2px 0 8px;clip-path:polygon(0 7%,100% 0,100% 93%,0 100%)">PONTUADOR</div>
    <p class="abs" style="left:14px;right:14px;top:506px;z-index:6;text-align:center;font-weight:600;font-size:16px;line-height:1.3;background:#1B1446;padding:9px 12px">${FRASE}<br><span style="color:#FFC24B">${PRECO}</span></p>${wins(597)}<div class="dark"></div>`,
  B: () => `<div class="rays"></div><div class="persp heroi" style="left:60px;top:36px"><div style="transform:scale(1.13);transform-origin:50% 0">${card({ ...EU, r: 'PONTUADOR', top: 80 })}</div></div>
    <div class="abs selo d" style="right:22px;top:34px;z-index:9;background:#FFD12E;color:#17140f;font-size:23px;padding:7px 14px;rotate:9deg">Novato</div>
    <p class="abs" style="left:24px;right:24px;top:446px;text-align:center;font-weight:500;font-size:16px;line-height:1.35">${FRASE}<br><b style="color:#FFD12E">${PRECO}</b></p>${wins(556)}`,
  C: () => `<div class="fig abs" style="inset:0"><div class="paper" style="inset:0 0 300px"></div><svg class="abs" style="left:0;top:0" width="390" height="500" viewBox="0 0 390 500">${reticula(195, 250, 200, '#D3271C')}</svg>
    <div class="abs heroi" style="left:36px;top:2px;width:318px;height:430px;z-index:3">${bon('C', { ...EU })}</div><div class="abs d" style="left:16px;top:18px;font-size:112px;line-height:.76;z-index:2"><span class="ov">80</span><div style="font:800 15px Archivo;letter-spacing:0;text-transform:none;margin-top:10px;background:#F1E9D8;width:max-content;padding-right:6px">Overall</div></div>
    <div class="big d palavra" style="top:352px;font-size:84px;transform:scaleY(2.1);z-index:4;color:#1C1A16">PONTUADOR</div></div>
    <p class="abs" style="left:20px;right:20px;top:512px;z-index:6;color:#fff;font-weight:700;font-size:16px;line-height:1.3">${FRASE} ${PRECO}</p>${wins(594)}`,
}

/* ---------- comportamento ---------- */
const CORES = { A: ['#FF6A2B', '#FFC24B', '#FFF3DC', '#8F78FF'], B: ['#FFD12E', '#fff', '#FF4B2E', '#8ff5e4', '#ff9ecb'], C: ['#1C1A16', '#D3271C', '#1C1A16'] }
const KIND = { A: 'q', B: 'q', C: 'i' }, AMB = { A: ambA, B: ambB, C: ambC }
const tela = ph => $('.in', ph)
function home(ph, d) {
  tela(ph).innerHTML = HOME[d]() + `<button class="cta">Nova carreira</button>`
  $('.cta', ph).onclick = () => { playHome(ph, d) ; FXs.get(ph).burst(195, 745, 60, CORES[d], { k: KIND[d], v: 11, up: 6 }) }
}
function playHome(ph, d) {
  if (d === 'D') return homeD(ph); if (d === 'E') return homeE(ph)
  const h = $('.heroi', ph)
  if (d === 'A') { anim(h, [{ transform: 'translate(-150px,230px) rotate(-14deg)', easing: 'cubic-bezier(.15,.7,.3,1)' }, { transform: 'translate(8px,-14px) rotate(2deg)', offset: .75 }, { transform: 'none' }], { duration: 950 }); setTimeout(() => { FXs.get(ph).burst(300, 318, 46, CORES.A, { v: 8 }); treme(ph, 5) }, mov ? 720 : 0) }
  if (d === 'B') $$('.leque>.abs', ph).forEach((c, i) => anim(c, [{ transform: 'translate(0,480px) rotate(0) scale(.7)' }, { transform: getComputedStyle(c).transform }], { duration: 700, delay: i * 110, easing: 'cubic-bezier(.2,1.4,.4,1)' }))
  if (d === 'C') { anim(h, [{ transform: 'scale(1.7) rotate(-9deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.6,0,1,.6)' }); setTimeout(() => { treme(ph, 9); FXs.get(ph).burst(200, 330, 46, ['#1C1A16', '#F1E9D8'], { k: 'i', v: 12, s: 7 }) }, mov ? 290 : 0) }
}
function draft(ph, d, i = 0) {
  const l = LEG[i % LEG.length]; let sel = l.best, feito = false
  l.media = 69
  const fx = FXs.get(ph)
  tela(ph).innerHTML = `<div class="top" style="${'CE'.includes(d) ? 'color:#fff' : ''}"><span>Rodada 3 de 8</span><span class="dots">${Array.from({ length: 8 }, (_, k) => `<i class="${k < 3 ? 'on' : ''}"></i>`).join('')}</span></div>${DRAFT[d](l)}<div class="tiles">${SLOTS.map(([k, n]) => DONO[k] ? `<button class="t" disabled><span><b>${n}</b><small>Já é seu</small></span><strong>${DONO[k]}</strong></button>` : `<button class="t" data-k="${k}"><span><b>${n}</b><small>−${custo(l.a[k])} em ${NOME[fraca(l, k)].replace(' 3pt', '')}</small></span><strong>${l.a[k]}</strong></button>`).join('')}</div><button class="cta"></button>`
  const cta = $('.cta', ph), nome = $('.nome', ph)
  if (nome) nome.style.fontSize = Math.min(52, 640 / l.n.length) + 'px'
  const pinta = () => { $$('.t', ph).forEach(t => t.classList.toggle('sel', t.dataset.k === sel)); cta.textContent = feito ? 'Próxima lenda' : `Roubar ${NOME[sel]} ${l.a[sel]}` }
  $$('.t[data-k]', ph).forEach(t => t.onclick = () => { if (feito) return; sel = t.dataset.k; pinta(); const [x, y] = pos(t, ph); fx.burst(x, y, 9, CORES[d], { k: KIND[d], v: 4, s: 4 }) })
  cta.onclick = () => {
    if (feito) return draft(ph, d, i + 1)
    feito = true; const t = $('.sel', ph), [x, y] = pos(t, ph); cta.disabled = true
    fx.burst(x, y, 70, CORES[d], { k: KIND[d], v: 10, s: d === 'C' ? 6 : 7, up: 5 }); treme(ph)
    const alvo = ({ A: [195, 110], B: [337, 110], C: [195, 230], D: [195, 230], E: [330, 400] })[d]
    const v = document.createElement('strong'); v.textContent = l.a[sel]; v.className = 'd abs'; v.style.cssText = `left:${x - 30}px;top:${y - 34}px;font-size:64px;line-height:1;z-index:25;color:${d === 'E' ? '#C9082A' : '#FFD12E'};pointer-events:none`
    if (!'CD'.includes(d)) { tela(ph).append(v); const an = anim(v, [{ transform: 'none' }, { transform: `translate(${(alvo[0] - x) * .4}px,${(alvo[1] - y) * .7 - 40}px) scale(1.7)`, offset: .55 }, { transform: `translate(${alvo[0] - x}px,${alvo[1] - y}px) scale(.4)`, opacity: .4 }], { duration: 720, fill: 'forwards' }); const fim = () => { v.remove(); fx.burst(alvo[0], alvo[1], 40, CORES[d], { v: 7 }); const m = $('.mini b', ph); if (m) { conta(m, 78, 500); $$('.mini i', ph)[2].classList.add('on'); anim($('.mini', ph), [{ transform: 'scale(1.35) rotate(-6deg)' }, { transform: 'none' }], { duration: 420 }) } if (nome) { nome.textContent = 'ROUBADO'; anim($('.jumbo', ph), [{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 300 }) } }; an ? an.onfinish = fim : fim() }
    else if (d === 'D') riscaLenda(ph, fx)
    else { const s = $('.stamp', ph); s.style.opacity = 1; anim(s, [{ transform: 'scale(3.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 210, easing: 'cubic-bezier(.7,0,1,.5)' }); setTimeout(() => { treme(ph, 11); fx.burst(195, 240, 70, CORES.C, { k: 'i', v: 13, s: 7 }) }, mov ? 200 : 0) }
    $('b', t).nextElementSibling.textContent = 'Agora é seu'
    setTimeout(() => { cta.disabled = false; pinta() }, mov ? 900 : 0)
  }
  pinta(); entra(ph, d, l); if (mov && d === 'D') entraD(ph, fx); if (mov && d === 'E') entraE(ph, fx)
}
const pos = (el, ph) => { const a = el.getBoundingClientRect(), b = ph.getBoundingClientRect(), z = b.width / 390; return [(a.left + a.width / 2 - b.left) / z, (a.top + a.height / 2 - b.top) / z] }
function entra(ph, d, l) {
  if (!mov) return
  const fx = FXs.get(ph), fig = $('.fig', ph)
  if (d === 'A') {
    const nome = $('.nome', ph); let n = 0
    const iv = setInterval(() => { nome.textContent = LEG[++n % 4].n; if (n > 11 || !nome.isConnected) { clearInterval(iv); nome.textContent = l.n; for (let k = 0; k < 16; k++) fx.add({ x: R(10, 380), y: R(200, 330), s: R(16, 34), c: '#fff', k: 'f', d: .05 }) } }, 62)
    anim($('.dark', ph), [{ opacity: .86 }, { opacity: .86, offset: .8 }, { opacity: 0 }], { duration: 950 }); anim(fig, [{ transform: 'translateY(26px) scale(.94)' }, { transform: 'none' }], { duration: 420, delay: 760 }); anim($('.spot', ph), [{ opacity: 0 }, { opacity: 0, offset: .82 }, { opacity: 1, offset: .86 }, { opacity: .75 }], { duration: 950 })
  }
  if (d === 'B') { const v = $('.verso', ph); anim(fig, [{ transform: 'translateY(-420px) rotate(-20deg)' }, { transform: 'none' }], { duration: 480 }); anim($('.card', fig), [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0)' }], { duration: 560, delay: 460 }); anim(v, [{ opacity: 1, transform: 'rotateY(0)' }, { opacity: 1, transform: 'rotateY(89deg)', offset: .5 }, { opacity: 0, transform: 'rotateY(90deg)', offset: .51 }, { opacity: 0 }], { duration: 560, delay: 460 }); setTimeout(() => fx.burst(152, 230, 46, CORES.B, { v: 9 }), 780) }
  if (d === 'C') { anim(fig, [{ transform: 'translateY(-500px) rotate(-7deg)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.6,0,1,.7)' }); setTimeout(() => { treme(ph, 8); for (let k = 0; k < 40; k++) fx.add({ x: R(0, 390), y: R(440, 470), vx: R(-3, 3), vy: R(-2.5, .4), s: R(3, 10), c: '#F1E9D8', k: 'c', d: .02, o: .8 }) }, 330) }
}
function arq(ph, d) { tela(ph).innerHTML = ARQ[d]() + `<button class="cta">Ir para o Draft da NBA</button>`; $('.cta', ph).onclick = () => playArq(ph, d) }
function playArq(ph, d) {
  if (d === 'M') return arqM(ph); if (d === 'D') return arqD(ph); if (d === 'E') return arqE(ph)
  const fx = FXs.get(ph), h = $('.heroi', ph), p = $('.palavra', ph), ov = $('.ov', ph), T = mov ? 900 : 0
  $$('.wins div', ph).forEach((w, i) => { anim(w, [{ transform: 'translateY(90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: T + 500 + i * 170 }); setTimeout(() => fx.burst(70 + i * 125, 640, 12, CORES[d], { k: KIND[d], v: 5 }), T + 640 + i * 170) })
  conta(ov, 80, 900, T)
  if (d === 'A') { anim($('.dark', ph), [{ opacity: .93 }, { opacity: .93, offset: .75 }, { opacity: 0 }], { duration: 1100 }); anim(h, [{ transform: 'translateY(30px)' }, { transform: 'none' }], { duration: 600, delay: T }); anim(p, [{ transform: 'translateX(-420px) skewX(-20deg)' }, { transform: 'none' }], { duration: 420, delay: T + 150 }); setTimeout(() => { for (let k = 0; k < 110; k++) fx.add({ x: R(0, 390), y: R(-260, -8), vy: R(1.4, 3.6), vx: R(-.8, .8), s: R(5, 10), c: CORES.A[k % 4], r: R(0, 6), vr: R(-.14, .14), d: .0032, dr: .999 }); for (let k = 0; k < 18; k++) fx.add({ x: R(10, 380), y: R(150, 320), s: R(16, 34), c: '#fff', k: 'f', d: .045 }) }, T + 100) }
  if (d === 'B') { anim(h, [{ transform: 'scale(.25) rotateY(-900deg)' }, { transform: 'none' }], { duration: 1150 }); anim($('.selo', ph), [{ transform: 'scale(3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: T + 380, easing: 'cubic-bezier(.7,0,1,.6)' }); setTimeout(() => fx.burst(195, 230, 130, CORES.B, { v: 14, s: 8 }), T + 120) }
  if (d === 'C') { anim($('.fig', ph), [{ transform: 'scale(1.5) rotate(7deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: 420, easing: 'cubic-bezier(.7,0,1,.6)' }); anim(p, [{ transform: 'scaleY(.05)' }, { transform: 'scaleY(2.25)', offset: .7 }, { transform: 'scaleY(2.1)' }], { duration: 420, delay: T }); setTimeout(() => { treme(ph, 12); fx.burst(195, 250, 80, CORES.C, { k: 'i', v: 14, s: 8 }) }, mov ? 660 : 0) }
}


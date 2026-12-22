/* Mistura: base Noite de jogo (A), arquétipo em card (M) e prancheta a giz (G), tudo na paleta do ginásio */
PAL.M = PAL.G = PAL.A; AMB.M = AMB.A; AMB.G = AMB.D; CORES.M = CORES.A; KIND.M = 'q'; CORES.G = ['#FFF3DC', '#FF6A2B', '#7FE0D4']; KIND.G = 'c'
RASTRO.G = { k: 'c', c: ['#FFF3DC'], s: 6, d: .025 }; QUADRA.G = ['none', '#FFF3DC', 'none']
const chave = (d, i) => d !== 'M' ? d : i === 2 ? 'M' : i === 4 ? 'G' : 'A'
ARQ.M = () => torcida(150, 170) + chao(420) + feixes + `<div class="persp heroi" style="left:61px;top:30px"><div style="transform:scale(1.12);transform-origin:50% 0"><div class="card eM"><div class="art">${bon('A', EU)}</div><div class="plate"><b class="d">PONTUADOR</b><span class="ov d">80</span></div><div class="holo"></div></div></div></div>
  <p class="abs" style="left:14px;right:14px;top:432px;z-index:6;text-align:center;font-weight:600;font-size:16px;line-height:1.3;background:#1B1446;padding:8px 12px">${FRASE}<br><span style="color:#FFC24B">${PRECO}</span></p>${wins(528)}<button class="abs manda" type="button">Compartilhar card</button><div class="dark"></div>`
function arqM(ph) {
  const fx = FXs.get(ph), T = mov ? 1150 : 0, chuva = n => { for (let k = 0; k < n; k++) fx.add({ x: R(0, 390), y: R(-260, -8), vy: R(1.4, 3.6), vx: R(-.8, .8), s: R(5, 10), c: CORES.A[k % 4], r: R(0, 6), vr: R(-.14, .14), d: .0032, dr: .999 }) }
  $('.manda', ph).onclick = () => { anim($('.heroi', ph), [{ transform: 'rotateY(0)' }, { transform: 'rotateY(360deg)' }], { duration: 800 }); fx.burst(195, 230, 60, CORES.A, { v: 11 }) }
  anim($('.dark', ph), [{ opacity: .93 }, { opacity: .93, offset: .3 }, { opacity: 0 }], { duration: 1500 })
  anim($('.heroi', ph), [{ transform: 'translateY(300px) scale(.2) rotateY(-900deg)' }, { transform: 'none' }], { duration: 1250, delay: 200 })
  conta($('.ov', ph), 80, 900, T)
  $$('.wins div', ph).forEach((w, i) => { anim(w, [{ transform: 'translateY(90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: T + 450 + i * 170 }); if (mov) setTimeout(() => fx.burst(70 + i * 125, 576, 12, CORES.A, { v: 5 }), T + 600 + i * 170) })
  if (mov) setTimeout(() => { treme(ph, 6); fx.burst(195, 230, 90, CORES.A, { v: 13, s: 8 }); chuva(70); for (let k = 0; k < 18; k++) fx.add({ x: R(10, 380), y: R(150, 320), s: R(16, 34), c: '#fff', k: 'f', d: .045 }) }, T)
}
const lousa = () => chao(250) + `<svg class="abs" style="left:0;top:164px;z-index:2" width="390" height="484"><defs><filter id="poGiz" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter></defs>
  <rect x="3" y="2" width="384" height="480" rx="14" fill="#C67E3C"/><rect x="3" y="2" width="384" height="480" rx="14" fill="none" stroke="#8F5524" stroke-width="3"/><rect x="13" y="14" width="364" height="456" rx="5" fill="#241A5E"/>
  <g fill="#FFF3DC" opacity=".05"><ellipse cx="110" cy="330" rx="110" ry="34" transform="rotate(-24 110 330)"/><ellipse cx="270" cy="400" rx="120" ry="26" transform="rotate(-14 270 400)"/><ellipse cx="290" cy="120" rx="80" ry="24" transform="rotate(-30 290 120)"/></g></svg>`

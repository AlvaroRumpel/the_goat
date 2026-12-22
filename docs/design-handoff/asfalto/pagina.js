/* ---------- página: por direção (6 telas) ou por tela (5 direções) ---------- */
const DIRS = [
  ['M', 'mistura', 'A mistura', 'O ginásio da Noite de jogo é a casa de tudo. No arquétipo, você vira um card brilhante para compartilhar. Na Jogada, o desenho vira giz na lousa do técnico. As cores são as mesmas do começo ao fim.'],
  ['A', 'ginasio', 'Noite de jogo', 'A apresentação do elenco num ginásio lotado. A luz apaga, o telão sorteia o nome e o holofote acende na lenda. Flashes na torcida, confete e madeira da quadra.'],
  ['B', 'card', 'Card de coleção', 'Cada lenda é um card com o desenho da década dela. Você rouba atributos para montar o seu, e o arquétipo é o seu card de novato, brilhante e bom de compartilhar.'],
  ['C', 'cartaz', 'Cartaz de quadra', 'O jornal vira cartaz de rua, colado na parede da quadra. Mantém o papel, o preto e o vermelho, com figuras enormes em retícula, carimbo e tinta que espirra.'],
  ['D', 'asfalto', 'Asfalto', 'A opção escura. Quadra de rua à noite, um poste aceso e o jogo desenhado a giz no chão. As lendas se desenham na sua frente, os nomes saem no spray e o pó de giz sobe a cada roubo.'],
  ['E', 'final', 'Final na TV', 'A opção com azul, vermelho e branco. Parece a transmissão de uma final: vinheta passando na tela, placa com o nome da lenda, placar inclinado e confete nas cores do jogo.'],
]
const TELAS = [['inicio', 'Início'], ['lenda', 'Lenda do draft'], ['arquetipo', 'Arquétipo'], ['arremesso', 'Arremesso'], ['jogada', 'Jogada'], ['muralha', 'Muralha']]
const MONTA = [home, draft, arq, arremesso, jogada, muralha]
const TOCA = [playHome, (ph, d) => draft(ph, d), playArq, ...[arremesso, jogada, muralha].map(f => (ph, d) => { FXs.get(ph).tick = null; f(ph, d, true) })]
$('#navd').innerHTML = DIRS.map(d => `<a href="#${d[1]}">${d[2]}</a>`).join('')
$('#navt').innerHTML = TELAS.map(t => `<a href="#tela-${t[0]}">${t[1]}</a>`).join('')
const fig = (d0, i, leg, d = chave(d0, i)) => `<figure><div class="ph ${{ M: 'a m', G: 'a g' }[d] || d.toLowerCase()}" data-d="${d}" data-i="${i}"><div class="in"></div><canvas aria-hidden="true"></canvas></div><figcaption><span>${leg}</span><button type="button">Ver de novo</button></figcaption></figure>`
let olho
function abre(rola) {
  const id = location.hash.slice(1) || 'mistura', tl = TELAS.findIndex(t => 'tela-' + t[0] === id), dr = DIRS.find(d => d[1] === id) || DIRS[0]
  olho?.disconnect(); for (const f of FXs.values()) f.liga(false); FXs.clear()
  $('#main').innerHTML = tl >= 0
    ? `<section class="dir cmp"><div class="txt"><h2>${TELAS[tl][1]}</h2><p>A mesma tela em cada direção. Deslize para o lado para ver todas.</p></div><div class="row" tabindex="0" aria-label="${TELAS[tl][1]}">${DIRS.filter(d => d[0] !== 'M' || tl === 2 || tl === 4).map(d => fig(d[0], tl, d[2])).join('')}</div></section>`
    : `<section class="dir d${dr[0]}"><div class="txt"><h2>${dr[2]}</h2><p>${dr[3]}</p></div>${[[0, 1, 2], [3, 4, 5]].map((g, k) => `<h3>${k ? 'Minigames' : 'Começo da carreira'}</h3><div class="row" tabindex="0" aria-label="${k ? 'Minigames' : 'Começo da carreira'}">${g.map(i => fig(dr[0], i, TELAS[i][1])).join('')}</div>`).join('')}</section>`
  $$('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + (tl >= 0 ? id : dr[1])))
  const visto = new WeakSet()
  olho = new IntersectionObserver(es => es.forEach(e => { const f = FXs.get(e.target); if (!f) return; f.liga(e.isIntersecting); if (e.intersectionRatio > .45 && !visto.has(e.target)) { visto.add(e.target); TOCA[e.target.dataset.i](e.target, e.target.dataset.d) } }), { threshold: [0, .5] })
  $$('.ph').forEach(ph => {
    const { d } = ph.dataset, i = +ph.dataset.i; new FX(ph, AMB[d])
    if (i < 3) ph.onpointermove = e => { const b = ph.getBoundingClientRect(); $$('.card', ph).forEach(c => { c.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 26 + 'deg'); c.style.setProperty('--rx', ((e.clientY - b.top) / b.height - .4) * -14 + 'deg') }) }
    const m = mov; mov = false; MONTA[i](ph, d); mov = m
    $('figcaption button', ph.parentNode).onclick = () => TOCA[i](ph, d); olho.observe(ph)
  })
  zoom(); if (rola) $('#main').scrollIntoView()
}
const zoom = () => $$('.ph').forEach(p => { p.style.zoom = Math.min(1, (innerWidth - 40) / 390) })
addEventListener('resize', zoom); addEventListener('hashchange', () => abre(true))
document.documentElement.classList.add('mov')
$('#motion').onclick = e => { mov = !mov; document.documentElement.classList.toggle('mov', mov); e.target.setAttribute('aria-pressed', mov); e.target.textContent = mov ? 'Movimento ligado' : 'Movimento desligado' }
abre(); loop()

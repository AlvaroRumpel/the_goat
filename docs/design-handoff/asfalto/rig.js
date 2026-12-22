// Boneco articulado: pose = atributo mais forte, uniforme = década. Sem retrato de ninguém.
const Rig = (() => {
  let uid = 0
  const f = n => n.toFixed(1)
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  // cápsula afinada entre dois pontos
  function cap(a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1
    const an = Math.atan2(dy, dx), th = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / d)))
    const p = (c, r, t) => `${f(c[0] + r * Math.cos(t))} ${f(c[1] + r * Math.sin(t))}`
    return `M${p(a, ra, an + th)}L${p(b, rb, an + th)}A${rb} ${rb} 0 ${th > Math.PI / 2 ? 1 : 0} 0 ${p(b, rb, an - th)}L${p(a, ra, an - th)}A${ra} ${ra} 0 ${th < Math.PI / 2 ? 1 : 0} 0 ${p(a, ra, an + th)}Z`
  }
  const POSES = {
    finishing: { head: [214, 128], tilt: 8, neck: [205, 160], s1: [180, 178], s2: [228, 172], h1: [172, 292], h2: [206, 290],
      far: { e: [268, 122], w: [292, 58] }, near: { e: [138, 214], w: [96, 186] },
      lf: { k: [270, 318], a: [236, 386], t: 62 }, ln: { k: [140, 368], a: [82, 418], t: 118 }, ball: [306, 36], hold: 'far' },
    handles: { head: [236, 132], tilt: 14, neck: [220, 162], s1: [186, 182], s2: [238, 184], h1: [150, 292], h2: [188, 296],
      far: { e: [286, 222], w: [322, 176] }, near: { e: [206, 252], w: [262, 292] },
      lf: { k: [262, 346], a: [272, 448], t: 4 }, ln: { k: [104, 366], a: [48, 444], t: 24 }, ball: [292, 348], hold: 'near' },
    three: { head: [200, 118], tilt: -4, neck: [194, 152], s1: [174, 172], s2: [216, 168], h1: [172, 292], h2: [204, 292],
      far: { e: [262, 142], w: [246, 78] }, near: { e: [226, 128], w: [234, 62] },
      lf: { k: [222, 372], a: [196, 452], t: 58 }, ln: { k: [184, 380], a: [150, 456], t: 66 }, ball: [252, 28], hold: 'near' },
    hook: { head: [192, 132], tilt: -8, neck: [196, 162], s1: [178, 182], s2: [220, 170], h1: [182, 296], h2: [212, 292],
      far: { e: [250, 104], w: [246, 34] }, near: { e: [130, 206], w: [92, 170] },
      lf: { k: [274, 330], a: [250, 404], t: 50 }, ln: { k: [186, 382], a: [168, 470], t: 60 }, ball: [238, 2], hold: 'far' },
    defense: { head: [204, 134], tilt: 0, neck: [202, 164], s1: [172, 182], s2: [234, 180], h1: [182, 296], h2: [222, 296],
      far: { e: [282, 126], w: [306, 58] }, near: { e: [134, 122], w: [120, 50] },
      lf: { k: [258, 374], a: [296, 444], t: 40 }, ln: { k: [156, 376], a: [104, 438], t: 130 }, ball: [330, 26], hold: null },
    guarda: { head: [204, 146], tilt: 0, neck: [202, 172], s1: [168, 190], s2: [238, 190], h1: [180, 300], h2: [224, 300],
      far: { e: [300, 214], w: [352, 172] }, near: { e: [106, 214], w: [54, 172] },
      lf: { k: [292, 372], a: [286, 462], t: 10 }, ln: { k: [112, 372], a: [118, 462], t: 170 }, ball: [0, 0], hold: null },
  }
  const ERA = {
    '60s': { len: .3, bag: 1, hair: 'curto', sock: .34 }, '70s': { len: .26, bag: 1, hair: 'afro', sock: .62, band: 0 },
    '80s': { len: .3, bag: 1.02, hair: 'curto', sock: .4 }, '2000s': { len: .92, bag: 1.4, hair: 'tranca', sock: .22, band: 1 },
    '2010s': { len: .8, bag: 1.16, hair: 'curto', sock: .3, sleeve: 1 },
  }
  // pal: pele, camisa, calcao, tenis, faixa, bola, cabelo — cada um [luz, sombra]; detalhe
  function draw({ pose, era, num, pal, bulk = 1, light = [-5, -4], ballOn = true, cls = '', costas = false }) {
    const P = POSES[pose], E = ERA[era], id = 'r' + (++uid); let n = 0
    const tone = (d, c, l = light) => {
      if (pal.risco) return `<path class="rk" d="${d}" fill="${c[0]}" stroke="${pal.risco}" stroke-width="4.5" stroke-linejoin="round" pathLength="1"/>`
      const k = id + 'c' + (++n)
      return `<clipPath id="${k}"><path d="${d}"/></clipPath><path d="${d}" fill="${c[1]}"/><g clip-path="url(#${k})"><path d="${d}" fill="${c[0]}" transform="translate(${l[0]} ${l[1]})"/></g>`
    }
    const R = r => r * bulk
    const arm = (s, a, isNear) => {
      const sl = E.sleeve && isNear
      const hand = lerp(a.e, a.w, 1.1)
      return tone(cap(s, a.e, R(17), R(12)), pal.pele) + tone(cap(a.e, a.w, R(13), R(7.5)), sl ? pal.faixa : pal.pele) +
        tone(cap(lerp(a.e, a.w, .98), hand, R(9), R(8)), pal.pele) + tone(cap(a.w, lerp(a.e, a.w, 1.26), R(6), R(4)), pal.pele) +
        (sl ? '' : `<path d="${cap(lerp(a.e, a.w, .84), lerp(a.e, a.w, .94), R(9), R(8.4))}" fill="${pal.faixa[0]}"/>`)
    }
    const leg = (h, l) => {
      const sh = `M-13 -12C-17 -2 -17 8 -14 12L34 12C41 11 40 3 33 0C24 -3 15 -8 11 -15Z`
      const sockTop = lerp(l.a, l.k, E.sock)
      return tone(cap(h, l.k, R(27), R(17)), pal.pele) + tone(cap(l.k, lerp(l.k, l.a, .45), R(17), R(16)), pal.pele) + tone(cap(lerp(l.k, l.a, .4), l.a, R(16.4), R(9)), pal.pele) +
        tone(cap(sockTop, l.a, R(9 + 7.4 * E.sock * 1.5), R(10)), pal.meia) +
        `<g transform="translate(${l.a[0]} ${l.a[1]}) rotate(${l.t > 90 ? l.t - 180 : l.t}) scale(${l.t > 90 ? -1.08 : 1.08} 1.08)">${tone(sh, pal.tenis)}<path d="M-14 9H37" stroke="${pal.det}" stroke-width="4"/></g>`
    }
    const shorts = (h, l) => {
      const end = lerp(h, l.k, E.len), a = Math.atan2(end[1] - h[1], end[0] - h[0]), w = 28 * E.bag * bulk
      const q = (c, r, s) => [c[0] + Math.cos(a + s * Math.PI / 2) * r, c[1] + Math.sin(a + s * Math.PI / 2) * r]
      const p1 = q(h, 27 * bulk, 1), p2 = q(end, w, 1), p3 = q(end, w, -1), p4 = q(h, 27 * bulk, -1)
      const d = `M${p1.map(f)}L${p2.map(f)}L${p3.map(f)}L${p4.map(f)}A${27 * bulk} ${27 * bulk} 0 0 0 ${p1.map(f)}Z`
      const hem1 = lerp(p2, p1, .1), hem2 = lerp(p3, p4, .1)
      return tone(d, pal.calcao) + `<path d="M${hem1.map(f)}L${hem2.map(f)}" stroke="${pal.det}" stroke-width="4.5"/>`
    }
    const { s1, s2, h1, h2, neck } = P
    const torso = `M${s1[0] - 10} ${s1[1] - 8}Q${neck[0]} ${neck[1] + 12} ${s2[0] + 10} ${s2[1] - 8}Q${s2[0] + 16 * bulk} ${s2[1] + 36} ${h2[0] + 27 * bulk} ${h2[1] + 6}L${h1[0] - 27 * bulk} ${h1[1] + 6}Q${s1[0] - 20 * bulk} ${s1[1] + 46} ${s1[0] - 10} ${s1[1] - 8}Z`
    const mid = lerp(lerp(s1, s2, .5), lerp(h1, h2, .5), .47)
    const lean = Math.atan2((h1[0] + h2[0] - s1[0] - s2[0]) / 2, (h1[1] + h2[1] - s1[1] - s2[1]) / 2) * -57.3
    const skull = 'M-22 -4C-24 -32 16 -37 21 -12L25 1C26 4 21 5 20 6L20 14C18 24 8 27 -1 23C-10 20 -19 12 -22 -4Z'
    const hair = { curto: `<path d="M-23 0C-28 -38 18 -44 22 -13C10 -20 -2 -18 -8 -10C-9 -3 -14 3 -23 0Z" fill="${pal.cabelo}" stroke="${pal.risco || 'none'}" stroke-width="4"/>`,
      afro: `<path d="M-30 8C-48 -10 -38 -48 -6 -50C24 -52 40 -26 22 -12C12 -18 0 -16 -7 -8C-8 2 -18 14 -30 8Z" fill="${pal.cabelo}" stroke="${pal.risco || 'none'}" stroke-width="4"/>`,
      tranca: `<path d="M-23 2C-29 -38 18 -43 22 -13C8 -20 -4 -17 -9 -7C-10 0 -16 6 -23 2Z" fill="${pal.cabelo}" stroke="${pal.risco || 'none'}" stroke-width="4"/><path d="M-22 -4C-34 4 -36 16 -34 27M-19 2C-28 10 -29 20 -27 31M-14 4C-22 14 -21 23 -20 33" stroke="${pal.risco || pal.cabelo}" stroke-width="6.5" stroke-linecap="round" fill="none"/>` }[E.hair]
    const band = E.band ? `<path d="M-25 -12C-8 -21 8 -22 23 -14L24 -5C8 -13 -8 -11 -25 -2Z" fill="${pal.faixa[0]}"/>` : ''
    const b = P.ball, ball = ballOn ? `<g class="bola" transform="translate(${b[0]} ${b[1]})">${Rig.ball(27, pal.bola)}</g>` : ''
    return `<g class="${cls}">${P.hold === 'far' || !P.hold ? ball : ''}<g class="braco-l">${arm(s2, P.far, false)}</g>${leg(h2, P.lf)}${shorts(h2, P.lf)}` +
      `${tone(cap(neck, P.head, R(13), 13), pal.pele)}${tone(torso, pal.camisa)}` +
      `<path d="M${neck[0] - 15} ${neck[1] + 3}Q${neck[0] + 2} ${neck[1] + 30} ${neck[0] + 19} ${neck[1] + 1}" fill="${pal.pele[1]}" stroke="${pal.det}" stroke-width="4"/>` +
      `${leg(h1, P.ln)}${shorts(h1, P.ln)}<path d="M${h1[0] - 27 * bulk} ${h1[1] + 2}L${h2[0] + 27 * bulk} ${h2[1] + 2}" stroke="${pal.det}" stroke-width="6"/>` +
      `<text x="${f(mid[0])}" y="${f(mid[1] + 17)}" transform="rotate(${f(lean)} ${f(mid[0])} ${f(mid[1])})" text-anchor="middle" class="num" fill="${pal.det}">${num}</text>` +
      `<g transform="translate(${P.head[0]} ${P.head[1]}) rotate(${P.tilt}) scale(1.06)">${costas ? `<path d="M-22 2C-27 -38 27 -38 22 2C22 18 12 25 0 25C-12 25 -22 18 -22 2Z" fill="${pal.cabelo}" stroke="${pal.risco || 'none'}" stroke-width="4.5"/>` : E.hair === 'afro' ? hair + tone(skull, pal.pele) + `<path d="M-24 0C-30 -36 14 -42 21 -14C8 -20 -4 -16 -9 -8C-10 0 -16 6 -24 0Z" fill="${pal.cabelo}" stroke="${pal.risco || 'none'}" stroke-width="4"/>` : tone(skull, pal.pele) + hair}${band}${costas ? '' : `<path d="M-6 0C-11 -4 -12 6 -6 7" fill="none" stroke="${pal.risco || pal.pele[1]}" stroke-width="3"/>`}</g>` +
      `${P.hold === 'near' ? ball : ''}<g class="braco-p">${arm(s1, P.near, true)}</g></g>`
  }
  const ball = (r, c) => { const k = 'b' + (++uid); return `<clipPath id="${k}"><circle r="${r}"/></clipPath><circle r="${r}" fill="${c[1]}"/><g clip-path="url(#${k})"><circle r="${r}" fill="${c[0]}" cx="${-r * .16}" cy="${-r * .16}"/><g fill="none" stroke="${c[2]}" stroke-width="${r * .09}"><path d="M${-r} 0H${r}M0 ${-r}V${r}"/><circle cx="${-r * 1.25}" r="${r * .85}"/><circle cx="${r * 1.25}" r="${r * .85}"/></g></g>` }
  return { draw, ball }
})()

import { expect, test } from 'vitest'
import { globSync, readFileSync } from 'node:fs'
import { PLAYERS } from '../src/data/players'
import pt from '../src/data/i18n/pt.json'
import en from '../src/data/i18n/en.json'

const ler = (f: string) => readFileSync(f, 'utf8')
const tokens = ler('src/styles/tokens.css')
const bloco = (seletor: string) => {
  const i = tokens.indexOf(seletor)
  return Object.fromEntries([...tokens.slice(i, tokens.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]))
}
const cor = bloco(':root {')
const giz = bloco('.on-chalk')

function luz(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contraste(a = '#000000', b = '#000000') {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const PARES: [string, string, number][] = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'surface-2', 4.5],
  ['text-dim', 'bg', 4.5], ['text-dim', 'surface', 4.5], ['text-dim', 'surface-2', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'surface', 4.5], ['accent-soft', 'surface-2', 4.5],
  ['rival', 'bg', 4.5], ['on-accent', 'accent', 4.5], ['on-accent', 'text', 4.5],
  ['line', 'bg', 3], ['line', 'surface', 3],
]
test.each(PARES)('%s sobre %s passa de %d', (a, b, min) => {
  expect(contraste(cor[a], cor[b])).toBeGreaterThanOrEqual(min)
})

test.each([['text', 4.5], ['text-dim', 4.5], ['accent', 4.5], ['accent-soft', 4.5]] as const)('%s dentro da peça de giz passa de %d', (a, min) => {
  expect(contraste(giz[a], giz.bg)).toBeGreaterThanOrEqual(min)
})

test('letra comum se lê sob a luz inteira do GOAT, na tela e no cartão', () => {
  const tela = Number(ler('src/styles/asfalto.css').match(/\.verdict-screen::before[^}]*var\(--lamp\) (\d+)%/)![1]) / 100
  const cartao = Number(ler('src/ui/share.ts').match(/globalAlpha = goat \? ([\d.]+)/)![1])
  const hex = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16)
  const pico = (a: number) => '#' + [1, 3, 5].map(i => Math.round(hex(cor.lamp, i) * a + hex(cor.bg, i) * (1 - a)).toString(16).padStart(2, '0')).join('')
  for (const a of [tela, cartao]) expect(contraste(cor.text, pico(a))).toBeGreaterThanOrEqual(4.5)
  // o cinza e o laranja-claro não passam ali: viram a cor da letra comum
  expect(ler('src/styles/asfalto.css')).toMatch(/\.verdict-screen--goat \{ --text-dim: var\(--text\); --accent-soft: var\(--text\); \}/)
  expect(ler('src/ui/share.ts')).toContain('const DIM = goat ? TEXT : token(\'--text-dim\')')
})

test('o spray tem todas as letras dos títulos', () => {
  const url = ler('src/styles/base.css').match(/family=Rubik\+Spray\+Paint&text=([^&']+)/)
  const letras = new Set(decodeURIComponent(url?.[1] ?? ''))
  const titulos = [
    ...PLAYERS.map(p => p.name),
    ...[pt, en].flatMap(d => Object.entries(d)
      .filter(([k]) => /^(home\.title|archetype\.name\.|result\.headline\.|tier\.|slot\.|nbadraft\.pickOrd|setup\.modeTitle|run\.|retire\.title|mg\.title\.|duel\.title\.|mg\.ft\.title)/.test(k))
      .map(([, v]) => v)),
  ].join('').replace(/🐐|\{n\}/gu, '').toUpperCase()
  expect([...new Set(titulos)].filter(c => !letras.has(c))).toEqual([])
})

const arquivos = [...globSync('src/**/*.{css,tsx,ts}'), ...globSync('*.html'), ...globSync('en/*.html')].map(f => f.replaceAll('\\', '/'))

test('cores e letras do tema antigo não voltam', () => {
  const antiga = /(?<![\w-])--(paper|ink|red|on-red|on-ink|accent-warm|rule|track|dim|body-dim|sans|black|mono)\b[\w-]*|Archivo|IBM Plex/
  expect(arquivos.filter(f => antiga.test(ler(f)))).toEqual([])
})

test('cor só mora em tokens.css, no boneco e no cartão', () => {
  const dono = /^src\/(styles\/tokens\.css|ui\/share\.ts|ui\/figure\/)/
  const soltas = arquivos.filter(f => !dono.test(f)).flatMap(f =>
    ler(f).replace(/var\(--[\w-]+, #[0-9A-Fa-f]{6}\)|theme-color" content="#1C1E22"/g, '')
      .match(/(?<![&\w])#[0-9A-Fa-f]{6}\b/g)?.map(c => `${f} ${c}`) ?? [])
  expect(soltas).toEqual([])
})

test('nada do jornal vermelho no que sai do jogo', () => {
  const ruins = globSync(['public/*.{svg,webmanifest}', 'scripts/gen-*.mjs', '*.html']).filter(f => /#(A8231C|F6F0E4|EDE6D6|1C1A16)/i.test(ler(f)))
  expect(ruins).toEqual([])
})

// O fundo da peça de giz vem de .on-chalk; outra classe no mesmo elemento não pode cobri-lo
// com uma cor que o giz não inverte (texto escuro no escuro).
test('peça de giz não perde o fundo claro para outra classe', () => {
  const css = ler('src/styles/base.css') + ler('src/styles/asfalto.css')
  const inverte = Object.keys(giz)
  const ruins = globSync('src/**/*.tsx').flatMap(f => [...ler(f).matchAll(/['"]([\w -]*\bon-chalk\b[\w -]*)['"]/g)]
    .flatMap(m => m[1].split(' ').filter(c => c !== 'on-chalk'))
    .filter(c => [...css.matchAll(new RegExp(`(?:^|\\n)\\.${c} \\{([^}]*)\\}`, 'g'))]
      .some(r => [...r[1].matchAll(/background(?:-color)?: var\(--([\w-]+)\)/g)].some(v => !inverte.includes(v[1]))))
    .map(c => `${f} .${c}`))
  expect(ruins).toEqual([])
})

test('o anel de foco não muda de cor dentro da peça de giz', () => {
  const regra = ler('src/styles/base.css').match(/\n:focus-visible \{[^}]*var\(--([\w-]+)\)/)![1]
  expect(Object.keys(giz)).not.toContain(regra)
  expect(contraste(cor[regra], cor.bg)).toBeGreaterThanOrEqual(3)
})

test('título em spray com texto traduzido não tem tamanho fixo grande (sai da tela em 360px)', () => {
  const fixos = globSync('src/ui/**/*.tsx').flatMap(f => [...ler(f).matchAll(/headline--red[^>]*fontSize: (\d+)[^>]*>\{t\(/g)].filter(m => +m[1] > 40).map(m => `${f} ${m[1]}`))
  expect(fixos).toEqual([])
})

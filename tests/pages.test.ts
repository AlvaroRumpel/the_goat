import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const ORIGIN = 'https://thegoatgame.app'

export function readPage(file: string): string {
  return readFileSync(resolve(file), 'utf8')
}

// [pt-file, canonical-path, en-alternate-path]
const PT_PAGES: Array<[string, string, string]> = [
  ['como-jogar.html', '/como-jogar', '/en/how-to-play'],
  ['sobre.html', '/sobre', '/en/about'],
  ['privacidade.html', '/privacidade', '/en/privacy'],
  ['termos.html', '/termos', '/en/terms'],
  ['guia-draft.html', '/guia-draft', '/en/draft-guide'],
  ['guia-atributos.html', '/guia-atributos', '/en/attributes-guide'],
  ['guia-modos.html', '/guia-modos', '/en/game-modes'],
  ['guia-veredito.html', '/guia-veredito', '/en/goat-verdict'],
]

describe('páginas estáticas PT', () => {
  it.each(PT_PAGES)('%s existe com canonical e hreflang', (file, path, enPath) => {
    expect(existsSync(resolve(file))).toBe(true)
    const html = readPage(file)
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}${path}" />`)
    expect(html).toContain(`hreflang="pt-BR" href="${ORIGIN}${path}"`)
    expect(html).toContain(`hreflang="en" href="${ORIGIN}${enPath}"`)
    expect(html).toContain('lang="pt"')
    expect(html).toContain('<meta name="description"')
    expect(html).toContain('href="/"') // link de volta pro jogo
  })

  it('como-jogar tem conteúdo de verdade (>500 palavras)', () => {
    const text = readPage('como-jogar.html').replace(/<[^>]+>/g, ' ')
    expect(text.split(/\s+/).filter(Boolean).length).toBeGreaterThan(500)
  })
})

const EN_PAGES: Array<[string, string, string]> = [
  ['en/how-to-play.html', '/en/how-to-play', '/como-jogar'],
  ['en/about.html', '/en/about', '/sobre'],
  ['en/privacy.html', '/en/privacy', '/privacidade'],
  ['en/terms.html', '/en/terms', '/termos'],
  ['en/draft-guide.html', '/en/draft-guide', '/guia-draft'],
  ['en/attributes-guide.html', '/en/attributes-guide', '/guia-atributos'],
  ['en/game-modes.html', '/en/game-modes', '/guia-modos'],
  ['en/goat-verdict.html', '/en/goat-verdict', '/guia-veredito'],
]

describe('privacidade e duelo', () => {
  it.each([['privacidade.html', /duelo/i, /fora do Brasil/], ['en/privacy.html', /duel/i, /outside Brazil/]])('%s conta o que o duelo guarda, onde e por quanto tempo', (file, duel, where) => {
    const html = readPage(file)
    expect(html).toMatch(/sem os textos das telas do duelo|leaves out the text on duel screens/)
    expect(html).toMatch(/quantas vezes uma posse foi refeita|how many times a possession was redone/)
    for (const x of [duel, where, /Cloudflare/, /\b7\b/, /\b30\b/]) expect(html).toMatch(x)
    // o que valia antes de existir servidor
    expect(html).not.toMatch(/Nós não mantemos dados pessoais seus em servidor próprio|We keep no personal data of yours|save salvo apenas no seu navegador|save stored only in your browser|nem formulário|login, or forms/)
  })
})

describe('páginas estáticas EN', () => {
  it.each(EN_PAGES)('%s existe com canonical e hreflang cruzado', (file, path, ptPath) => {
    expect(existsSync(resolve(file))).toBe(true)
    const html = readPage(file)
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}${path}" />`)
    expect(html).toContain(`hreflang="en" href="${ORIGIN}${path}"`)
    expect(html).toContain(`hreflang="pt-BR" href="${ORIGIN}${ptPath}"`)
    expect(html).toContain('lang="en"')
    expect(html).toContain('<meta name="description"')
    expect(html).toContain('href="/?lang=en"') // link de volta pro jogo em EN
  })
})

describe('sitemap e robots', () => {
  const ALL_PATHS = ['/', ...PT_PAGES.map(p => p[1]), ...EN_PAGES.map(p => p[1])]

  it('sitemap.xml lista exatamente as 17 URLs canônicas', () => {
    const xml = readPage('public/sitemap.xml')
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
    expect(locs.sort()).toEqual(ALL_PATHS.map(p => ORIGIN + p).sort())
  })

  it('robots.txt libera tudo e aponta o sitemap', () => {
    const txt = readPage('public/robots.txt')
    expect(txt).toContain('Allow: /')
    expect(txt).toMatch(/^Disallow: \/lab\.html$/m)
    expect(txt).toMatch(/^Disallow: \/lab$/m)
    expect(txt).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`)
  })
})

describe('ícones e prévia do link', () => {
  const pages = ['index.html', '404.html', ...PT_PAGES.map(p => p[0]), ...EN_PAGES.map(p => p[0])]
  it.each(pages)('%s: todo ícone e prévia citado existe, com o do iPhone', file => {
    const html = readPage(file)
    expect(html).toContain('<link rel="apple-touch-icon" href="/icon-192.png" />')
    const assets = [...html.matchAll(/(?:rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="|content="https:\/\/thegoatgame\.app)(\/[^"]+\.(?:png|svg|webmanifest))"/g)].map(m => m[1])
    for (const a of assets) expect(existsSync(resolve('public' + a)), a).toBe(true)
  })

  it.each(EN_PAGES.map(p => p[0]))('%s usa a prévia em inglês', file => {
    expect(readPage(file)).toContain(`content="${ORIGIN}/og-image-en.png"`)
    expect(readPage(file)).not.toContain('/og-image.png')
  })

  it('manifest tem ícone com margem para o Android e favicon.ico existe', () => {
    const icons: Array<{ src: string; purpose?: string }> = JSON.parse(readPage('public/manifest.webmanifest')).icons
    expect(icons.some(i => i.purpose === 'maskable')).toBe(true)
    for (const i of icons) expect(existsSync(resolve('public' + i.src))).toBe(true)
    expect([...readFileSync(resolve('public/favicon.ico')).subarray(0, 6)]).toEqual([0, 0, 1, 0, 2, 0])
  })
})

describe('termos de uso', () => {
  it.each([...PT_PAGES, ...EN_PAGES].map(p => p[0]))('%s leva à privacidade e aos termos', file => {
    const en = file.startsWith('en/'), html = readPage(file)
    if (!/priva/.test(file)) expect(html).toContain(`href="${en ? '/en/privacy' : '/privacidade'}"`)
    if (!/term/.test(file)) expect(html).toContain(`href="${en ? '/en/terms' : '/termos'}"`)
  })
})

describe('duelo nos guias', () => {
  it.each([
    ['index.html', '/guia-modos#duelo', 'guia-modos.html'], ['como-jogar.html', '/guia-modos#duelo', 'guia-modos.html'], ['sobre.html', '/guia-modos#duelo', 'guia-modos.html'],
    ['en/how-to-play.html', '/en/game-modes#duel', 'en/game-modes.html'], ['en/about.html', '/en/game-modes#duel', 'en/game-modes.html'],
  ])('%s leva à seção do duelo, que existe', (file, link, target) => {
    expect(readPage(file)).toContain(`href="${link}"`)
    expect(readPage(target)).toContain(`<h2 id="${link.split('#')[1]}">`)
  })
})

describe('CTA de bloco nas páginas de guia', () => {
  it('guia PT e EN têm CTA de bloco', () => {
    expect(readPage('como-jogar.html')).toContain('class="page-cta"')
    expect(readPage('en/how-to-play.html')).toContain('class="page-cta"')
  })
})

describe('ad slots nas páginas estáticas', () => {
  const PAGES = ['como-jogar.html', 'sobre.html', 'privacidade.html', 'en/how-to-play.html', 'en/about.html', 'en/privacy.html']
  it.each(PAGES)('%s tem div de ad slot', file => {
    expect(readPage(file)).toContain('class="ad-slot" data-slot="page"')
  })
})

describe('AdSense (verificação do site)', () => {
  const ALL_HTML = ['index.html', 'como-jogar.html', 'sobre.html', 'privacidade.html', 'en/how-to-play.html', 'en/about.html', 'en/privacy.html']
  it.each(ALL_HTML)('%s carrega o script adsbygoogle com o pub id', file => {
    expect(readPage(file)).toContain('adsbygoogle.js?client=ca-pub-3920668331202711')
  })
  it('ads.txt declara o publisher', () => {
    expect(readPage('public/ads.txt')).toContain('google.com, pub-3920668331202711, DIRECT, f08c47fec0942fa0')
  })
})

describe('indexação', () => {
  it('404.html existe com noindex (Pages só devolve 404 real se ele existir)', () => {
    expect(readPage('404.html')).toContain('<meta name="robots" content="noindex" />')
  })

  it('index não aponta hreflang para /?lang=en (canoniza em /)', () => {
    expect(readPage('index.html')).not.toContain('?lang=en" />')
  })

  it('/en redireciona para página EN real', () => {
    expect(readPage('public/_redirects')).toMatch(/^\/en\s+\/en\/how-to-play\s+301$/m)
  })
})

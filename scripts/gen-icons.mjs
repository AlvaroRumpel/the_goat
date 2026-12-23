// node scripts/gen-icons.mjs — PNGs dos ícones a partir dos SVGs (PW_CHANNEL=msedge se faltar o Chromium do Playwright)
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'

const jobs = [
  { src: 'public/icon-master.svg', out: 'public/icon-512.png', size: 512 },
  { src: 'public/icon-master.svg', out: 'public/icon-192.png', size: 192 },
  // Android recorta em círculo: a cabra inteira cabe nos 80% centrais
  { src: 'public/icon-master.svg', out: 'public/icon-maskable-512.png', size: 512, scale: 0.9 },
  { src: 'public/favicon.svg', out: 'public/favicon-32.png', size: 32 },
  { src: 'public/favicon.svg', out: 'public/favicon-16.png', size: 16 },
]
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL })
const page = await browser.newPage()
for (const { src, out, size, scale } of jobs) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0">${readFileSync(src, 'utf8').replace('scale(1.32)', m => scale ? `scale(${scale})` : m).replace('<svg ', `<svg style="display:block" width="${size}" height="${size}" `)}`)
  await page.screenshot({ path: out })
  console.log(out)
}
// favicon.ico = os dois PNGs pequenos num arquivo só (buscadores pedem /favicon.ico direto)
const pngs = [16, 32].map(size => ({ size, data: readFileSync(`public/favicon-${size}.png`) }))
const head = Buffer.alloc(6 + 16 * pngs.length)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(pngs.length, 4)
let offset = head.length
pngs.forEach(({ size, data }, i) => {
  const at = 6 + 16 * i
  head.writeUInt8(size, at)
  head.writeUInt8(size, at + 1)
  head.writeUInt16LE(1, at + 4)
  head.writeUInt16LE(32, at + 6)
  head.writeUInt32LE(data.length, at + 8)
  head.writeUInt32LE(offset, at + 12)
  offset += data.length
})
writeFileSync('public/favicon.ico', Buffer.concat([head, ...pngs.map(p => p.data)]))
console.log('public/favicon.ico')
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])   // o Edge às vezes não fecha
process.exit()

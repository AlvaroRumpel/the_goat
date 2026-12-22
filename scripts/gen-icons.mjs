// node scripts/gen-icons.mjs — PNGs dos ícones a partir dos SVGs (PW_CHANNEL=msedge se faltar o Chromium do Playwright)
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const jobs = [
  { src: 'public/icon-master.svg', out: 'public/icon-512.png', size: 512 },
  { src: 'public/icon-master.svg', out: 'public/icon-192.png', size: 192 },
  { src: 'public/favicon.svg', out: 'public/favicon-32.png', size: 32 },
  { src: 'public/favicon.svg', out: 'public/favicon-16.png', size: 16 },
]
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL })
const page = await browser.newPage()
for (const { src, out, size } of jobs) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0">${readFileSync(src, 'utf8').replace('<svg ', `<svg style="display:block" width="${size}" height="${size}" `)}`)
  await page.screenshot({ path: out })
  console.log(out)
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))])   // o Edge às vezes não fecha
process.exit()

// 用本机 Chrome 把矢量品牌标渲染成 PWA 图标（192/512），保证与页面 brand-mark 同源。
import { chromium } from 'playwright-core'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public', 'icons')
const CHROME_PATH =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#134e4a"/>
      <stop offset="100%" stop-color="#0f766e"/>
    </linearGradient>
    <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0f766e"/>
      <stop offset="100%" stop-color="#0b4f4a"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <circle cx="352" cy="158" r="78" fill="#5eead4"/>
  <path d="M0 356c84-10 150-52 208-118 48-55 98-80 162-74 52 5 100 32 142 74v274H0Z" fill="url(#hill)"/>
  <path d="M96 392c62-18 104-58 138-116 30-52 64-88 108-104 32-12 62-12 90-2" fill="none" stroke="#ccfbf1" stroke-width="22" stroke-linecap="round"/>
  <g fill="#f0fdfa">
    <circle cx="150" cy="352" r="18"/>
    <circle cx="252" cy="230" r="18"/>
    <circle cx="342" cy="190" r="18"/>
  </g>
</svg>`

const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH })
try {
  for (const size of [192, 512]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    await page.setContent(
      `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#0f766e}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    )
    const file = path.join(OUT, `icon-${size}.png`)
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: size, height: size } })
    await page.close()
    console.log(`icon-${size}.png ${(await fs.stat(file)).size} bytes`)
  }
} finally {
  await browser.close()
}

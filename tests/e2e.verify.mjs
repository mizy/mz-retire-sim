#!/usr/bin/env node
/**
 * 独立人工验收脚本：在真实 Chrome 里跑预览产物，覆盖本节点要求的
 * 输入变更（年龄/资产/支出/收益率/通胀）→ 结果与曲线更新、切换情景 +
 * 并排对比、导出 JSON/PNG、移动视口截图、同源请求断言。
 *
 * 用法（预览服务需已在 4523 端口运行）：
 *   node tests/e2e.verify.mjs
 */
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const SHOTS = path.join(ROOT, 'outputs', 'screenshots')
const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4523/'
const STORAGE_KEY = 'retire-sim.ui.v1'
const CHROME =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
function ok(name, detail) {
  results.push({ name, status: 'passed', detail })
  console.log(`[verify] ✓ ${name}${detail ? ` — ${detail}` : ''}`)
}

async function ready(page) {
  await page.waitForFunction(
    () => {
      const status = document.querySelector('#global-status')
      const success = document.querySelector('[data-sticky="success"]')?.textContent?.trim()
      return status?.getAttribute('data-state') === 'error' ||
        (status?.getAttribute('data-state') === 'ready' && success && success !== '—')
    },
    undefined,
    { timeout: 120_000 },
  )
  const state = await page.locator('#global-status').getAttribute('data-state')
  if (state === 'error') {
    throw new Error(`模拟失败：${(await page.locator('#global-status').textContent()) ?? ''}`)
  }
  return await successText(page)
}

async function successText(page) {
  return ((await page.locator('[data-sticky="success"]').textContent()) ?? '').trim()
}

async function waitChange(page, previous) {
  await page.waitForFunction(
    (before) => {
      const status = document.querySelector('#global-status')
      const success = document.querySelector('[data-sticky="success"]')?.textContent?.trim()
      return status?.getAttribute('data-state') === 'error' ||
        (status?.getAttribute('data-state') === 'ready' && success && success !== before)
    },
    previous,
    { timeout: 120_000 },
  )
  const state = await page.locator('#global-status').getAttribute('data-state')
  if (state === 'error') {
    throw new Error(`模拟失败：${(await page.locator('#global-status').textContent()) ?? ''}`)
  }
  return await successText(page)
}

function numField(page, path) {
  return page.locator(`input[data-role="number"][data-path="${path}"]`)
}

async function fanPaths(page) {
  return await page
    .locator('section.result-section', { has: page.locator('h3', { hasText: '资产曲线' }) })
    .locator('svg.chart path')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d') ?? ''))
}

async function openGroup(page, title) {
  await page.evaluate((text) => {
    const details = [...document.querySelectorAll('details.field-group')].find((node) =>
      node.querySelector('.group-title')?.textContent?.includes(text),
    )
    if (details && !details.open) {
      details.open = true
      details.dispatchEvent(new Event('toggle'))
    }
  }, title)
}

async function kpis(page) {
  return await page.evaluate(() => {
    const pick = (key) => document.querySelector(`[data-sticky="${key}"]`)?.textContent?.trim() ?? ''
    return {
      earliest: pick('earliest'),
      success: pick('success'),
      terminal: pick('terminal'),
      freeYears: pick('freeYears'),
    }
  })
}

async function main() {
  await mkdir(SHOTS, { recursive: true })
  const preset = JSON.parse(await readFile(path.join(ROOT, 'scenarios', 'base.json'), 'utf8'))
  const conservative = JSON.parse(
    await readFile(path.join(ROOT, 'scenarios', 'conservative.json'), 'utf8'),
  )
  const compareInput = (scenario) => ({
    ...scenario,
    currentAge: 60,
    planRetireAge: 61,
    endAge: 75,
    events: [],
    mc: { paths: 1_000, seed: 20_261_208 },
  })
  const seedState = {
    version: 1,
    input: {
      ...preset,
      currentAge: 50,
      planRetireAge: 55,
      endAge: 80,
      events: [],
      mc: { paths: 1_000, seed: 20_261_208 },
    },
    nominal: false,
    activePreset: 'base',
    compare: [
      { key: 'conservative', label: '保守', input: compareInput(conservative) },
      { key: 'base', label: '基准', input: compareInput(preset) },
    ],
  }

  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
  })
  await context.addInitScript(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key: STORAGE_KEY, state: seedState },
  )
  const page = await context.newPage()
  const errors = []
  const requests = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push(`console: ${m.text()}`)
  })
  page.on('request', (r) => {
    requests.push(r.url())
  })

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  const first = await ready(page)
  const shots = []

  const desktop = path.join(SHOTS, 'e2e-verify-desktop-1440x1000.png')
  await page.screenshot({ path: desktop, fullPage: true })
  shots.push(path.relative(ROOT, desktop))
  const kpi0 = await kpis(page)
  const paths0 = await fanPaths(page)
  assert.ok(paths0.length >= 2)
  ok('desktop load', `success=${first}, kpi=${JSON.stringify(kpi0)}`)

  /* 1. 修改输入 → 结果面板与曲线变化 */
  await openGroup(page, '市场假设')
  const changes = [
    ['currentAge', '45', '年龄 50→45'],
    ['assets.equity', '1500000', '权益资产 75万→150万'],
    ['monthlySpendRetireBase', '20000', '退休月支出 1.3万→2万'],
    ['returns.equity.mean', '4', '权益年化 6.5%→4.0%'],
    ['inflation', '4', '通胀 2.5%→4.0%'],
  ]
  let prev = first
  const changeLog = []
  for (const [field, value, label] of changes) {
    const input = numField(page, field)
    await input.fill(value)
    const next = await waitChange(page, prev)
    const actual = await input.inputValue()
    assert.equal(actual, value)
    changeLog.push(`${label} (${prev}→${next})`)
    prev = next
  }
  const kpi1 = await kpis(page)
  const paths1 = await fanPaths(page)
  assert.notDeepEqual(kpi1, kpi0)
  assert.notEqual(paths1.join('|'), paths0.join('|'))
  ok(
    'input edits update KPIs and fan chart',
    `${changeLog.join('; ')}; kpi ${JSON.stringify(kpi0)} → ${JSON.stringify(kpi1)}; median path d changed=${paths1[1] !== paths0[1]}`,
  )

  const changedShot = path.join(SHOTS, 'e2e-verify-after-inputs.png')
  await page.screenshot({ path: changedShot, fullPage: true })
  shots.push(path.relative(ROOT, changedShot))

  /* 2. 切换第二个情景（保守）→ 并排对比 */
  await page.locator('button[data-preset="conservative"]').click()
  await page.waitForFunction(
    () => document.querySelector('input[data-path="monthlySpendRetireBase"]')?.value !== '20000',
    undefined,
    { timeout: 30_000 },
  )
  await page.evaluate(() => {
    const paths = document.querySelector('input[data-role="number"][data-path="mc.paths"]')
    if (!paths) throw new Error('missing mc.paths')
    if (paths.value !== '1000') {
      paths.value = '1000'
      paths.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  prev = await ready(page)
  const presetSpend = await numField(page, 'monthlySpendRetireBase').inputValue()
  assert.notEqual(presetSpend, '20000')
  ok('preset switch to conservative', `success=${prev}, retirement spend=${presetSpend}`)

  await page.locator('[data-compare-action="refresh"]').click()
  await page.locator('#compare-section table.compare-table').waitFor({ state: 'visible', timeout: 120_000 })
  const headerTexts = await page
    .locator('#compare-section table.compare-table thead th')
    .allTextContents()
  assert.ok(headerTexts.length >= 3, `compare columns=${headerTexts.length}`)
  const compareRows = await page.locator('#compare-section table.compare-table tbody tr').count()
  assert.ok(compareRows >= 4, `compare rows=${compareRows}`)
  const overlayPaths = await page.locator('#compare-section svg.chart path').count()
  assert.ok(overlayPaths >= 2, `overlay paths=${overlayPaths}`)
  const rowCells = await page
    .locator('#compare-section table.compare-table tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent.trim())),
    )
  const pairOf = (cells) => [cells[cells.length - 2], cells[cells.length - 1]]
  assert.ok(
    rowCells.some((cells) => cells.length >= 2 && pairOf(cells)[0] !== pairOf(cells)[1]),
    `两个情景的数值完全相同：${JSON.stringify(rowCells)}`,
  )
  const differingRows = rowCells.filter((cells) => pairOf(cells)[0] !== pairOf(cells)[1]).length
  const compareShot = path.join(SHOTS, 'e2e-verify-compare.png')
  await page.locator('#compare-section').screenshot({ path: compareShot })
  shots.push(path.relative(ROOT, compareShot))
  ok(
    'side-by-side compare',
    `headers=[${headerTexts.map((t) => t.trim()).join(', ')}], rows=${compareRows}, overlayPaths=${overlayPaths}, differingRows=${differingRows}`,
  )

  /* 3. 导出 JSON / PNG */
  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.locator('[data-export-action="json"]').click(),
  ])
  const jsonPath = path.join(ROOT, 'outputs', 'e2e-verify-export.json')
  await jsonDownload.saveAs(jsonPath)
  const exported = JSON.parse(await readFile(jsonPath, 'utf8'))
  assert.equal(exported.schema, 'retire-sim.export.v1')
  assert.equal(exported.seed, 20_261_208)
  assert.ok(exported.result.successRate >= 0 && exported.result.successRate <= 1)
  ok('export JSON', `file=outputs/e2e-verify-export.json, schema=${exported.schema}`)

  const [pngDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.locator('[data-export-action="png"]').click(),
  ])
  const pngPath = path.join(SHOTS, 'e2e-verify-export-card.png')
  await pngDownload.saveAs(pngPath)
  const png = await readFile(pngPath)
  assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG')
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  assert.deepEqual({ width, height }, { width: 1200, height: 820 })
  shots.push(path.relative(ROOT, pngPath))
  ok('export PNG card', `file=outputs/screenshots/e2e-verify-export-card.png, ${width}×${height}`)

  /* 4. 移动视口 */
  const mobile = await context.newPage()
  mobile.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`))
  mobile.on('request', (r) => requests.push(r.url()))
  await mobile.setViewportSize({ width: 390, height: 844 })
  await mobile.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  const mobileSuccess = await ready(mobile)
  const layout = await mobile.evaluate(() => ({
    innerWidth: window.innerWidth,
    docWidth: document.documentElement.scrollWidth,
  }))
  assert.equal(layout.innerWidth, 390)
  assert.ok(layout.docWidth <= layout.innerWidth, `horizontal overflow ${layout.docWidth}`)
  const mobileShot = path.join(SHOTS, 'e2e-verify-mobile-390x844.png')
  await mobile.screenshot({ path: mobileShot, fullPage: true })
  shots.push(path.relative(ROOT, mobileShot))
  ok('mobile viewport 390x844', `success=${mobileSuccess}, docWidth=${layout.docWidth}`)

  /* 5. 同源 / 无后端断言 */
  const external = requests.filter((url) => {
    if (!/^https?:/i.test(url)) return false
    return new URL(url).origin !== new URL(BASE_URL).origin
  })
  assert.deepEqual(external, [])
  const uploads = requests.filter((url) => /post|upload/i.test(url)) // 粗筛，仅记录
  assert.deepEqual(errors, [])
  ok(
    'same-origin & no backend upload',
    `requests=${requests.length}, origins=[${[...new Set(requests.filter((u) => /^https?:/.test(u)).map((u) => new URL(u).origin))].join(', ')}], external=0, pageErrors=0`,
  )

  const summary = {
    baseUrl: BASE_URL,
    metrics: { initial: kpi0, afterInputs: kpi1, presetSuccess: prev, mobileSuccess },
    screenshots: shots,
    steps: results,
    requestSample: [...new Set(requests.map((u) => (u.startsWith('http') ? new URL(u).pathname : u)))].slice(0, 30),
    uploadLike: uploads.length,
  }
  await writeFile(path.join(SHOTS, 'e2e-verify-report.json'), JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary, null, 2))
  await browser.close()
}

main().catch((error) => {
  console.error('[verify] FAILED:', error)
  process.exit(1)
})

#!/usr/bin/env node
/**
 * Playwright E2E 独立运行器。
 *
 * 为什么独立成脚本：Vitest 只负责启动它并校验退出码 / 报告；浏览器流程
 * 可以先做生产构建、再跑 preview，避免 dev server 首次预构建的抖动，也让
 * 截图更接近交付产物。脚本也可单独运行。
 *
 * 运行：
 *   node tests/e2e.run.mjs
 * 截图与报告写到 outputs/screenshots/。
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const SCREENSHOT_DIR = path.join(ROOT, 'outputs', 'screenshots')
const STORAGE_KEY = 'retire-sim.ui.v1'
const CHROME_PATH =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const READY_TIMEOUT = 120_000

const steps = []
const screenshots = []
const metrics = {}

function record(name, detail) {
  steps.push({ name, status: 'passed', detail })
  process.stdout.write(`[e2e] ✓ ${name}${detail ? ` — ${detail}` : ''}\n`)
}

function pngSize(buffer) {
  assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG')
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function runChild(args, label, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      env: env ?? process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let log = ''
    child.stdout.on('data', (chunk) => {
      log += String(chunk)
    })
    child.stderr.on('data', (chunk) => {
      log += String(chunk)
    })
    child.once('error', reject)
    child.once('exit', (code) => {
      if (code === 0) {
        resolve(log)
      } else {
        reject(new Error(`${label} 失败（exit ${code}）\n${log}`))
      }
    })
  })
}

async function waitForHttp(url, timeout = 30_000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const ok = await new Promise((resolve) => {
      const request = http.get(url, (response) => {
        response.resume()
        resolve((response.statusCode ?? 500) < 500)
      })
      request.on('error', () => resolve(false))
      request.setTimeout(1_000, () => {
        request.destroy()
        resolve(false)
      })
    })
    if (ok) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(`Vite preview server 未在 ${timeout}ms 内就绪：${url}`)
}

async function freePort() {
  return await new Promise((resolve, reject) => {
    const socket = net.createServer()
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', () => {
      const address = socket.address()
      const port = typeof address === 'object' && address ? address.port : 0
      socket.close(() => resolve(port))
    })
  })
}

function fastMainInput(preset) {
  return {
    ...preset,
    currentAge: 50,
    planRetireAge: 55,
    endAge: 80,
    // 预设里的大事件按 35 岁起点设置（如 45 岁子女教育）；把当前年龄挪到
    // 50 岁后必须清理越界事件，否则 validateSimInput 会直接拒绝整个场景。
    events: [],
    mc: { paths: 1_000, seed: 20_261_208 },
  }
}

function tinyCompareInput(preset) {
  return {
    ...preset,
    currentAge: 90,
    planRetireAge: 91,
    endAge: 92,
    events: [],
    mc: { paths: 1_000, seed: 20_261_208 },
  }
}

function initState(preset) {
  return {
    version: 1,
    input: fastMainInput(preset),
    nominal: false,
    activePreset: 'base',
    compare: [
      { key: 'conservative', label: '保守', input: tinyCompareInput(preset) },
      { key: 'base', label: '基准', input: tinyCompareInput(preset) },
    ],
  }
}

async function waitForReady(page) {
  await page.waitForFunction(
    () => {
      const status = document.querySelector('#global-status')
      const success = document.querySelector('[data-sticky="success"]')
      return (
        status?.getAttribute('data-state') === 'error' ||
        (status?.getAttribute('data-state') === 'ready' &&
          Boolean(success?.textContent) &&
          success?.textContent !== '—')
      )
    },
    undefined,
    { timeout: READY_TIMEOUT },
  )
  const status = page.locator('#global-status')
  if ((await status.getAttribute('data-state')) === 'error') {
    throw new Error(`页面模拟失败：${(await status.textContent()) ?? '未知错误'}`)
  }
  return ((await page.locator('[data-sticky="success"]').textContent()) ?? '').trim()
}

async function successText(page) {
  return ((await page.locator('[data-sticky="success"]').textContent()) ?? '').trim()
}

async function waitForSuccessChange(page, previous) {
  await page.waitForFunction(
    (before) => {
      const status = document.querySelector('#global-status')
      const success = document.querySelector('[data-sticky="success"]')?.textContent?.trim()
      return (
        status?.getAttribute('data-state') === 'error' ||
        (status?.getAttribute('data-state') === 'ready' && Boolean(success) && success !== before)
      )
    },
    previous,
    { timeout: READY_TIMEOUT },
  )
  const status = page.locator('#global-status')
  if ((await status.getAttribute('data-state')) === 'error') {
    throw new Error(`页面模拟失败：${(await status.textContent()) ?? '未知错误'}`)
  }
  return await successText(page)
}

function attachErrorCapture(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) {
      errors.push(`console: ${message.text()}`)
    }
  })
  return errors
}

async function main() {
  await mkdir(SCREENSHOT_DIR, { recursive: true })

  const scenarioPath = path.join(ROOT, 'scenarios', 'base.json')
  const preset = JSON.parse(await readFile(scenarioPath, 'utf8'))
  const port = await freePort()
  const baseUrl = `http://127.0.0.1:${port}/`
  // 默认入口已切到像素游戏；旧滑块 + 图表 UI 保留为 ?view=data 的“详细数据”入口。
  const dataUrl = `${baseUrl}?view=data`

  // 用生产构建 + vite preview，而不是 dev server：preview 跑的是 bundle 后的
  // 真实产物，更接近交付形态，也避开 dev server 首次依赖预构建的抖动。
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  // Vitest 会把 NODE_ENV=test 传给子进程；Vite 据此把 import.meta.env.PROD
  // 判定为 false，导致 Service Worker 注册代码被 tree-shake。显式按生产模式构建。
  await runChild([viteBin, 'build'], 'vite build', { ...process.env, NODE_ENV: 'production' })
  await runChild([path.join(ROOT, 'scripts', 'build-sw.mjs')], 'build-sw')
  const serverProcess = spawn(
    process.execPath,
    [
      viteBin,
      'preview',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
      // UI 节点留下的 preview 仍在 4177 运行；Vite 8 默认按项目加锁，
      // 这里显式绕过只读的进程锁，不改动那个已有进程。
      '--bypass-lock',
    ],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let serverLog = ''
  serverProcess.stdout.on('data', (chunk) => {
    serverLog += String(chunk)
  })
  serverProcess.stderr.on('data', (chunk) => {
    serverLog += String(chunk)
  })
  await waitForHttp(baseUrl).catch((error) => {
    throw new Error(`${error.message}\n--- vite log ---\n${serverLog}`)
  })

  let browser
  let context
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    })
    context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      acceptDownloads: true,
    })
    // 注意：addInitScript 的函数体在浏览器里执行，不能引用 Node 侧变量；
    // storage key 必须作为参数显式传进去。
    await context.addInitScript(
      ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
      { key: STORAGE_KEY, state: initState(preset) },
    )
    /* ------------------------------------------------------------------ */
    /* 1. 初始加载 + 改输入 → 结果更新                                       */
    /* ------------------------------------------------------------------ */
    const page = await context.newPage()
    const errors = attachErrorCapture(page)
    const requestOrigins = new Set()
    page.on('request', (request) => {
      const url = request.url()
      if (/^https?:/i.test(url)) {
        requestOrigins.add(new URL(url).origin)
      }
    })

    await page.goto(dataUrl, { waitUntil: 'domcontentloaded', timeout: READY_TIMEOUT })
    const seeded = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY)
    assert.equal(seeded?.input?.currentAge, 50, 'localStorage seed did not apply')
    const initialSuccess = await waitForReady(page)
    assert.match(initialSuccess, /%$/)
    assert.equal(await page.locator('#global-status').getAttribute('data-state'), 'ready')
    metrics.initialSuccess = initialSuccess

    const desktopPath = path.join(SCREENSHOT_DIR, 'desktop-1440x1000.png')
    await page.screenshot({ path: desktopPath, fullPage: true })
    const desktop = pngSize(await readFile(desktopPath))
    assert.equal(desktop.width, 1440)
    screenshots.push(path.relative(ROOT, desktopPath))
    record('desktop load', `success=${initialSuccess}, screenshot=${desktop.width}px wide`)

    const spendInput = page.locator(
      'input[data-role="number"][data-path="monthlySpendRetireBase"]',
    )
    await spendInput.fill('20000')
    const changedSuccess = await waitForSuccessChange(page, initialSuccess)
    assert.notEqual(changedSuccess, initialSuccess)
    assert.equal(await spendInput.inputValue(), '20000')
    const storedAfterChange = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? 'null'),
      STORAGE_KEY,
    )
    assert.equal(storedAfterChange?.activePreset, null)
    assert.equal(storedAfterChange?.input?.monthlySpendRetireBase, 20_000)
    metrics.changedSuccess = changedSuccess
    record('input change updates results', `${initialSuccess} → ${changedSuccess}`)

    /* ------------------------------------------------------------------ */
    /* 1b. 引擎 warnings 必须出现在结果面板                                  */
    /* ------------------------------------------------------------------ */
    const savingInput = page.locator(
      'input[data-role="number"][data-path="monthlySaving"]',
    )
    await savingInput.fill('1000')
    const warningSuccess = await waitForSuccessChange(page, changedSuccess)
    await page.locator('#results-panel .warning-list li').first().waitFor({ timeout: 30_000 })
    const warningCount = await page.locator('#results-panel .warning-list li').count()
    assert.ok(warningCount >= 1, `expected engine warnings, got ${warningCount}`)
    metrics.warningCount = String(warningCount)
    record('engine warnings surfaced', `${warningCount} 条提示`)

    /* ------------------------------------------------------------------ */
    /* 1c. 改当前年龄后，预设/已有事件必须被夹到合法区间                      */
    /* ------------------------------------------------------------------ */
    await page.locator('[data-action="add-event"]').click()
    await page.waitForFunction(
      () => document.querySelectorAll('input[data-event-field="age"]').length === 1,
      undefined,
      { timeout: 30_000 },
    )
    const eventAgeInput = page.locator('input[data-event-field="age"]').first()
    const eventAgeBefore = await eventAgeInput.inputValue()
    assert.equal(eventAgeBefore, '55')

    const currentAgeInput = page.locator(
      'input[data-role="number"][data-path="currentAge"]',
    )
    await currentAgeInput.fill('59')
    const eventSuccess = await waitForSuccessChange(page, warningSuccess)
    assert.equal(await page.locator('#global-status').getAttribute('data-state'), 'ready')
    assert.equal(await currentAgeInput.inputValue(), '59')
    assert.equal(await eventAgeInput.inputValue(), '59')
    metrics.eventAgeAfter = await eventAgeInput.inputValue()
    record('event age follows current age', `${eventAgeBefore} → 59, success=${eventSuccess}`)

    /* ------------------------------------------------------------------ */
    /* 2. 切换情景                                                          */
    /* ------------------------------------------------------------------ */
    await page.locator('button[data-preset="optimistic"]').click()
    await page.waitForFunction(
      () =>
        document.querySelector('input[data-role="number"][data-path="planRetireAge"]')
          ?.value === '50',
      undefined,
      { timeout: 30_000 },
    )
    // 预设自带 10,000 路径；立即降到 UI 允许的最低 1,000，避免 E2E 等太久。
    await page.evaluate(() => {
      const input = document.querySelector('input[data-role="number"][data-path="mc.paths"]')
      if (!input) {
        throw new Error('missing mc.paths input')
      }
      input.value = '1000'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const optimisticSuccess = await waitForSuccessChange(page, changedSuccess)
    assert.match(optimisticSuccess, /%$/)
    assert.equal(
      await page
        .locator('input[data-role="number"][data-path="monthlyIncome"]')
        .inputValue(),
      '45000',
    )
    metrics.optimisticSuccess = optimisticSuccess
    record('preset switch', `optimistic success=${optimisticSuccess}, income=45000`)

    /* ------------------------------------------------------------------ */
    /* 3. 导出 PNG 卡片 / JSON                                              */
    /* ------------------------------------------------------------------ */
    await page.locator('[data-export-action="png"]').waitFor({ state: 'visible' })
    const pngPath = path.join(SCREENSHOT_DIR, 'export-card.png')
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 60_000 }),
      page.locator('[data-export-action="png"]').click(),
    ])
    await pngDownload.saveAs(pngPath)
    const card = pngSize(await readFile(pngPath))
    assert.deepEqual(card, { width: 1200, height: 820 })
    screenshots.push(path.relative(ROOT, pngPath))
    record('export PNG card', `${card.width}×${card.height}`)

    const jsonPath = path.join(ROOT, 'outputs', 'e2e-export.json')
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 60_000 }),
      page.locator('[data-export-action="json"]').click(),
    ])
    await jsonDownload.saveAs(jsonPath)
    const exported = JSON.parse(await readFile(jsonPath, 'utf8'))
    assert.equal(exported.schema, 'retire-sim.export.v1')
    assert.equal(exported.seed, 20_261_208)
    assert.match(exported.engineVersion, /^\d+\.\d+\.\d+$/)
    assert.match(exported.disclaimer, /不构成投资建议/)
    assert.equal(exported.inputs.planRetireAge, 50)
    assert.equal(exported.result.budgetTiers.length, 3)
    assert.ok(exported.result.successRate >= 0 && exported.result.successRate <= 1)
    record('export JSON', `schema=${exported.schema}, seed=${exported.seed}`)

    /* ------------------------------------------------------------------ */
    /* 3b. 情景对比视图                                                     */
    /* ------------------------------------------------------------------ */
    await page.locator('[data-compare-action="refresh"]').click()
    await page
      .locator('#compare-section table.compare-table')
      .waitFor({ state: 'visible', timeout: READY_TIMEOUT })
    const compareHeaders = await page
      .locator('#compare-section table.compare-table thead th')
      .count()
    assert.ok(compareHeaders >= 3, `expected >=3 compare columns, got ${compareHeaders}`)
    const comparePath = path.join(SCREENSHOT_DIR, 'compare-view.png')
    await page.locator('#compare-section').screenshot({ path: comparePath })
    const comparePng = pngSize(await readFile(comparePath))
    assert.ok(comparePng.width > 300 && comparePng.height > 100)
    screenshots.push(path.relative(ROOT, comparePath))
    metrics.compareColumns = String(compareHeaders)
    record('compare view', `${compareHeaders} columns, screenshot=${comparePng.width}×${comparePng.height}`)

    /* ------------------------------------------------------------------ */
    /* 3c. Service Worker 离线重载                                          */
    /* ------------------------------------------------------------------ */
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) {
        return false
      }
      // 不直接用 navigator.serviceWorker.ready：注册失败时它会永久 pending。
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        if (registrations.some((item) => item.active) && navigator.serviceWorker.controller) {
          return true
        }
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      return false
    })
    assert.equal(swReady, true, 'service worker did not take control')

    // 首次加载只完成注册；再做一次在线刷新，让 Service Worker 完整接管页面，
    // 与真实用户第二次打开（或再次访问）时的 PWA 状态一致。
    await page.reload({ waitUntil: 'load', timeout: READY_TIMEOUT })
    await waitForReady(page)
    const cacheCheck = await page.evaluate(async () => {
      const names = await caches.keys()
      const cache = names[0] ? await caches.open(names[0]) : null
      const urls = cache ? (await cache.keys()).map((request) => request.url) : []
      return {
        entries: urls.length,
        hasIndex: urls.some((url) => url.endsWith('/index.html')),
        hasScript: urls.some((url) => /\/assets\/index-[^/]+\.js$/.test(url)),
        hasWorker: urls.some((url) => /\/assets\/simWorker-[^/]+\.js$/.test(url)),
      }
    })
    assert.equal(cacheCheck.hasIndex, true, 'index.html missing from SW cache')
    assert.equal(cacheCheck.hasScript, true, 'main bundle missing from SW cache')
    assert.equal(cacheCheck.hasWorker, true, 'worker bundle missing from SW cache')
    metrics.swCacheEntries = String(cacheCheck.entries)
    record('service worker precache', `${cacheCheck.entries} entries`)

    await context.setOffline(true)
    try {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: READY_TIMEOUT })
      const offlineSuccess = await waitForReady(page)
      assert.match(offlineSuccess, /%$/)
      assert.match((await page.locator('h1').textContent()) ?? '', /退休人生模拟器/)
      metrics.offlineSuccess = offlineSuccess
      record('offline reload', `success=${offlineSuccess}`)
    } finally {
      await context.setOffline(false)
    }

    /* ------------------------------------------------------------------ */
    /* 3d. 同源请求断言                                                     */
    /* ------------------------------------------------------------------ */
    const expectedOrigin = new URL(baseUrl).origin
    const externalOrigins = [...requestOrigins].filter((origin) => origin !== expectedOrigin)
    assert.deepEqual(externalOrigins, [], `unexpected external origins: ${externalOrigins.join(', ')}`)
    metrics.requestOrigins = [...requestOrigins].join(',')
    record('same-origin requests', `${requestOrigins.size} origin(s): ${[...requestOrigins].join(', ')}`)

    assert.deepEqual(errors, [])
    record('console clean', 'no pageerror / console error')
    await page.close()

    /* ------------------------------------------------------------------ */
    /* 4. 移动视口截图与横向溢出检查                                          */
    /* ------------------------------------------------------------------ */
    const mobile = await context.newPage()
    const mobileErrors = attachErrorCapture(mobile)
    await mobile.setViewportSize({ width: 390, height: 844 })
    await mobile.goto(dataUrl, { waitUntil: 'domcontentloaded', timeout: READY_TIMEOUT })
    const mobileSuccess = await waitForReady(mobile)
    assert.match(mobileSuccess, /%$/)

    const layout = await mobile.evaluate(() => ({
      innerWidth: window.innerWidth,
      docWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    }))
    assert.equal(layout.innerWidth, 390)
    assert.ok(layout.docWidth <= layout.innerWidth, `docWidth=${layout.docWidth}`)
    assert.ok(layout.bodyWidth <= layout.innerWidth, `bodyWidth=${layout.bodyWidth}`)

    const sticky = await mobile.locator('#sticky-kpi').evaluate((node) => ({
      ready: node.classList.contains('is-ready'),
      values: [...node.querySelectorAll('[data-sticky]')].map(
        (item) => item.textContent?.trim() ?? '',
      ),
    }))
    assert.equal(sticky.ready, true)
    assert.ok(sticky.values.every((value) => value.length > 0 && value !== '—'))

    const mobilePath = path.join(SCREENSHOT_DIR, 'mobile-390x844.png')
    await mobile.screenshot({ path: mobilePath, fullPage: true })
    const mobilePng = pngSize(await readFile(mobilePath))
    assert.equal(mobilePng.width, 390)
    screenshots.push(path.relative(ROOT, mobilePath))
    metrics.mobileSuccess = mobileSuccess
    record(
      'mobile viewport',
      `390px, scrollWidth=${layout.docWidth}, sticky=${sticky.values.join(' / ')}`,
    )

    assert.deepEqual(mobileErrors, [])
    await mobile.close()

    const report = {
      status: 'passed',
      generatedAt: new Date().toISOString(),
      steps,
      screenshots,
      metrics,
    }
    await writeFile(
      path.join(SCREENSHOT_DIR, 'playwright-report.json'),
      `${JSON.stringify(report, null, 2)}\n`,
    )
    process.stdout.write('[e2e] all checks passed\n')
  } finally {
    await context?.close()
    await browser?.close()
    serverProcess.kill('SIGTERM')
  }
}

main().catch(async (error) => {
  const report = {
    status: 'failed',
    generatedAt: new Date().toISOString(),
    steps,
    screenshots,
    metrics,
    error: error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error),
  }
  try {
    await mkdir(SCREENSHOT_DIR, { recursive: true })
    await writeFile(
      path.join(SCREENSHOT_DIR, 'playwright-report.json'),
      `${JSON.stringify(report, null, 2)}\n`,
    )
  } catch {
    // 报告写入失败不应掩盖原始错误。
  }
  process.stderr.write(`[e2e] FAILED: ${report.error}\n`)
  process.exitCode = 1
})

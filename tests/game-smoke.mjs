#!/usr/bin/env node
/**
 * 像素退休人生 Playwright smoke。
 *
 * 运行：
 *   node tests/game-smoke.mjs
 *
 * 会先做一次生产构建 + build-sw，再启动 vite preview，然后用真实 Chrome
 * 验证：页面加载、地图/角色可见、键盘移动、时间推进与月度结算、进屋/出屋、
 * 随机事件、结算卡、移动端 390×844 无横向溢出。截图落 outputs/game/。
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
const OUT_DIR = path.join(ROOT, 'outputs', 'game')
const CHROME_PATH =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const READY_TIMEOUT = 30_000

const steps = []
const screenshots = []
const metrics = {}

function record(name, detail) {
  steps.push({ name, status: 'passed', detail })
  process.stdout.write(`[game-smoke] ✓ ${name}${detail ? ` — ${detail}` : ''}\n`)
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
      if (code === 0) resolve(log)
      else reject(new Error(`${label} 失败（exit ${code}）\n${log}`))
    })
  })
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
    if (ok) return
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`vite preview 未就绪：${url}`)
}

function attachErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) {
      errors.push(`console: ${message.text()}`)
    }
  })
  return errors
}

async function startGame(page, expectSetup = true) {
  await page.waitForSelector('#game-canvas', { timeout: READY_TIMEOUT })
  await page.waitForTimeout(900)
  if (expectSetup) {
    assert.equal(await page.locator('[data-overlay="setup"]').isVisible(), true, 'setup overlay missing')
  }
  await page.evaluate(() => {
    window.__retireGame.start({
      retireAge: 60,
      initialAssets: 2_000_000,
      monthlyPension: 3_500,
      ownsHome: true,
      seed: 20_261_208,
      eventsEnabled: false,
    })
  })
  await page.waitForFunction(
    () => window.__retireGame?.getState().phase === 'playing',
    undefined,
    { timeout: 10_000 },
  )
  await page.waitForTimeout(700)
  return await page.evaluate(() => window.__retireGame.getState())
}

async function canvasStats(page) {
  return await page.evaluate(() => {
    const canvas = document.querySelector('#game-canvas')
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('canvas missing')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('2d context missing')
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data
    const colors = new Set()
    for (let i = 0; i < data.length; i += 4 * 89) {
      colors.add(`${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`)
    }
    return {
      width: canvas.width,
      height: canvas.height,
      colors: colors.size,
      dataUrlLength: canvas.toDataURL().length,
    }
  })
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true })
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  await runChild([viteBin, 'build'], 'vite build', { ...process.env, NODE_ENV: 'production' })
  await runChild([path.join(ROOT, 'scripts', 'build-sw.mjs')], 'build-sw')

  const port = await freePort()
  const baseUrl = `http://127.0.0.1:${port}/`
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
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server'],
    })

    /* ------------------------------ desktop ------------------------------ */
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await desktop.newPage()
    const errors = attachErrors(page)
    await page.goto(baseUrl, { waitUntil: 'commit', timeout: READY_TIMEOUT })
    await page.waitForSelector('#game-canvas', { timeout: READY_TIMEOUT })
    await page.waitForTimeout(900)
    assert.equal(await page.locator('[data-overlay="setup"]').isVisible(), true, 'setup overlay missing')
    await page.locator('[data-action="start"]').click()
    await page.waitForFunction(
      () => window.__retireGame?.getState().phase === 'playing',
      undefined,
      { timeout: 10_000 },
    )
    const clickedState = await page.evaluate(() => window.__retireGame.getState())
    assert.equal(clickedState.scene, 'town')
    record('setup start button', `scene=${clickedState.scene}, assets=${Math.round(clickedState.assets)}`)

    const state0 = await startGame(page, false)
    assert.equal(state0.phase, 'playing')
    assert.equal(state0.scene, 'town')
    assert.ok(state0.assets > 1_900_000, `assets=${state0.assets}`)
    assert.ok(Number.isFinite(state0.projection.successRate))

    await page.locator('[data-speed="12"]').click()
    await page.waitForTimeout(1_200)
    const clocked = await page.evaluate(() => window.__retireGame.getState())
    assert.ok(clocked.day > state0.day + 0.5, `day ${state0.day} → ${clocked.day}`)
    record('real-time clock + speed control', `day ${state0.day.toFixed(2)} → ${clocked.day.toFixed(2)} @ 12x`)
    await page.locator('[data-speed="1"]').click()

    const canvas = await canvasStats(page)
    assert.ok(canvas.colors > 40, `canvas colors=${canvas.colors}`)
    assert.ok(canvas.dataUrlLength > 20_000, `canvas dataUrlLength=${canvas.dataUrlLength}`)
    metrics.canvas = `${canvas.width}×${canvas.height}, ${canvas.colors} sampled colors`

    const desktopPath = path.join(OUT_DIR, 'desktop-1440x900.png')
    await page.screenshot({ path: desktopPath })
    screenshots.push(path.relative(ROOT, desktopPath))
    record('desktop load + visible map/character', `${canvas.width}×${canvas.height}, colors=${canvas.colors}`)

    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(900)
    await page.keyboard.up('ArrowRight')
    const moved = await page.evaluate(() => window.__retireGame.getState())
    assert.ok(moved.x > state0.x + 5, `x ${state0.x} → ${moved.x}`)
    metrics.move = `${state0.x.toFixed(1)} → ${moved.x.toFixed(1)}`
    record('keyboard movement', `x ${state0.x.toFixed(1)} → ${moved.x.toFixed(1)}`)

    const beforeMoney = moved.assets
    const beforeAge = moved.age
    await page.evaluate(() => window.__retireGame.advanceDays(31))
    await page.waitForTimeout(350)
    const settled = await page.evaluate(() => window.__retireGame.getState())
    assert.ok(settled.day >= 31, `day=${settled.day}`)
    assert.ok(settled.month >= 1, `month=${settled.month}`)
    assert.ok(settled.age > beforeAge, `age ${beforeAge} → ${settled.age}`)
    assert.ok(settled.assets !== beforeMoney, `assets unchanged ${settled.assets}`)
    assert.ok(settled.monthReport, 'monthReport missing')
    assert.ok(settled.monthReport.pension > 0, 'pension missing')
    assert.ok(settled.monthReport.spend > 0, 'spend missing')
    metrics.settlement = `day=${settled.day.toFixed(1)}, assets=${Math.round(settled.assets)}, pension=${Math.round(settled.monthReport.pension)}, spend=${Math.round(settled.monthReport.spend)}`
    record('time + monthly settlement', metrics.settlement)

    await page.evaluate(() => window.__retireGame.interact('town-home'))
    await page.waitForTimeout(450)
    const home = await page.evaluate(() => window.__retireGame.getState())
    assert.equal(home.scene, 'home')
    const homePath = path.join(OUT_DIR, 'home-interior.png')
    await page.screenshot({ path: homePath })
    screenshots.push(path.relative(ROOT, homePath))
    record('enter home scene', `scene=${home.scene}, near=${home.near}`)

    const healthBefore = await page.evaluate(() => window.__retireGame.getState().health)
    await page.evaluate(() => window.__retireGame.interact('home-bed'))
    await page.waitForTimeout(350)
    const rested = await page.evaluate(() => window.__retireGame.getState())
    assert.ok(rested.health >= healthBefore, `health ${healthBefore} → ${rested.health}`)
    await page.evaluate(() => window.__retireGame.interact('home-exit'))
    await page.waitForTimeout(350)
    assert.equal((await page.evaluate(() => window.__retireGame.getState())).scene, 'town')
    record('home interaction + exit', `health ${healthBefore.toFixed(1)} → ${rested.health.toFixed(1)}`)

    await page.evaluate(() => window.__retireGame.triggerEvent('friend-invite'))
    await page.locator('[data-overlay="event"]').waitFor({ state: 'visible', timeout: 5_000 })
    const eventPath = path.join(OUT_DIR, 'event-choice.png')
    await page.screenshot({ path: eventPath })
    screenshots.push(path.relative(ROOT, eventPath))
    await page.locator('.game-event-choice').first().click()
    await page.waitForFunction(
      () => window.__retireGame?.getState().phase === 'playing',
      undefined,
      { timeout: 5_000 },
    )
    record('random event modal + choice', 'friend-invite resolved')

    await page.evaluate(() => {
      window.__retireGame.setHealth(0)
      window.__retireGame.advanceDays(1)
    })
    await page.locator('[data-overlay="summary"]').waitFor({ state: 'visible', timeout: 5_000 })
    const ending = await page.evaluate(() => window.__retireGame.getState())
    assert.equal(ending.phase, 'summary')
    assert.equal(ending.ending?.reason, 'health')
    const summaryPath = path.join(OUT_DIR, 'summary-card.png')
    await page.screenshot({ path: summaryPath })
    screenshots.push(path.relative(ROOT, summaryPath))
    metrics.ending = `${ending.ending?.reason} @ ${ending.ending?.age.toFixed(1)} 岁, peak=${Math.round(ending.ending?.peakAssets ?? 0)}, mood=${Math.round(ending.ending?.averageMood ?? 0)}`
    record('ending summary card', metrics.ending)

    assert.deepEqual(errors, [], errors.join('\n'))
    record('desktop console clean', 'no pageerror / console error')
    await desktop.close()

    /* ------------------------------- mobile ------------------------------ */
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    const mobilePage = await mobile.newPage()
    const mobileErrors = attachErrors(mobilePage)
    await mobilePage.goto(baseUrl, { waitUntil: 'commit', timeout: READY_TIMEOUT })
    const mobileState = await startGame(mobilePage)
    assert.equal(mobileState.scene, 'town')

    const layout = await mobilePage.evaluate(() => ({
      innerWidth: window.innerWidth,
      docWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      joystick: getComputedStyle(document.querySelector('[data-joystick]')).display,
      action: getComputedStyle(document.querySelector('.game-mobile-action')).display,
    }))
    assert.equal(layout.innerWidth, 390)
    assert.ok(layout.docWidth <= 390, `docWidth=${layout.docWidth}`)
    assert.ok(layout.bodyWidth <= 390, `bodyWidth=${layout.bodyWidth}`)
    assert.equal(layout.joystick, 'block')
    assert.equal(layout.action, 'block')

    const mobileBefore = await mobilePage.evaluate(() => window.__retireGame.getState())
    const box = await mobilePage.locator('[data-joystick]').boundingBox()
    assert.ok(box, 'joystick box missing')
    await mobilePage.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await mobilePage.mouse.down()
    await mobilePage.mouse.move(box.x + box.width / 2 + 34, box.y + box.height / 2)
    await mobilePage.waitForTimeout(750)
    await mobilePage.mouse.up()
    const mobileAfter = await mobilePage.evaluate(() => window.__retireGame.getState())
    assert.ok(mobileAfter.x > mobileBefore.x + 3, `joystick x ${mobileBefore.x} → ${mobileAfter.x}`)

    const mobilePath = path.join(OUT_DIR, 'mobile-390x844.png')
    await mobilePage.screenshot({ path: mobilePath })
    screenshots.push(path.relative(ROOT, mobilePath))
    metrics.mobile = `scrollWidth=${layout.docWidth}, joystick=${layout.joystick}, x ${mobileBefore.x.toFixed(1)} → ${mobileAfter.x.toFixed(1)}`
    record('mobile 390x844 layout + joystick', metrics.mobile)

    assert.deepEqual(mobileErrors, [], mobileErrors.join('\n'))
    record('mobile console clean', 'no pageerror / console error')
    await mobile.close()

    const report = {
      status: 'passed',
      generatedAt: new Date().toISOString(),
      steps,
      screenshots,
      metrics,
    }
    await writeFile(
      path.join(OUT_DIR, 'smoke-report.json'),
      `${JSON.stringify(report, null, 2)}\n`,
    )
    process.stdout.write('[game-smoke] all checks passed\n')
  } finally {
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
    await mkdir(OUT_DIR, { recursive: true })
    await writeFile(path.join(OUT_DIR, 'smoke-report.json'), `${JSON.stringify(report, null, 2)}\n`)
  } catch {
    // 报告写入失败不应掩盖原始错误。
  }
  process.stderr.write(`[game-smoke] FAILED: ${report.error}\n`)
  process.exitCode = 1
})

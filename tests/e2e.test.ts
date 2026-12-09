import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const RUNNER = path.join(ROOT, 'tests', 'e2e.run.mjs')
const REPORT = path.join(ROOT, 'outputs', 'screenshots', 'playwright-report.json')

interface E2eReport {
  status: 'passed' | 'failed'
  steps: Array<{ name: string; status: string; detail?: string }>
  screenshots: string[]
  metrics: Record<string, string>
  error?: string
}

describe('Playwright E2E（独立进程运行器）', () => {
  it('runs input change, events, warnings, preset switch, compare, offline, export, and mobile checks', async () => {
    try {
      await execFileAsync(process.execPath, [RUNNER], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        timeout: 240_000,
        env: { ...process.env },
      })
    } catch (error) {
      const failure = error as { stdout?: string; stderr?: string; message: string }
      throw new Error(
        `Playwright E2E 运行器失败：${failure.message}\nstdout:\n${failure.stdout ?? ''}\nstderr:\n${failure.stderr ?? ''}`,
      )
    }

    const report = JSON.parse(await readFile(REPORT, 'utf8')) as E2eReport
    expect(report.status).toBe('passed')
    expect(report.steps.map((step) => step.name)).toEqual([
      'desktop load',
      'input change updates results',
      'engine warnings surfaced',
      'event age follows current age',
      'preset switch',
      'export PNG card',
      'export JSON',
      'compare view',
      'service worker precache',
      'offline reload',
      'same-origin requests',
      'console clean',
      'mobile viewport',
    ])
    expect(report.steps.every((step) => step.status === 'passed')).toBe(true)
    expect(report.screenshots).toEqual([
      'outputs/screenshots/desktop-1440x1000.png',
      'outputs/screenshots/export-card.png',
      'outputs/screenshots/compare-view.png',
      'outputs/screenshots/mobile-390x844.png',
    ])
    for (const screenshot of report.screenshots) {
      const bytes = await readFile(path.join(ROOT, screenshot))
      expect(bytes.length).toBeGreaterThan(1_000)
      expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG')
    }
    expect(report.metrics.initialSuccess).toMatch(/%$/)
    expect(report.metrics.changedSuccess).toMatch(/%$/)
    expect(report.metrics.optimisticSuccess).toMatch(/%$/)
    expect(report.metrics.warningCount).toMatch(/^\d+$/)
    expect(report.metrics.swCacheEntries).toMatch(/^\d+$/)
    expect(report.metrics.offlineSuccess).toMatch(/%$/)
  }, 300_000)
})

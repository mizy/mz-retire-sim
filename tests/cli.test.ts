import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)
const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const CLI = path.join(ROOT, 'scripts', 'simulate.mjs')
const PRESETS = ['conservative', 'base', 'optimistic'] as const

interface CliPayload {
  schemaVersion: string
  generatedAt: string | null
  scenario: { id: string; preset: string; source: { kind: string; path: string } }
  config: {
    seed: number
    paths: number
    targetSuccessRate: number
    spendTier: string
    tierRuns: string[]
    scan: { from: number; to: number; step: number; paths: number }
  }
  result: {
    retireAge: number
    successRate: number
    successCount: number
    terminal: { p10: number; p50: number; p90: number }
    fanChart: Array<{ age: number; p10: number; p50: number; p90: number }>
    fanChartNominal: Array<{ age: number; p10: number; p50: number; p90: number }>
    depletion: { failedPaths: number; failureRate: number; byAge: unknown[] }
    health: {
      freeYears: { p10: number; p50: number; p90: number }
      careYears: { p10: number; p50: number; p90: number }
      careShare: number
    }
    earliestRetireAge: {
      scan: { from: number; to: number; step: number; paths: number }
      successByAge: Array<{ age: number; successRate: number }>
      percentiles: { p10: number | null; p50: number | null; p90: number | null }
      scanFingerprint: string
    }
    budgetTiers: Array<{
      tier: string
      label: string
      factor: number
      successRate: number
      successCount: number
      pathFingerprint: string
    }>
    highestAchievableTier: string | null
    warnings: string[]
    pathFingerprint: string
  }
  meta: { engineVersion: string; seed: number; paths: number; generatedAt: string | null }
  disclaimer: string
}

async function runCli(args: string[]): Promise<{ stdout: string; stderr: string }> {
  const { stdout, stderr } = await execFileAsync(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120_000,
  })
  return { stdout, stderr }
}

function expectOrdered(point: { p10: number; p50: number; p90: number }): void {
  expect(point.p10).toBeLessThanOrEqual(point.p50)
  expect(point.p50).toBeLessThanOrEqual(point.p90)
}

describe('CLI 冒烟：三个 golden 场景', () => {
  it.each(PRESETS)(
    'runs the %s preset and keeps the JSON output structure stable',
    async (preset) => {
      const { stdout, stderr } = await runCli([
        '--preset',
        preset,
        '--format',
        'json',
        '--no-timestamp',
        '--paths',
        '128',
        '--scan-paths',
        '16',
        '--quiet',
      ])

      // json 模式 stdout 必须只有 JSON，进度只能走 stderr。
      const payload = JSON.parse(stdout) as CliPayload
      expect(stderr).toBe('')

      expect(payload.schemaVersion).toBe('retire-sim.cli.v1')
      expect(payload.generatedAt).toBeNull()
      expect(payload.scenario.id).toBe(preset)
      expect(payload.scenario.preset).toBe(preset)
      expect(payload.scenario.source.kind).toBe('preset')
      expect(payload.scenario.source.path).toBe(`scenarios/${preset}.json`)
      expect(payload.disclaimer).toContain('不构成投资建议')

      expect(payload.config.seed).toBe(20_261_208)
      expect(payload.config.paths).toBe(128)
      expect(payload.config.targetSuccessRate).toBe(0.85)
      expect(payload.config.spendTier).toBe('home')
      expect(payload.config.tierRuns).toEqual(['home', 'nearby', 'travel'])
      expect(payload.config.scan?.paths).toBe(16)

      expect(payload.result.retireAge).toBeGreaterThanOrEqual(50)
      expect(payload.result.fanChart).toHaveLength(60)
      expect(payload.result.fanChartNominal).toHaveLength(60)
      expect(payload.result.fanChart[0]?.age).toBe(35)
      for (const point of [...payload.result.fanChart, ...payload.result.fanChartNominal]) {
        expectOrdered(point)
      }
      expectOrdered(payload.result.terminal)
      expect(payload.result.successRate).toBeGreaterThanOrEqual(0)
      expect(payload.result.successRate).toBeLessThanOrEqual(1)
      expect(payload.result.successCount).toBeLessThanOrEqual(payload.config.paths)
      expect(payload.result.depletion.failedPaths + payload.result.successCount).toBe(
        payload.config.paths,
      )

      expect(payload.result.budgetTiers.map((tier) => tier.tier)).toEqual([
        'home',
        'nearby',
        'travel',
      ])
      for (const tier of payload.result.budgetTiers) {
        expect(tier.label.length).toBeGreaterThan(0)
        expect(tier.factor).toBeGreaterThan(0)
        expect(tier.successRate).toBeGreaterThanOrEqual(0)
        expect(tier.successRate).toBeLessThanOrEqual(1)
        expect(tier.pathFingerprint).toMatch(/^[0-9a-f]{8}$/)
      }
      expect(
        payload.result.highestAchievableTier === null ||
          payload.result.budgetTiers.some(
            (tier) => tier.tier === payload.result.highestAchievableTier,
          ),
      ).toBe(true)
      expect(payload.result.warnings).toEqual([])

      expect(payload.result.earliestRetireAge.scan).toEqual({
        from: 35,
        to: Math.min(94, payload.result.retireAge + 20),
        step: 1,
        paths: 16,
      })
      expect(payload.result.earliestRetireAge.successByAge).toHaveLength(
        payload.result.earliestRetireAge.scan.to -
          payload.result.earliestRetireAge.scan.from +
          1,
      )
      expect(payload.result.earliestRetireAge.scanFingerprint).toMatch(/^[0-9a-f]{8}$/)

      expectOrdered(payload.result.health.freeYears)
      expectOrdered(payload.result.health.careYears)
      expect(payload.result.health.careShare).toBeGreaterThanOrEqual(0)
      expect(payload.result.health.careShare).toBeLessThanOrEqual(1)

      expect(payload.result.pathFingerprint).toMatch(/^[0-9a-f]{8}$/)
      expect(payload.meta.engineVersion).toMatch(/^\d+\.\d+\.\d+$/)
      expect(payload.meta.seed).toBe(20_261_208)
      expect(payload.meta.paths).toBe(128)
      expect(payload.meta.generatedAt).toBeNull()
    },
    120_000,
  )

  it('emits byte-identical JSON for two runs with the same seed and input', async () => {
    const args = [
      '--preset',
      'base',
      '--format',
      'json',
      '--no-timestamp',
      '--paths',
      '64',
      '--scan-paths',
      '8',
      '--quiet',
    ]
    const first = await runCli(args)
    const second = await runCli(args)

    expect(second.stdout).toBe(first.stdout)
  }, 120_000)

  it('echoes engine warnings in table output for inconsistent inputs', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'retire-sim-cli-'))
    try {
      const base = JSON.parse(
        await readFile(path.join(ROOT, 'scenarios', 'base.json'), 'utf8'),
      ) as Record<string, unknown>
      base.monthlySaving = 1_000
      const inputFile = path.join(tempDir, 'mismatch.json')
      await writeFile(inputFile, JSON.stringify(base))

      const { stdout } = await runCli([
        '--input',
        inputFile,
        '--format',
        'table',
        '--paths',
        '16',
        '--scan-paths',
        '1',
        '--no-tiers',
        '--quiet',
      ])

      expect(stdout).toContain('输入提示')
      expect(stdout).toContain('月储蓄')
    } finally {
      await rm(tempDir, { recursive: true, force: true })
    }
  }, 120_000)

  it('prints a human-readable table for the base preset', async () => {
    const { stdout } = await runCli([
      '--preset',
      'base',
      '--format',
      'table',
      '--paths',
      '32',
      '--scan-paths',
      '8',
      '--no-tiers',
      '--seed',
      '42',
      '--quiet',
    ])

    expect(stdout).toContain('退休人生模拟器 · 基准（base）')
    expect(stdout).toContain('seed 42')
    expect(stdout).toContain('计划退休年龄成功率')
    expect(stdout).toContain('逐路径指纹')
    expect(stdout).toContain('免责声明：教育性模拟，不构成投资建议')
  }, 120_000)
})

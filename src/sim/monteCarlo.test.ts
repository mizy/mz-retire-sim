import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_HEALTH,
  DEFAULT_MONTE_CARLO,
  createPreset,
  createSeededRng,
  runMonteCarlo,
  runMonteCarloPresets,
  sampleHealthPath,
  simulate,
  type HealthInput,
  type SimInput,
  type SpendTier,
} from './index'

const FAST = { paths: 300, seed: 20_261_208 } as const

function baseInput(): SimInput {
  return createPreset('base')
}

function health(overrides: Partial<HealthInput>): HealthInput {
  return { ...DEFAULT_HEALTH, ...overrides }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('runMonteCarlo', () => {
  it('reproduces per-path results for the same seed and input', () => {
    const options = { ...FAST, includePathSummaries: true }
    const first = runMonteCarlo(baseInput(), options)
    const second = runMonteCarlo(baseInput(), options)

    expect(first.pathFingerprint).toBe(second.pathFingerprint)
    expect(first.pathSummaries).toEqual(second.pathSummaries)
    expect(first.fanChart).toEqual(second.fanChart)
    expect(first.terminal).toEqual(second.terminal)
    expect(first.depletion).toEqual(second.depletion)
    expect(first.health).toEqual(second.health)
    expect(first.successRate).toBe(second.successRate)
  })

  it('changes the path fingerprint when the seed changes', () => {
    const first = runMonteCarlo(baseInput(), { paths: FAST.paths, seed: 1 })
    const second = runMonteCarlo(baseInput(), { paths: FAST.paths, seed: 2 })

    expect(first.pathFingerprint).not.toBe(second.pathFingerprint)
  })

  it('keeps earlier paths stable when the path count grows', () => {
    const small = runMonteCarlo(baseInput(), {
      paths: 10,
      seed: 5,
      includePathSummaries: true,
    })
    const large = runMonteCarlo(baseInput(), {
      paths: 100,
      seed: 5,
      includePathSummaries: true,
    })

    expect(large.pathSummaries?.slice(0, 10)).toEqual(small.pathSummaries)
  })

  it('runs the three return tiers through the preset helper', () => {
    const entries = runMonteCarloPresets({ paths: 40, seed: 20261208 })

    expect(entries.map((entry) => entry.preset)).toEqual([
      'conservative',
      'base',
      'optimistic',
    ])
    expect(entries.every((entry) => entry.result.paths === 40)).toBe(true)
    expect(entries.every((entry) => entry.label.length > 0)).toBe(true)
  })

  it('never uses Math.random and does not mutate its input', () => {
    const input = baseInput()
    const snapshot = JSON.stringify(input)
    const spy = vi.spyOn(Math, 'random')

    runMonteCarlo(input, { paths: 25, seed: 7 })

    expect(spy).not.toHaveBeenCalled()
    expect(JSON.stringify(input)).toBe(snapshot)
  })

  it('keeps the financial stream independent from health parameters', () => {
    const withCareCosts = { ...baseInput(), health: { ...baseInput().health, careAnnualCost: 0 } }
    const healthy = runMonteCarlo(
      {
        ...withCareCosts,
        health: { ...withCareCosts.health, healthyLifeEndMean: 90, careProbability: 0.9 },
      },
      { paths: 20, seed: 3 },
    )
    const frail = runMonteCarlo(
      {
        ...withCareCosts,
        health: { ...withCareCosts.health, healthyLifeEndMean: 65, careProbability: 0.1 },
      },
      { paths: 20, seed: 3 },
    )

    expect(healthy.fanChart).toEqual(frail.fanChart)
    expect(healthy.terminal).toEqual(frail.terminal)
    expect(healthy.health.freeYears.p50).toBeGreaterThan(frail.health.freeYears.p50)
  })

  it('defaults to seed 20261208 and at least 10,000 paths', () => {
    expect(DEFAULT_MONTE_CARLO.seed).toBe(20_261_208)
    expect(DEFAULT_MONTE_CARLO.paths).toBeGreaterThanOrEqual(10_000)
  })

  it('keeps percentiles ordered across ages, terminal, and health', () => {
    const result = runMonteCarlo(baseInput(), FAST)

    for (const point of result.fanChart) {
      expect(point.p10).toBeLessThanOrEqual(point.p50)
      expect(point.p50).toBeLessThanOrEqual(point.p90)
    }
    for (const point of result.fanChartNominal) {
      expect(point.p10).toBeLessThanOrEqual(point.p50)
      expect(point.p50).toBeLessThanOrEqual(point.p90)
    }
    expect(result.terminal.p10).toBeLessThanOrEqual(result.terminal.p50)
    expect(result.terminal.p50).toBeLessThanOrEqual(result.terminal.p90)
    expect(result.health.freeYears.p10).toBeLessThanOrEqual(result.health.freeYears.p50)
    expect(result.health.freeYears.p50).toBeLessThanOrEqual(result.health.freeYears.p90)
    expect(result.health.careYears.p10).toBeLessThanOrEqual(result.health.careYears.p50)
    expect(result.health.careYears.p50).toBeLessThanOrEqual(result.health.careYears.p90)
  })

  it('reconciles success and depletion counts', () => {
    const result = runMonteCarlo(baseInput(), FAST)
    const depletionTotal = result.depletion.byAge.reduce((sum, bucket) => sum + bucket.count, 0)

    expect(result.successCount + result.depletion.failedPaths).toBe(result.paths)
    expect(depletionTotal).toBe(result.depletion.failedPaths)
    expect(result.depletion.failureRate).toBeCloseTo(1 - result.successRate, 10)
    expect(result.successAtTarget).toBe(result.successRate >= result.targetSuccessRate)
  })

  it('keeps guardrail spend factors inside the configured bounds', () => {
    const result = runMonteCarlo(baseInput(), FAST)

    expect(result.withdrawal.guardrailsEnabled).toBe(true)
    expect(result.withdrawal.minFinalSpendFactor).toBeGreaterThanOrEqual(0.7)
    expect(result.withdrawal.maxFinalSpendFactor).toBeLessThanOrEqual(1.3)
  })

  it('keeps the achievable spend tier monotonic across golden presets (spec §4.3)', () => {
    const tiers: SpendTier[] = ['home', 'nearby', 'travel']
    const highestTierRank = (preset: 'conservative' | 'base' | 'optimistic'): number => {
      let highest = -1
      tiers.forEach((spendTier, index) => {
        const result = runMonteCarlo(createPreset(preset), {
          paths: 10_000,
          seed: 20_261_208,
          spendTier,
        })
        if (result.successAtTarget) {
          highest = index
        }
      })
      return highest
    }

    // 2026-12-09 校准口径：保守无档、基准宅家、乐观周边（见 spec §4.2/§4.3）。
    expect(highestTierRank('conservative')).toBe(-1)
    expect(highestTierRank('base')).toBe(0)
    expect(highestTierRank('optimistic')).toBe(1)
  }, 120_000)

  it('runs the default 10,000-path budget', () => {
    const result = runMonteCarlo(baseInput())
    expect(result.paths).toBe(10_000)
    expect(result.fanChart).toHaveLength(60)
    expect(result.successRate).toBeGreaterThan(0)
    expect(result.successRate).toBeLessThan(1)
  }, 60_000)
})

describe('health dimension', () => {
  it('derives free years and care years from the sampled lifespan', () => {
    const sample = sampleHealthPath({
      health: health({
        healthyLifeEndMean: 78,
        healthyLifeEndSd: 0,
        lifestyleAdjustYears: 0,
        careProbability: 1,
        careYearsMean: 4,
        careYearsSd: 0,
      }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })

    expect(sample.healthyLifeEnd).toBe(78)
    expect(sample.freeYears).toBe(18)
    expect(sample.careStartAge).toBe(78)
    expect(sample.careYears).toBe(4)
    expect(sample.needsCare).toBe(true)
  })

  it('returns zero care years when the path never needs care', () => {
    const sample = sampleHealthPath({
      health: health({ careProbability: 0 }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })

    expect(sample.careYears).toBe(0)
    expect(sample.needsCare).toBe(false)
  })

  it('truncates healthy lifespan to [55, 100]', () => {
    const sample = sampleHealthPath({
      health: health({ healthyLifeEndMean: 130, healthyLifeEndSd: 0 }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })

    expect(sample.healthyLifeEnd).toBe(100)
    expect(sample.freeYears).toBe(40)
    expect(sample.careYears).toBe(0)
  })
})

describe('care costs and fee conventions', () => {
  it('makes care years more expensive when medical inflation is higher', () => {
    const base = baseInput()
    const make = (medicalInflation: number): SimInput => ({
      ...base,
      returns: {
        cash: { mean: 0, vol: 0 },
        bond: { mean: 0, vol: 0 },
        equity: { mean: 0, vol: 0 },
      },
      feeRate: 0,
      inflation: 0.02,
      health: health({
        healthyLifeEndMean: 78,
        healthyLifeEndSd: 0,
        careProbability: 1,
        careYearsMean: 5,
        careYearsSd: 0,
        careAnnualCost: 120_000,
        medicalInflation,
      }),
    })

    const low = runMonteCarlo(make(0.02), { paths: 1, seed: 99, guardrails: { enabled: false } })
    const high = runMonteCarlo(make(0.1), { paths: 1, seed: 99, guardrails: { enabled: false } })

    expect(high.terminal.p50).toBeLessThan(low.terminal.p50)
    expect(high.health.careYears.p50).toBe(5)
  })

  it('injects care cost into the deterministic path', () => {
    const input = baseInput()
    const withoutCare = simulate(input, { rng: createSeededRng(5) })
    const withCare = simulate(input, {
      rng: createSeededRng(5),
      care: { careStartAge: 60, careYears: 5 },
      guardrails: { enabled: false },
    })

    expect(withCare.healthOutcome?.careYears).toBe(5)
    expect(withCare.terminalAssets).toBeLessThan(withoutCare.terminalAssets)
    const careRow = withCare.rows.find((row) => row.age === 60)
    expect(careRow?.careCost).toBeGreaterThan(0)
  })

  it('charges fees only once: feeRate=0 beats feeRate>0 under the same return', () => {
    const input = baseInput()
    const noFee = simulate({ ...input, feeRate: 0 }, { rng: createSeededRng(11) })
    const withFee = simulate({ ...input, feeRate: 0.01 }, { rng: createSeededRng(11) })

    expect(noFee.terminalAssets).toBeGreaterThan(withFee.terminalAssets)
  })
})

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_GUARDRAILS,
  DEFAULT_HEALTH,
  SimInputError,
  applyGuardrails,
  createPreset,
  createSeededRng,
  runMonteCarlo,
  sampleHealthPath,
  scanEarliestRetireAge,
  simulate,
  validateGuardrailConfig,
  type HealthInput,
  type SimInput,
} from './index'

/**
 * 解析解与边界测试。
 *
 * 这里的基准场景刻意把所有非线性项关掉：收益率 0、通胀 0、费率 0、养老金 0、
 * 无大事件、guardrails 关闭、照护成本 0。此时资产变化 = 月储蓄 / 退休支出的
 * 简单加减，可以手算出精确答案，用来锁住引擎的现金流时点与耗尽判定。
 */
function analyticInput(overrides: Partial<SimInput> = {}): SimInput {
  return {
    id: 'analytic',
    label: '解析场景',
    currentAge: 60,
    planRetireAge: 60,
    endAge: 90,
    monthlyIncome: 0,
    monthlySaving: 0,
    monthlySpendNow: 0,
    monthlySpendRetireBase: 3_000,
    assets: { cash: 1_000_000, bond: 0, equity: 0 },
    returns: {
      cash: { mean: 0, vol: 0 },
      bond: { mean: 0, vol: 0 },
      equity: { mean: 0, vol: 0 },
    },
    inflation: 0,
    feeRate: 0,
    pension: { monthly: 0, startAge: 60, indexation: 0 },
    events: [],
    health: {
      ...DEFAULT_HEALTH,
      careProbability: 0,
      careAnnualCost: 0,
      medicalInflation: 0,
    },
    mc: { paths: 200, seed: 20_261_208 },
    targetSuccessRate: 0.85,
    guardrails: { enabled: false },
    ...overrides,
  }
}

function health(overrides: Partial<HealthInput>): HealthInput {
  return { ...DEFAULT_HEALTH, ...overrides }
}

/** 用于蒙特卡洛收敛的解析场景：成功 ⇔ 该路径不需要长期照护。 */
function convergenceInput(overrides: Partial<SimInput> = {}): SimInput {
  return analyticInput({
    currentAge: 60,
    planRetireAge: 60,
    endAge: 80,
    monthlySpendRetireBase: 3_000,
    assets: { cash: 1_000_000, bond: 0, equity: 0 },
    health: {
      ...DEFAULT_HEALTH,
      healthyLifeEndMean: 60,
      healthyLifeEndSd: 0,
      lifestyleAdjustYears: 0,
      careProbability: 0.5,
      careYearsMean: 5,
      careYearsSd: 0,
      careAnnualCost: 100_000,
      medicalInflation: 0,
    },
    ...overrides,
  })
}

describe('解析解：零收益 / 零通胀', () => {
  it('retired path equals assets minus monthly retirement spend, and exhausts at the analytic year', () => {
    const result = simulate(analyticInput())

    // 30 年 × 36,000 元/年 = 1,080,000 元；1,000,000 − 1,080,000 = −80,000。
    expect(result.rows).toHaveLength(30)
    expect(result.rows[0]?.startAssets).toBeCloseTo(1_000_000, 6)
    expect(result.rows[0]?.spend).toBeCloseTo(36_000, 6)
    expect(result.rows[0]?.endAssets).toBeCloseTo(964_000, 6)
    expect(result.terminalAssets).toBeCloseTo(-80_000, 6)
    expect(result.terminalRealAssets).toBeCloseTo(-80_000, 6)

    // 零通胀时 real* 必须与名义值逐项相等（引擎不重复折算）。
    for (const row of result.rows) {
      expect(row.realEndAssets).toBeCloseTo(row.endAssets, 6)
      expect(row.realSpend).toBeCloseTo(row.spend, 6)
      expect(row.realInvestmentReturn).toBeCloseTo(row.investmentReturn, 6)
      expect(row.investmentReturn).toBeCloseTo(0, 6)
      expect(row.fees).toBeCloseTo(0, 6)
    }

    // 1,000,000 / 3,000 = 333.33 个月 → 第 27 个年度（87 岁）内首次转负。
    expect(result.success).toBe(false)
    expect(result.firstShortfallAge).toBe(87)
    expect(result.depletionAge).toBe(87)
    expect(result.rows[26]?.shortfall).toBe(false)
    expect(result.rows[27]?.shortfall).toBe(true)
  })

  it('work-period saving and retirement spending cancel exactly at the horizon', () => {
    const result = simulate(
      analyticInput({
        currentAge: 60,
        planRetireAge: 70,
        endAge: 80,
        monthlyIncome: 5_000,
        monthlySpendNow: 4_000,
        monthlySaving: 1_000,
        monthlySpendRetireBase: 1_000,
        assets: { cash: 0, bond: 0, equity: 0 },
      }),
    )

    // 工作期 10 年 × 12,000 元 = 120,000；退休期 10 年 × 12,000 元 = 120,000。
    const retirementRow = result.rows.find((row) => row.age === 70)
    expect(retirementRow?.startAssets).toBeCloseTo(120_000, 6)
    expect(retirementRow?.withdrawalRate).toBeCloseTo(12_000 / 120_000, 10)
    expect(result.rows[0]?.withdrawalRate).toBe(0)
    expect(result.terminalAssets).toBeCloseTo(0, 6)
    expect(result.terminalRealAssets).toBeCloseTo(0, 6)
    expect(result.firstShortfallAge).toBeNull()
    expect(result.success).toBe(true)
    // 期末恰好为 0：从未出现负资产，所以 success=true，但 depleted 仍标记为 true。
    expect(result.rows.at(-1)?.depleted).toBe(true)
  })

  it('does not mark success=false when the portfolio lands exactly on zero', () => {
    const result = simulate(
      analyticInput({
        assets: { cash: 1_080_000, bond: 0, equity: 0 },
      }),
    )

    expect(result.terminalAssets).toBeCloseTo(0, 6)
    expect(result.firstShortfallAge).toBeNull()
    expect(result.success).toBe(true)
    expect(result.rows.every((row) => row.shortfall === false)).toBe(true)
    expect(result.rows.at(-1)?.depleted).toBe(true)
  })

  it('Monte Carlo with zero volatility reproduces the analytic path exactly', () => {
    const input = analyticInput()
    const single = simulate(input)
    const mc = runMonteCarlo(input, { paths: 50, seed: 20_261_208 })

    expect(mc.successRate).toBe(0)
    expect(mc.depletion.failedPaths).toBe(50)
    expect(mc.depletion.p10).toBe(87)
    expect(mc.depletion.p50).toBe(87)
    expect(mc.depletion.p90).toBe(87)
    for (const point of mc.fanChart) {
      expect(point.p10).toBeCloseTo(point.p50, 6)
      expect(point.p50).toBeCloseTo(point.p90, 6)
    }
    expect(mc.terminal.p10).toBeCloseTo(single.terminalRealAssets, 2)
    expect(mc.terminal.p50).toBeCloseTo(single.terminalRealAssets, 2)
    expect(mc.terminal.p90).toBeCloseTo(single.terminalRealAssets, 2)
  })
})

describe('大事件现金流', () => {
  it('deducts a one-time event at the start of the specified age', () => {
    const result = simulate(
      analyticInput({
        currentAge: 60,
        planRetireAge: 60,
        endAge: 65,
        monthlySpendRetireBase: 0,
        assets: { cash: 500_000, bond: 0, equity: 0 },
        events: [{ label: '一次性支出', age: 62, amount: -200_000 }],
      }),
    )

    const before = result.rows.find((row) => row.age === 61)
    const eventRow = result.rows.find((row) => row.age === 62)

    expect(before?.endAssets).toBeCloseTo(500_000, 6)
    expect(eventRow?.startAssets).toBeCloseTo(500_000, 6)
    expect(eventRow?.events).toBe(-200_000)
    expect(eventRow?.endAssets).toBeCloseTo(300_000, 6)
    expect(result.success).toBe(true)
    expect(result.firstShortfallAge).toBeNull()
    expect(result.terminalAssets).toBeCloseTo(300_000, 6)
  })

  it('marks the event year as depleted when the event overdraws assets', () => {
    const result = simulate(
      analyticInput({
        currentAge: 60,
        planRetireAge: 60,
        endAge: 65,
        monthlySpendRetireBase: 0,
        assets: { cash: 100_000, bond: 0, equity: 0 },
        events: [{ label: '大额支出', age: 62, amount: -200_000 }],
      }),
    )

    const eventRow = result.rows.find((row) => row.age === 62)
    expect(eventRow?.events).toBe(-200_000)
    expect(eventRow?.endAssets).toBeCloseTo(-100_000, 6)
    expect(eventRow?.shortfall).toBe(true)
    expect(result.success).toBe(false)
    expect(result.firstShortfallAge).toBe(62)
    expect(result.depletionAge).toBe(62)
    expect(result.rows.find((row) => row.age === 61)?.shortfall).toBe(false)
  })

  it('expands repeat events with everyYears spacing', () => {
    const result = simulate(
      analyticInput({
        currentAge: 60,
        planRetireAge: 60,
        endAge: 67,
        monthlySpendRetireBase: 0,
        assets: { cash: 500_000, bond: 0, equity: 0 },
        events: [
          {
            label: '周期性支出',
            age: 61,
            amount: -50_000,
            repeat: { everyYears: 2, times: 3 },
          },
        ],
      }),
    )

    const eventYears = result.rows.filter((row) => row.events !== 0).map((row) => row.age)
    expect(eventYears).toEqual([61, 63, 65])
    for (const age of eventYears) {
      expect(result.rows.find((row) => row.age === age)?.events).toBe(-50_000)
    }
    expect(result.terminalAssets).toBeCloseTo(350_000, 6)
  })
})

describe('guardrails 边界', () => {
  const config = DEFAULT_GUARDRAILS
  const initial = 0.04

  it('cuts and raises spend by exactly one step, never leaving [min, max]', () => {
    const cut = applyGuardrails({
      config,
      spendFactor: 1,
      initialWithdrawalRate: initial,
      currentWithdrawalRate: initial * config.upperBand + 1e-9,
    })
    expect(cut.action).toBe('cut')
    expect(cut.spendFactor).toBeCloseTo(0.9, 10)

    const raise = applyGuardrails({
      config,
      spendFactor: 1,
      initialWithdrawalRate: initial,
      currentWithdrawalRate: initial * config.lowerBand - 1e-9,
    })
    expect(raise.action).toBe('raise')
    expect(raise.spendFactor).toBeCloseTo(1.1, 10)

    const atFloor = applyGuardrails({
      config,
      spendFactor: config.minSpendFactor,
      initialWithdrawalRate: initial,
      currentWithdrawalRate: initial * 2,
    })
    expect(atFloor.spendFactor).toBe(config.minSpendFactor)

    const atCeiling = applyGuardrails({
      config,
      spendFactor: config.maxSpendFactor,
      initialWithdrawalRate: initial,
      currentWithdrawalRate: 0,
    })
    expect(atCeiling.spendFactor).toBe(config.maxSpendFactor)
  })

  it('is a no-op when disabled or before an initial withdrawal rate exists', () => {
    expect(
      applyGuardrails({
        config: { ...config, enabled: false },
        spendFactor: 1,
        initialWithdrawalRate: initial,
        currentWithdrawalRate: initial * 3,
      }),
    ).toEqual({ spendFactor: 1, action: 'none' })

    expect(
      applyGuardrails({
        config,
        spendFactor: 1,
        initialWithdrawalRate: 0,
        currentWithdrawalRate: initial * 3,
      }),
    ).toEqual({ spendFactor: 1, action: 'none' })
  })

  it('respects custom bounds and rejects inverted min/max', () => {
    const custom = { ...config, minSpendFactor: 0.8, maxSpendFactor: 1.2, adjustStep: 0.25 }
    const cut = applyGuardrails({
      config: custom,
      spendFactor: 1,
      initialWithdrawalRate: initial,
      currentWithdrawalRate: initial * 3,
    })
    expect(cut.spendFactor).toBeCloseTo(0.8, 10)

    const raise = applyGuardrails({
      config: custom,
      spendFactor: 1,
      initialWithdrawalRate: initial,
      currentWithdrawalRate: 0,
    })
    expect(raise.spendFactor).toBeCloseTo(1.2, 10)

    expect(() =>
      validateGuardrailConfig({ ...config, minSpendFactor: 1.3, maxSpendFactor: 1.1 }),
    ).toThrow(SimInputError)
  })

  it('keeps the simulated final spend factor inside the configured bounds', () => {
    const result = simulate(createPreset('conservative'), {
      guardrails: { minSpendFactor: 0.8, maxSpendFactor: 1.2 },
    })
    expect(result.finalSpendFactor).toBeGreaterThanOrEqual(0.8)
    expect(result.finalSpendFactor).toBeLessThanOrEqual(1.2)
  })
})

describe('健康寿命边界', () => {
  it('clamps sampled healthy lifespan to [55, 100]', () => {
    const high = sampleHealthPath({
      health: health({ healthyLifeEndMean: 130, healthyLifeEndSd: 0 }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })
    const low = sampleHealthPath({
      health: health({ healthyLifeEndMean: 10, healthyLifeEndSd: 0 }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })

    expect(high.healthyLifeEnd).toBe(100)
    expect(low.healthyLifeEnd).toBe(55)
  })

  it('derives free years as max(0, healthyLifeEnd − retireAge)', () => {
    const beforeRetirement = sampleHealthPath({
      health: health({ healthyLifeEndMean: 55, healthyLifeEndSd: 0 }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })
    const afterRetirement = sampleHealthPath({
      health: health({ healthyLifeEndMean: 82, healthyLifeEndSd: 0 }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })

    expect(beforeRetirement.freeYears).toBe(0)
    expect(afterRetirement.freeYears).toBe(22)
  })

  it('truncates care years to the remaining simulation horizon', () => {
    const sample = sampleHealthPath({
      health: health({
        healthyLifeEndMean: 70,
        healthyLifeEndSd: 0,
        careProbability: 1,
        careYearsMean: 20,
        careYearsSd: 0,
      }),
      retireAge: 60,
      endAge: 75,
      rng: createSeededRng(1),
    })

    expect(sample.careStartAge).toBe(70)
    expect(sample.freeYears).toBe(10)
    expect(sample.careYears).toBe(5)
    expect(sample.needsCare).toBe(true)
  })

  it('keeps healthy-life and care boundaries coherent when healthyLifeEnd exceeds endAge', () => {
    // spec §1 Q4 / methodology §6.1：healthyLifeEnd 按 [55,100] 截断，允许超过模拟终点；
    // 但照护开始年龄与照护年数必须被 endAge 截断，freeYears 不因模拟终点而改写。
    const sample = sampleHealthPath({
      health: health({
        healthyLifeEndMean: 100,
        healthyLifeEndSd: 0,
        careProbability: 1,
        careYearsMean: 10,
        careYearsSd: 0,
      }),
      retireAge: 60,
      endAge: 95,
      rng: createSeededRng(1),
    })

    expect(sample.healthyLifeEnd).toBe(100)
    expect(sample.freeYears).toBe(40)
    expect(sample.careStartAge).toBe(95)
    expect(sample.careYears).toBe(0)
    expect(sample.needsCare).toBe(false)
  })

  it('produces bounded samples across many seeds', () => {
    const settings = health({})
    for (let seed = 0; seed < 500; seed += 1) {
      const sample = sampleHealthPath({
        health: settings,
        retireAge: 60,
        endAge: 95,
        rng: createSeededRng(seed),
      })
      expect(sample.healthyLifeEnd).toBeGreaterThanOrEqual(55)
      expect(sample.healthyLifeEnd).toBeLessThanOrEqual(100)
      expect(sample.freeYears).toBe(Math.max(0, sample.healthyLifeEnd - 60))
      expect(sample.careStartAge).toBeLessThanOrEqual(95)
      expect(sample.careYears).toBeGreaterThanOrEqual(0)
      expect(sample.careYears).toBeLessThanOrEqual(95 - sample.careStartAge)
    }
  })

  it('echoes freeYears through simulate(healthOutcome)', () => {
    const result = simulate(createPreset('base'), {
      retireAge: 55,
      care: { healthyLifeEnd: 80, careStartAge: 80, careYears: 0 },
    })
    expect(result.healthOutcome?.healthyLifeEnd).toBe(80)
    expect(result.healthOutcome?.freeYears).toBe(25)
    expect(result.healthOutcome?.needsCare).toBe(false)
  })
})

describe('seed 复现', () => {
  it('reproduces the earliest-retirement scan for the same seed and input', () => {
    const input = createPreset('base')
    const options = { paths: 32, seed: 777, from: 50, to: 60, step: 2 } as const
    const first = scanEarliestRetireAge(input, options)
    const second = scanEarliestRetireAge(input, options)
    const otherSeed = scanEarliestRetireAge(input, { ...options, seed: 778 })

    expect(second.scanFingerprint).toBe(first.scanFingerprint)
    expect(second.successByAge).toEqual(first.successByAge)
    expect(second.percentiles).toEqual(first.percentiles)
    expect(second.earliestAgeDistribution).toEqual(first.earliestAgeDistribution)
    expect(otherSeed.scanFingerprint).not.toBe(first.scanFingerprint)
  })

  it('reproduces per-path Monte Carlo summaries for the same seed', () => {
    const input = createPreset('base')
    const options = { paths: 80, seed: 12_345, includePathSummaries: true } as const
    const first = runMonteCarlo(input, options)
    const second = runMonteCarlo(input, options)

    expect(second.pathFingerprint).toBe(first.pathFingerprint)
    expect(second.pathSummaries).toEqual(first.pathSummaries)
    expect(second.successRate).toBe(first.successRate)
    expect(second.depletion).toEqual(first.depletion)
  })
})

describe('蒙特卡洛收敛（已知解析场景）', () => {
  it('converges to the analytic success probability 0.5', () => {
    const paths = 4_000
    const result = runMonteCarlo(convergenceInput(), { paths, seed: 20_261_208 })
    const standardError = Math.sqrt((0.5 * 0.5) / paths)
    const tolerance = 4 * standardError

    expect(Math.abs(result.successRate - 0.5)).toBeLessThanOrEqual(tolerance)
    expect(Math.abs(result.health.careShare - 0.5)).toBeLessThanOrEqual(tolerance)
    expect(result.successCount + result.depletion.failedPaths).toBe(paths)
    expect(result.successRate + result.depletion.failureRate).toBeCloseTo(1, 10)

    // 两条确定性分支的期末资产：无需照护 280,000；需照护 −220,000。
    expect(result.terminal.p10).toBeCloseTo(-220_000, 2)
    expect(result.terminal.p90).toBeCloseTo(280_000, 2)
  })

  it('hits the analytic depletion age when every path needs care', () => {
    const result = runMonteCarlo(
      convergenceInput({
        health: {
          ...convergenceInput().health,
          careProbability: 1,
        },
      }),
      { paths: 200, seed: 20_261_208 },
    )

    expect(result.successRate).toBe(0)
    expect(result.depletion.p50).toBe(73)
    expect(result.terminal.p10).toBeCloseTo(-220_000, 2)
    expect(result.terminal.p50).toBeCloseTo(-220_000, 2)
    expect(result.terminal.p90).toBeCloseTo(-220_000, 2)
  })

  it('reports 100% success when care is disabled', () => {
    const result = runMonteCarlo(
      convergenceInput({
        health: {
          ...convergenceInput().health,
          careProbability: 0,
        },
      }),
      { paths: 200, seed: 20_261_208 },
    )

    expect(result.successRate).toBe(1)
    expect(result.depletion.failedPaths).toBe(0)
    expect(result.depletion.p10).toBeNull()
    expect(result.terminal.p10).toBeCloseTo(280_000, 2)
    expect(result.terminal.p50).toBeCloseTo(280_000, 2)
    expect(result.terminal.p90).toBeCloseTo(280_000, 2)
  })
})

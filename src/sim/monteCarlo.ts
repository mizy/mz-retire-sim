import { SimInputError } from './errors'
import { resolveGuardrails } from './guardrails'
import { sampleHealthPath } from './health'
import { PRESET_IDS, createPreset } from './presets'
import { createSeededRng, deriveStreamSeed } from './rng'
import { ENGINE_VERSION, simulateNormalized } from './simulate'
import { normalizeSimInput } from './validation'
import type {
  AssetPercentilePoint,
  DepletionBucket,
  DepletionSummary,
  HealthSummary,
  MonteCarloPathSummary,
  MonteCarloResult,
  MonteCarloRunOptions,
  PercentileTriple,
  PresetId,
  PresetMonteCarloEntry,
  SimInput,
  WithdrawalSummary,
} from './types'

/**
 * 蒙特卡洛：同一输入跑 paths 条独立路径，聚合成功率、资产分位数、
 * 耗尽年龄分布与健康维度。
 *
 * 可复现性契约：
 * - 不使用 Math.random；每条路径的财务流/健康流分别由
 *   deriveStreamSeed(seed, `finance:${i}`) / `health:${i}` 派生。
 * - 同一 seed + 同一 SimInput + 同一实现 → 逐路径一致（pathFingerprint 相同）。
 * - 路径 seed 与候选退休年龄无关，后续做「最早退休年龄」扫描时可复用同一组冲击
 *   （common random numbers）。
 *
 * 纯函数：不读 DOM/文件/网络/系统时间，不修改入参。
 */
export function runMonteCarlo(
  input: SimInput,
  options: MonteCarloRunOptions = {},
): MonteCarloResult {
  const normalized = normalizeSimInput(input)
  const seed = options.seed ?? normalized.mc.seed
  const paths = options.paths ?? normalized.mc.paths
  if (!Number.isSafeInteger(seed)) {
    throw new SimInputError('mc.seed', 'seed 必须是安全整数')
  }
  if (!Number.isInteger(paths) || paths < 1 || paths > 1_000_000) {
    throw new SimInputError('mc.paths', 'paths 必须是 1 到 1,000,000 之间的整数')
  }

  const retireAge = options.retireAge ?? normalized.planRetireAge
  const spendTier = options.spendTier ?? 'home'
  if (
    !Number.isInteger(retireAge) ||
    retireAge < normalized.currentAge ||
    retireAge > normalized.endAge
  ) {
    throw new SimInputError(
      'retireAge',
      `退休年龄 ${retireAge} 必须是 ${normalized.currentAge} 到 ${normalized.endAge} 之间的整数`,
    )
  }

  const targetSuccessRate = options.targetSuccessRate ?? normalized.targetSuccessRate
  if (!Number.isFinite(targetSuccessRate) || targetSuccessRate <= 0 || targetSuccessRate > 1) {
    throw new SimInputError('targetSuccessRate', '目标成功率必须在 (0, 1] 之间')
  }

  // 提前校验 guardrails，避免跑到一半才抛错。
  const guardrails = resolveGuardrails({ ...normalized.guardrails, ...options.guardrails })
  const years = normalized.endAge - normalized.currentAge
  const includePathSummaries = options.includePathSummaries === true

  const realByYear: number[][] = Array.from({ length: years }, () => [])
  const nominalByYear: number[][] = Array.from({ length: years }, () => [])
  const terminalReal: number[] = []
  const terminalNominal: number[] = []
  const finalSpendFactors: number[] = []
  const healthyLifeEnds: number[] = []
  const freeYearsValues: number[] = []
  const careYearsValues: number[] = []
  const careYearsIfNeeded: number[] = []
  const depletionCounts = new Map<number, number>()
  const pathSummaries: MonteCarloPathSummary[] = []
  let successCount = 0
  let careCount = 0
  let fingerprint = 0x811c9dc5

  for (let index = 0; index < paths; index += 1) {
    const healthSample = sampleHealthPath({
      health: normalized.health,
      retireAge,
      endAge: normalized.endAge,
      rng: createSeededRng(deriveStreamSeed(seed, `health:${index}`)),
    })

    const result = simulateNormalized(normalized, {
      retireAge,
      spendTier: options.spendTier,
      targetSuccessRate,
      guardrails: options.guardrails,
      rng: createSeededRng(deriveStreamSeed(seed, `finance:${index}`)),
      care: {
        healthyLifeEnd: healthSample.healthyLifeEnd,
        careStartAge: healthSample.careStartAge,
        careYears: healthSample.careYears,
      },
    })

    if (result.success) {
      successCount += 1
    } else if (result.depletionAge !== null) {
      depletionCounts.set(
        result.depletionAge,
        (depletionCounts.get(result.depletionAge) ?? 0) + 1,
      )
    }

    for (let yearIndex = 0; yearIndex < years; yearIndex += 1) {
      const row = result.rows[yearIndex]
      if (!row) {
        throw new Error(`引擎不变量被破坏：路径 ${index} 缺少 ${yearIndex} 年的年度结果`)
      }
      realByYear[yearIndex]!.push(row.realEndAssets)
      nominalByYear[yearIndex]!.push(row.endAssets)
    }

    terminalReal.push(result.terminalRealAssets)
    terminalNominal.push(result.terminalAssets)
    finalSpendFactors.push(result.finalSpendFactor)
    healthyLifeEnds.push(healthSample.healthyLifeEnd)
    freeYearsValues.push(healthSample.freeYears)
    careYearsValues.push(healthSample.careYears)
    if (healthSample.needsCare) {
      careCount += 1
      careYearsIfNeeded.push(healthSample.careYears)
    }

    const roundedTerminalReal = round2(result.terminalRealAssets)
    const roundedTerminalNominal = round2(result.terminalAssets)
    const roundedFreeYears = round2(healthSample.freeYears)
    const roundedCareYears = round2(healthSample.careYears)
    const roundedSpendFactor = round(result.finalSpendFactor, 3)

    fingerprint = fnv1aUpdate(
      fingerprint,
      `${index}:${result.success ? 1 : 0}:${result.depletionAge ?? -1}:${roundedTerminalReal}:${roundedTerminalNominal}:${roundedFreeYears}:${roundedCareYears}:${roundedSpendFactor};`,
    )

    if (includePathSummaries) {
      pathSummaries.push({
        index,
        success: result.success,
        depletionAge: result.depletionAge,
        terminalAssets: roundedTerminalNominal,
        terminalRealAssets: roundedTerminalReal,
        freeYears: roundedFreeYears,
        careYears: roundedCareYears,
        finalSpendFactor: roundedSpendFactor,
      })
    }
  }

  const successRate = successCount / paths
  const depletionAges = [...depletionCounts.keys()].sort((left, right) => left - right)
  const depletion: DepletionSummary = {
    failedPaths: paths - successCount,
    failureRate: (paths - successCount) / paths,
    byAge: depletionAges.map<DepletionBucket>((age) => {
      const count = depletionCounts.get(age) ?? 0
      return {
        age,
        count,
        share: paths - successCount > 0 ? count / (paths - successCount) : 0,
      }
    }),
    ...depletionPercentiles(depletionAges, depletionCounts, paths - successCount),
  }

  const health: HealthSummary = {
    medicalInflation: normalized.health.medicalInflation,
    careProbability: normalized.health.careProbability,
    healthyLifeEnd: percentileTriple(healthyLifeEnds),
    freeYears: percentileTriple(freeYearsValues),
    careYears: percentileTriple(careYearsValues),
    careYearsIfNeeded:
      careYearsIfNeeded.length > 0 ? percentileTriple(careYearsIfNeeded) : null,
    careShare: careCount / paths,
    meanFreeYears: mean(freeYearsValues),
    meanCareYears: mean(careYearsValues),
  }

  const withdrawal: WithdrawalSummary = {
    strategy: 'fixed-real-plus-guardrails',
    guardrailsEnabled: guardrails.enabled,
    meanFinalSpendFactor: round(mean(finalSpendFactors), 4),
    minFinalSpendFactor: finalSpendFactors.reduce(
      (lowest, value) => Math.min(lowest, value),
      Number.POSITIVE_INFINITY,
    ),
    maxFinalSpendFactor: finalSpendFactors.reduce(
      (highest, value) => Math.max(highest, value),
      Number.NEGATIVE_INFINITY,
    ),
  }

  const fanChart = buildFanChart(realByYear, normalized.currentAge)
  const fanChartNominal = buildFanChart(nominalByYear, normalized.currentAge)

  return {
    seed,
    paths,
    retireAge,
    spendTier,
    targetSuccessRate,
    successCount,
    successRate,
    successAtTarget: successRate >= targetSuccessRate,
    fanChart,
    fanChartNominal,
    terminal: percentileTriple(terminalReal),
    terminalNominal: percentileTriple(terminalNominal),
    depletion,
    health,
    withdrawal,
    pathFingerprint: (fingerprint >>> 0).toString(16).padStart(8, '0'),
    ...(includePathSummaries ? { pathSummaries } : {}),
    meta: {
      engineVersion: ENGINE_VERSION,
      startAge: normalized.currentAge,
      endAge: normalized.endAge,
      paths,
      seed,
      deterministic: true,
      includesPathSummaries: includePathSummaries,
    },
  }
}

export type MonteCarloPresetOptions = Omit<MonteCarloRunOptions, 'retireAge'>

/**
 * 对保守/基准/乐观三个预设分别跑蒙特卡洛（收益率档位来自 presets.ts）。
 * options.seed / options.paths 会统一覆盖三个场景；默认各走 input.mc 的 10,000 / 20261208。
 */
export function runMonteCarloPresets(
  options: MonteCarloPresetOptions = {},
): PresetMonteCarloEntry[] {
  return PRESET_IDS.map<PresetMonteCarloEntry>((preset: PresetId) => {
    const input = createPreset(preset)
    return {
      preset,
      label: input.label ?? preset,
      result: runMonteCarlo(input, options),
    }
  })
}

/* -------------------------------------------------------------------------- */
/* 内部工具                                                                     */
/* -------------------------------------------------------------------------- */

function buildFanChart(valuesByYear: number[][], startAge: number): AssetPercentilePoint[] {
  return valuesByYear.map((values, yearIndex) => ({
    age: startAge + yearIndex,
    ...percentileTriple(values),
  }))
}

function percentileTriple(values: number[]): PercentileTriple {
  const sorted = [...values].sort((left, right) => left - right)
  return {
    p10: round2(quantileSorted(sorted, 0.1)),
    p50: round2(quantileSorted(sorted, 0.5)),
    p90: round2(quantileSorted(sorted, 0.9)),
  }
}

/** 线性插值分位数（与常见 percentile 的 type-7 口径一致）。 */
function quantileSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) {
    return Number.NaN
  }
  if (sorted.length === 1) {
    return sorted[0] ?? Number.NaN
  }
  const position = (sorted.length - 1) * p
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const lowerValue = sorted[lower]
  const upperValue = sorted[upper]
  if (lowerValue === undefined || upperValue === undefined) {
    return Number.NaN
  }
  if (lower === upper) {
    return lowerValue
  }
  return lowerValue + (upperValue - lowerValue) * (position - lower)
}

function depletionPercentiles(
  ages: number[],
  counts: Map<number, number>,
  failedPaths: number,
): Pick<DepletionSummary, 'p10' | 'p50' | 'p90'> {
  if (failedPaths === 0 || ages.length === 0) {
    return { p10: null, p50: null, p90: null }
  }
  // 把直方图展开成分位数输入；失败路径数上限 1,000,000，MVP 默认 1 万，可接受。
  const expanded: number[] = []
  for (const age of ages) {
    const count = counts.get(age) ?? 0
    for (let index = 0; index < count; index += 1) {
      expanded.push(age)
    }
  }
  return {
    p10: round2(quantileSorted(expanded, 0.1)),
    p50: round2(quantileSorted(expanded, 0.5)),
    p90: round2(quantileSorted(expanded, 0.9)),
  }
}

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0
  }
  let total = 0
  for (const value of values) {
    total += value
  }
  return total / values.length
}

function round2(value: number): number {
  return round(value, 2)
}

function round(value: number, digits: number): number {
  if (!Number.isFinite(value)) {
    return value
  }
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}

function fnv1aUpdate(hash: number, text: string): number {
  let next = hash >>> 0
  for (let index = 0; index < text.length; index += 1) {
    next ^= text.charCodeAt(index)
    next = Math.imul(next, 0x01000193) >>> 0
  }
  return next
}



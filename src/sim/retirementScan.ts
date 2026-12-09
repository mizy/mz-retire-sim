import { SimInputError } from './errors'
import { sampleHealthPath } from './health'
import { createSeededRng, deriveStreamSeed } from './rng'
import { simulateNormalized } from './simulate'
import { normalizeSimInput } from './validation'
import type {
  CarePlan,
  EarliestAgeBucket,
  EarliestRetireAgeScan,
  EarliestRetireAgeScanOptions,
  SimInput,
  SpendTier,
  SuccessByAgePoint,
} from './types'

const DEFAULT_SCAN_PATHS = 2_000

/**
 * 最早退休年龄扫描（引擎唯一实现；CLI 与 UI 共用）。
 *
 * 契约：
 * - 对候选中每个整数年龄跑同一组 seeded 路径（共同随机数）；
 * - 逐路径记录首次可行的退休年龄，得到“最早可行年龄”分布；
 * - 聚合成功率-年龄曲线，并给出首个达到目标成功率的年龄；
 * - 分位数只在可行路径内计算，全部候选年龄都失败的路径单列 infeasible。
 *
 * 纯函数：不读 DOM / 文件 / 网络 / 系统时间，不修改入参。
 *
 * 性能说明（不改变结果）：同一路径的照护计划与退休年龄无关，预先抽样一次复用到
 * 所有候选年龄，避免每个候选年龄重复抽样健康流；每个候选年龄仍完整推演所有
 * 扫描路径，保证 successByAge 与逐年龄蒙特卡洛口径逐一一致。
 */
export function scanEarliestRetireAge(
  input: SimInput,
  options: EarliestRetireAgeScanOptions = {},
): EarliestRetireAgeScan {
  const normalized = normalizeSimInput(input)
  const seed = options.seed ?? normalized.mc.seed
  const paths = options.paths ?? Math.min(normalized.mc.paths, DEFAULT_SCAN_PATHS)
  const from = options.from ?? normalized.currentAge
  const to = options.to ?? Math.min(normalized.endAge - 1, normalized.planRetireAge + 20)
  const step = options.step ?? 1
  const targetSuccessRate = options.targetSuccessRate ?? normalized.targetSuccessRate
  const spendTier: SpendTier = options.spendTier ?? 'home'

  if (!Number.isSafeInteger(seed)) {
    throw new SimInputError('mc.seed', 'seed 必须是安全整数')
  }
  if (!Number.isInteger(paths) || paths < 1 || paths > 1_000_000) {
    throw new SimInputError('paths', '扫描路径数必须是 1 到 1,000,000 之间的整数')
  }
  if (!Number.isInteger(from) || from < normalized.currentAge) {
    throw new SimInputError('scan.from', `扫描起点不能小于当前年龄 ${normalized.currentAge}`)
  }
  if (!Number.isInteger(to) || to > normalized.endAge - 1) {
    throw new SimInputError('scan.to', `扫描终点不能大于 ${normalized.endAge - 1}（模拟终点前一年）`)
  }
  if (!Number.isInteger(step) || step < 1) {
    throw new SimInputError('scan.step', '扫描步长必须是 ≥ 1 的整数')
  }
  if (from > to) {
    throw new SimInputError('scan.from', `扫描起点 ${from} 不能大于终点 ${to}`)
  }
  if (!Number.isFinite(targetSuccessRate) || targetSuccessRate <= 0 || targetSuccessRate > 1) {
    throw new SimInputError('targetSuccessRate', '目标成功率必须在 (0, 1] 之间')
  }

  const ages: number[] = []
  for (let age = from; age <= to; age += step) {
    ages.push(age)
  }
  if (ages.length === 0) {
    throw new SimInputError('scan', '最早退休年龄扫描没有候选年龄')
  }

  // 照护计划只取决于健康随机流和模拟终点，与候选退休年龄无关。
  const carePlans: CarePlan[] = Array.from({ length: paths }, (_unused, index) => {
    const sample = sampleHealthPath({
      health: normalized.health,
      retireAge: normalized.planRetireAge,
      endAge: normalized.endAge,
      rng: createSeededRng(deriveStreamSeed(seed, `health:${index}`)),
    })
    return {
      healthyLifeEnd: sample.healthyLifeEnd,
      careStartAge: sample.careStartAge,
      careYears: sample.careYears,
    }
  })

  const earliestByPath: Array<number | null> = new Array<number | null>(paths).fill(null)
  const successByAge: SuccessByAgePoint[] = []

  ages.forEach((age, index) => {
    let successCount = 0
    for (let pathIndex = 0; pathIndex < paths; pathIndex += 1) {
      const result = simulateNormalized(normalized, {
        retireAge: age,
        spendTier,
        targetSuccessRate,
        rng: createSeededRng(deriveStreamSeed(seed, `finance:${pathIndex}`)),
        care: carePlans[pathIndex],
      })
      if (result.success) {
        successCount += 1
        if (earliestByPath[pathIndex] === null) {
          earliestByPath[pathIndex] = age
        }
      }
    }
    successByAge.push({
      age,
      successCount,
      successRate: round(successCount / paths, 6),
    })
    options.onProgress?.(index + 1, ages.length)
  })

  const ageCounts = new Map<number, number>()
  const feasibleAges: number[] = []
  let infeasibleCount = 0
  for (const age of earliestByPath) {
    if (age === null) {
      infeasibleCount += 1
      continue
    }
    feasibleAges.push(age)
    ageCounts.set(age, (ageCounts.get(age) ?? 0) + 1)
  }
  feasibleAges.sort((left, right) => left - right)

  const earliestAgeDistribution: EarliestAgeBucket[] = [...ageCounts.keys()]
    .sort((left, right) => left - right)
    .map((age) => {
      const count = ageCounts.get(age) ?? 0
      return { age, count, share: round(count / paths, 6) }
    })

  const targetEntry = successByAge.find((entry) => entry.successRate >= targetSuccessRate)

  return {
    targetSuccessRate,
    scan: { from, to, step, paths },
    successByAge,
    earliestAgeDistribution,
    infeasible: {
      count: infeasibleCount,
      share: round(infeasibleCount / paths, 6),
    },
    feasibleShare: round(feasibleAges.length / paths, 6),
    percentiles: {
      basis: 'feasible-paths',
      p10: feasibleAges.length > 0 ? round(quantile(feasibleAges, 0.1), 2) : null,
      p50: feasibleAges.length > 0 ? round(quantile(feasibleAges, 0.5), 2) : null,
      p90: feasibleAges.length > 0 ? round(quantile(feasibleAges, 0.9), 2) : null,
    },
    targetAge: targetEntry?.age ?? null,
    scanFingerprint: fingerprintEarliest(earliestByPath),
  }
}

function quantile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) {
    return Number.NaN
  }
  if (sortedValues.length === 1) {
    return sortedValues[0] ?? Number.NaN
  }
  const position = (sortedValues.length - 1) * p
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const lowerValue = sortedValues[lower]
  const upperValue = sortedValues[upper]
  if (lowerValue === undefined || upperValue === undefined) {
    return Number.NaN
  }
  if (lower === upper) {
    return lowerValue
  }
  return lowerValue + (upperValue - lowerValue) * (position - lower)
}

function round(value: number, digits: number): number {
  if (!Number.isFinite(value)) {
    return value
  }
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}

function fingerprintEarliest(values: Array<number | null>): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < values.length; index += 1) {
    const text = `${index}:${values[index] ?? -1};`
    for (let charIndex = 0; charIndex < text.length; charIndex += 1) {
      hash ^= text.charCodeAt(charIndex)
      hash = Math.imul(hash, 0x01000193) >>> 0
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

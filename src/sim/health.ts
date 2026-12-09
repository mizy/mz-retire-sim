import { createGaussianSampler } from './rng'
import type { HealthInput, RandomSource } from './types'

/** 健康寿命截断区间（spec §1.2 Q4）。 */
export const HEALTHY_LIFE_END_MIN = 55
export const HEALTHY_LIFE_END_MAX = 100
/** 单条路径照护年数的上限，避免正态尾部长到不合理。 */
export const MAX_CARE_YEARS = 20

export interface HealthPathSample {
  /** 健康寿命终点（自由活动终点）。 */
  healthyLifeEnd: number
  /** 退休后仍可自由活动的年数 = max(0, healthyLifeEnd − retireAge)。 */
  freeYears: number
  /** 照护开始年龄（= 健康寿命终点，截断到模拟终点内）。 */
  careStartAge: number
  /** 该路径需要照护的年数；0 = 不需要长期照护。 */
  careYears: number
  needsCare: boolean
}

/**
 * 抽样单条路径的健康维度。纯函数：只使用传入的随机源，不读系统时间。
 *
 * 顺序固定（同一随机源 → 同一结果）：
 * 1. healthyLifeEnd ~ Normal(mean + lifestyleAdjustYears, sd)，截断 [55, 100]
 * 2. needsCare ~ Bernoulli(careProbability)
 * 3. careYears | needsCare ~ Normal(careYearsMean, careYearsSd)，截断 [0.5, 20]
 *    并再截断到「healthyLifeEnd → endAge」的可用年数。
 *
 * 财务流与健康流使用不同子流（见 monteCarlo.ts），因此修改健康参数不会改变
 * 财务随机冲击；反之亦然。
 */
export function sampleHealthPath(params: {
  health: HealthInput
  retireAge: number
  endAge: number
  rng: RandomSource
}): HealthPathSample {
  const { health, retireAge, endAge, rng } = params
  const gaussian = createGaussianSampler(rng)

  const rawHealthyLifeEnd =
    health.healthyLifeEndMean + health.lifestyleAdjustYears + health.healthyLifeEndSd * gaussian()
  const healthyLifeEnd = clamp(rawHealthyLifeEnd, HEALTHY_LIFE_END_MIN, HEALTHY_LIFE_END_MAX)
  const freeYears = Math.max(0, healthyLifeEnd - retireAge)

  const needsCare = rng.next() < health.careProbability
  let careYears = 0
  if (needsCare) {
    const rawCareYears = health.careYearsMean + health.careYearsSd * gaussian()
    careYears = clamp(rawCareYears, 0.5, MAX_CARE_YEARS)
  }

  const careStartAge = Math.min(healthyLifeEnd, endAge)
  const availableYears = Math.max(0, endAge - careStartAge)
  careYears = Math.min(careYears, availableYears)
  if (careYears <= 0) {
    careYears = 0
  }

  return {
    healthyLifeEnd,
    freeYears,
    careStartAge,
    careYears,
    needsCare: careYears > 0,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

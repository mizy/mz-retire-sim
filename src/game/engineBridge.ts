import {
  DEFAULT_HEALTH,
  createSeededRng,
  runMonteCarlo,
  sampleHealthPath,
  simulate,
} from '../sim/index'
import type {
  CarePlan,
  HealthInput,
  MonteCarloResult,
  ReturnAssumption,
  SimInput,
  SpendTier,
} from '../sim/index'
import type {
  GameState,
  HealthSampleState,
  LifestyleId,
  MonthReport,
  Projection,
  SetupOptions,
} from './types'

/** 与 src/sim/presets.ts 的“基准”场景同一组市场假设。 */
export const MARKET_RETURNS: Record<'cash' | 'bond' | 'equity', ReturnAssumption> = {
  cash: { mean: 0.02, vol: 0.005 },
  bond: { mean: 0.035, vol: 0.04 },
  equity: { mean: 0.065, vol: 0.16 },
}

export const ASSET_SPLIT = { cash: 0.2, bond: 0.4, equity: 0.4 } as const
export const INFLATION = 0.025
export const FEE_RATE = 0.006
export const END_AGE = 95
export const PENSION_START_AGE = 60

export const LIFESTYLE_SPEND_TIER: Record<LifestyleId, SpendTier> = {
  simple: 'home',
  comfortable: 'nearby',
  refined: 'travel',
}

export const LIFESTYLE_LABELS: Record<LifestyleId, string> = {
  simple: '朴素',
  comfortable: '舒适',
  refined: '体面',
}

export const LIFESTYLE_DETAILS: Record<LifestyleId, string> = {
  simple: '在家做饭、逛公园，月开支最低',
  comfortable: '每周下馆子、短途出游，月开支约 1.4 倍',
  refined: '长途旅行、讲究吃住，月开支约 2 倍',
}

export const LIFESTYLE_UNLOCK_ASSETS: Record<LifestyleId, number> = {
  simple: 0,
  comfortable: 1_000_000,
  refined: 3_000_000,
}

export function lifestyleUnlocked(id: LifestyleId, assets: number): boolean {
  return assets >= LIFESTYLE_UNLOCK_ASSETS[id]
}

export function defaultLifestyle(assets: number): LifestyleId {
  if (lifestyleUnlocked('refined', assets)) {
    return 'refined'
  }
  if (lifestyleUnlocked('comfortable', assets)) {
    return 'comfortable'
  }
  return 'simple'
}

/** 生活档的“今日购买力”月支出基数；租房时额外加 2500 元/月。 */
export function baseSpendForAssets(assets: number, ownsHome: boolean): number {
  const living = assets >= 3_000_000 ? 12_000 : assets >= 1_000_000 ? 8_000 : 6_000
  return living + (ownsHome ? 0 : 2_500)
}

/** 从引擎 public health 采样器得到本局的健康寿命/照护计划。 */
export function sampleInitialHealth(setup: SetupOptions): HealthSampleState {
  const rng = createSeededRng(setup.seed)
  const sample = sampleHealthPath({
    health: DEFAULT_HEALTH,
    retireAge: setup.retireAge,
    endAge: END_AGE,
    rng,
  })
  return {
    healthyLifeEnd: sample.healthyLifeEnd,
    careStartAge: sample.careStartAge,
    careYears: sample.careYears,
    needsCare: sample.needsCare,
  }
}

export function carePlanFor(state: GameState): CarePlan | null {
  if (!state.healthSample.needsCare || state.healthSample.careYears <= 0) {
    return null
  }
  return {
    healthyLifeEnd: state.healthSample.healthyLifeEnd,
    careStartAge: state.healthSample.careStartAge,
    careYears: state.healthSample.careYears,
  }
}

/**
 * 把游戏状态映射成引擎输入。游戏层不复制任何财务公式；市场假设、通胀、
 * 费率、养老金指数化全部交给引擎。
 */
function healthInputFor(state: GameState): HealthInput {
  return {
    ...DEFAULT_HEALTH,
    healthyLifeEndMean: state.healthSample.healthyLifeEnd,
    healthyLifeEndSd: 0,
    lifestyleAdjustYears: 0,
    careProbability: state.healthSample.needsCare ? 1 : 0,
    careYearsMean: state.healthSample.needsCare ? Math.max(0.01, state.healthSample.careYears) : 0,
    careYearsSd: 0,
    careAnnualCost: DEFAULT_HEALTH.careAnnualCost,
    medicalInflation: DEFAULT_HEALTH.medicalInflation,
  }
}

function assetsFor(state: GameState): Record<'cash' | 'bond' | 'equity', number> {
  const total = Math.max(0, state.assets)
  return {
    cash: total * ASSET_SPLIT.cash,
    bond: total * ASSET_SPLIT.bond,
    equity: total * ASSET_SPLIT.equity,
  }
}

function pensionFor(age: number, endAge: number, monthlyPension: number): SimInput['pension'] {
  if (age >= PENSION_START_AGE) {
    return { monthly: monthlyPension, startAge: PENSION_START_AGE, indexation: 1 }
  }
  if (endAge >= PENSION_START_AGE) {
    // 年份跨过 60 岁：引擎会在 60 岁前按 0 发放；这里保留真实起领年龄。
    return { monthly: monthlyPension, startAge: PENSION_START_AGE, indexation: 1 }
  }
  // 尚未到养老金起领年龄的一个结算年：明确 0 元，避免 startAge > endAge 校验失败。
  return { monthly: 0, startAge: 0, indexation: 1 }
}

function clampAge(age: number): number {
  return Math.max(55, Math.min(94, Math.floor(age)))
}

export function simInputFor(state: GameState, endAge: number): SimInput {
  const currentAge = clampAge(state.age)
  const safeEndAge = Math.max(currentAge + 1, Math.min(END_AGE, Math.floor(endAge)))
  return {
    id: 'pixel-retire-game',
    label: '像素退休人生',
    currentAge,
    planRetireAge: currentAge,
    endAge: safeEndAge,
    monthlyIncome: 0,
    monthlySaving: 0,
    monthlySpendNow: 0,
    monthlySpendRetireBase: state.baseMonthlySpend,
    assets: assetsFor(state),
    returns: MARKET_RETURNS,
    inflation: INFLATION,
    feeRate: FEE_RATE,
    pension: pensionFor(currentAge, safeEndAge, state.setup.monthlyPension),
    events: [],
    health: healthInputFor(state),
    mc: { paths: 200, seed: state.seed },
    targetSuccessRate: 0.85,
    withdrawalTaxRate: 0,
  }
}

/**
 * 月度结算：调用引擎对“当前资产 + 当前生活档”做一年期退休推演，
 * 取年度分项除以 12 作为当月结算。月度收益有波动，因为每月使用不同
 * 的 seeded RNG；所有公式仍由 src/sim 唯一持有。
 */
export function settleMonth(state: GameState): MonthReport {
  const currentAge = clampAge(state.age)
  if (currentAge >= END_AGE || state.assets <= 0) {
    return {
      month: state.month,
      pension: 0,
      spend: 0,
      care: 0,
      fees: 0,
      taxes: 0,
      market: 0,
      net: 0,
      assets: state.assets,
    }
  }
  const input = simInputFor(state, currentAge + 1)
  const rng = createSeededRng(
    (state.seed + state.month * 7919 + Math.floor(state.day) * 131) % 2_147_483_647,
  )
  const result = simulate(input, {
    retireAge: currentAge,
    spendTier: LIFESTYLE_SPEND_TIER[state.lifestyle],
    rng,
    care: carePlanFor(state),
  })
  const row = result.rows[0]
  if (!row) {
    return {
      month: state.month,
      pension: 0,
      spend: 0,
      care: 0,
      fees: 0,
      taxes: 0,
      market: 0,
      net: 0,
      assets: state.assets,
    }
  }
  const pension = row.pension / 12
  const spend = row.spend / 12
  const care = row.careCost / 12
  const fees = row.fees / 12
  const taxes = row.taxes / 12
  const market = row.investmentReturn / 12
  const net = pension - spend - care - fees - taxes + market
  const assets = Math.max(0, state.assets + net)
  return {
    month: state.month,
    pension,
    spend,
    care,
    fees,
    taxes,
    market,
    net,
    assets,
  }
}

export interface ProjectionRun {
  projection: Projection
  monteCarlo: MonteCarloResult
}

/**
 * “按当前花法还能撑多少年”：
 * - 先跑 200 条路径的引擎蒙特卡洛（健康按本局已抽样的固定路径）；
 * - 成功率 ≥ 50% 时，按能活到引擎终点 95 岁计；
 * - 否则取失败路径耗尽年龄的中位数。
 *
 * 这是对“中位人生”的估计，不是保证；HUD 同时展示 95 岁前不破产概率。
 */
export function computeProjection(state: GameState): ProjectionRun {
  const currentAge = clampAge(state.age)
  const input = simInputFor(state, END_AGE)
  const monteCarlo = runMonteCarlo(input, {
    paths: 200,
    seed: (state.seed + state.month * 101 + 17) % 2_147_483_647,
    spendTier: LIFESTYLE_SPEND_TIER[state.lifestyle],
    targetSuccessRate: 0.85,
  })
  const successRate = monteCarlo.successRate
  const middleAge = successRate >= 0.5 ? END_AGE : (monteCarlo.depletion.p50 ?? END_AGE)
  const runwayYears = Math.max(0, Math.round((middleAge - state.age) * 10) / 10)
  return {
    projection: {
      successRate,
      runwayYears,
      depletionAge: monteCarlo.depletion.p50,
      atDay: state.day,
      lifestyle: state.lifestyle,
    },
    monteCarlo,
  }
}

import { SimInputError } from './errors'
import { applyGuardrails, resolveGuardrails } from './guardrails'
import { createGaussianSampler } from './rng'
import { ASSET_BUCKETS, SPEND_TIER_FACTORS } from './types'
import type {
  AssetBucket,
  CarePlan,
  GuardrailConfig,
  HealthOutcome,
  NormalizedSimInput,
  SimInput,
  SimRow,
  SimulationOptions,
  SimulationResult,
  SpendTier,
} from './types'
import { eventCashFlowAt, normalizeSimInput } from './validation'

/** 引擎版本：导出 JSON / PNG 时必须携带，便于复算。 */
export const ENGINE_VERSION = '0.1.0'

const MONTHS_PER_YEAR = 12
const EPSILON = 1e-9

/**
 * 逐年推演退休现金流（月步长，年度聚合）。
 *
 * 纯函数：不读 DOM/文件/网络，不读系统时间，不修改入参。
 * 不传 options.rng 时走确定性路径（波动率按 0 处理），用于 golden 展示；
 * 蒙特卡洛阶段传入 seeded RNG（见 rng.ts）即可复用同一推演逻辑。
 */
export function simulate(input: SimInput, options: SimulationOptions = {}): SimulationResult {
  return simulateNormalized(normalizeSimInput(input), options)
}

/**
 * 已归一化输入的推演实现。蒙特卡洛复用同一份归一化结果，避免每条路径
 * 重复校验/展开事件；仍在模块内部，不通过 index.ts 暴露。
 */
export function simulateNormalized(
  normalized: NormalizedSimInput,
  options: SimulationOptions = {},
): SimulationResult {
  const { retireAge, tier, guardrails, targetSuccessRate, warnings } = resolveOptions(
    normalized,
    options,
  )

  const buckets: Record<AssetBucket, number> = { ...normalized.assets }
  const weights = allocationWeights(normalized.assets)
  const gaussian = options.rng ? createGaussianSampler(options.rng) : null
  // 照护年数不能超过模拟终点；公开 options 可能不经过 health.ts 的截断。
  const care = options.care
    ? {
        ...options.care,
        careYears: Math.min(
          options.care.careYears,
          Math.max(0, normalized.endAge - options.care.careStartAge),
        ),
      }
    : null

  const inflation = normalized.inflation
  const medicalInflation = normalized.health.medicalInflation
  const monthlyFeeRate = normalized.feeRate / MONTHS_PER_YEAR
  const monthlyVolScale = Math.sqrt(MONTHS_PER_YEAR)
  const rows: SimRow[] = []

  let spendFactor = 1
  let initialWithdrawalRate = 0
  let initialRateCaptured = false
  let firstShortfallAge: number | null = null
  let terminalAssets = totalOf(buckets)

  for (let age = normalized.currentAge; age < normalized.endAge; age += 1) {
    const yearIndex = age - normalized.currentAge
    const cpiAtYearStart = Math.pow(1 + inflation, yearIndex)
    const cpiAtYearEnd = Math.pow(1 + inflation, yearIndex + 1)
    const startAssets = totalOf(buckets)
    const realStartAssets = startAssets / cpiAtYearStart

    // 大事件按 spec §3.2 在指定年龄的年初一次性扣减；金额按事件当年的名义金额计。
    const eventFlow = eventCashFlowAt(normalized.events, age)
    if (eventFlow !== 0) {
      applyFlow(buckets, eventFlow, weights)
    }
    // 提取率与 guardrails 都以“扣完年初大事件后的可用资产”为分母。
    const assetsAfterEvents = totalOf(buckets)

    const isRetired = age >= retireAge
    if (isRetired) {
      const assetsForGuardrail = assetsAfterEvents
      const annualLivingSpendAtStart =
        normalized.monthlySpendRetireBase *
        SPEND_TIER_FACTORS[tier] *
        spendFactor *
        MONTHS_PER_YEAR *
        cpiAtYearStart
      const annualCareAtStart = careCostForYear({
        normalized,
        care,
        yearIndex,
        medicalInflation,
      })
      const annualSpendAtStart = annualLivingSpendAtStart + annualCareAtStart
      const annualPensionAtStart =
        pensionMonthlyAtAge(normalized, age) *
        MONTHS_PER_YEAR *
        Math.pow(1 + normalized.pension.indexation * inflation, yearIndex)
      const netWithdrawalAtStart = Math.max(0, annualSpendAtStart - annualPensionAtStart)
      // 提取率含简化税，与 rows[].withdrawalRate 口径保持一致。
      const grossWithdrawalAtStart =
        netWithdrawalAtStart * (1 + normalized.withdrawalTaxRate)
      const currentWithdrawalRate =
        assetsForGuardrail > EPSILON
          ? grossWithdrawalAtStart / assetsForGuardrail
          : Number.POSITIVE_INFINITY

      if (!initialRateCaptured && assetsForGuardrail > EPSILON) {
        initialWithdrawalRate = Number.isFinite(currentWithdrawalRate)
          ? currentWithdrawalRate
          : 0
        initialRateCaptured = true
      }

      const decision = applyGuardrails({
        config: guardrails,
        spendFactor,
        initialWithdrawalRate,
        currentWithdrawalRate,
      })
      spendFactor = decision.spendFactor
    }

    let incomeYear = 0
    let pensionYear = 0
    let spendYear = 0
    let careYear = 0
    let taxYear = 0
    let feeYear = 0
    let returnYear = 0
    let realIncomeYear = 0
    let realPensionYear = 0
    let realSpendYear = 0
    let realCareYear = 0
    let realTaxYear = 0
    let realFeeYear = 0
    let realReturnYear = 0
    let monthShortfall = false

    for (let month = 0; month < MONTHS_PER_YEAR; month += 1) {
      const elapsedYears = yearIndex + month / MONTHS_PER_YEAR
      const cpi = Math.pow(1 + inflation, elapsedYears)

      // 费率：按月初总资产计提 feeRate/12（spec §3.2）。
      const monthStartAssets = totalOf(buckets)
      const fee = Math.max(0, monthStartAssets) * monthlyFeeRate
      if (fee !== 0) {
        applyFlow(buckets, -fee, weights)
        feeYear += fee
        realFeeYear += fee / cpi
      }

      const pensionMonthly =
        pensionMonthlyAtAge(normalized, age) *
        Math.pow(1 + normalized.pension.indexation * inflation, elapsedYears)
      const careMonthly = careCostForMonth({
        normalized,
        care,
        yearIndex,
        month,
        medicalInflation,
      })
      careYear += careMonthly
      realCareYear += careMonthly / cpi

      if (!isRetired) {
        const salary = normalized.monthlyIncome * cpi
        const livingSpend = normalized.monthlySpendNow * cpi
        incomeYear += salary
        realIncomeYear += salary / cpi
        spendYear += livingSpend
        realSpendYear += livingSpend / cpi
        pensionYear += pensionMonthly
        realPensionYear += pensionMonthly / cpi
        // 工作期以 monthlySaving 为准入账（spec §3.1），工资与支出仅用于展示。
        // 照护成本额外从储蓄中扣除（可能提前消耗资产）。
        applyFlow(
          buckets,
          normalized.monthlySaving * cpi + pensionMonthly - careMonthly,
          weights,
        )
      } else {
        const livingSpend =
          normalized.monthlySpendRetireBase *
          SPEND_TIER_FACTORS[tier] *
          spendFactor *
          cpi
        spendYear += livingSpend
        realSpendYear += livingSpend / cpi
        pensionYear += pensionMonthly
        realPensionYear += pensionMonthly / cpi
        const withdrawal = Math.max(0, livingSpend + careMonthly - pensionMonthly)
        const tax = withdrawal * normalized.withdrawalTaxRate
        taxYear += tax
        realTaxYear += tax / cpi
        applyFlow(
          buckets,
          pensionMonthly - livingSpend - careMonthly - tax,
          weights,
        )
      }

      for (const bucket of ASSET_BUCKETS) {
        const balance = buckets[bucket]
        // 负资产视为已耗尽，不再产生收益（避免债务复利放大缺口）。
        if (balance <= 0) {
          continue
        }
        const z = gaussian ? gaussian() : 0
        const assumption = normalized.returns[bucket]
        const monthlyReturn = assumption.mean / MONTHS_PER_YEAR + (assumption.vol / monthlyVolScale) * z
        const growth = balance * monthlyReturn
        buckets[bucket] += growth
        returnYear += growth
        realReturnYear += growth / cpi
      }

      if (totalOf(buckets) < 0) {
        monthShortfall = true
        if (firstShortfallAge === null) {
          firstShortfallAge = age
        }
      }
    }

    const endAssets = totalOf(buckets)
    const netWithdrawalYear = Math.max(0, spendYear + careYear + taxYear - pensionYear)
    const withdrawalRate =
      isRetired && assetsAfterEvents > EPSILON ? netWithdrawalYear / assetsAfterEvents : 0

    rows.push({
      age,
      startAssets,
      realStartAssets,
      income: incomeYear,
      realIncome: realIncomeYear,
      pension: pensionYear,
      realPension: realPensionYear,
      spend: spendYear,
      realSpend: realSpendYear,
      careCost: careYear,
      realCareCost: realCareYear,
      events: eventFlow,
      realEvents: eventFlow / cpiAtYearStart,
      taxes: taxYear,
      realTaxes: realTaxYear,
      investmentReturn: returnYear,
      realInvestmentReturn: realReturnYear,
      fees: feeYear,
      realFees: realFeeYear,
      endAssets,
      realEndAssets: endAssets / cpiAtYearEnd,
      withdrawalRate,
      shortfall: monthShortfall,
      depleted: endAssets <= 0,
    })

    terminalAssets = endAssets
  }

  const terminalRealAssets =
    terminalAssets / Math.pow(1 + inflation, normalized.endAge - normalized.currentAge)
  const healthyLifeEnd = care ? (care.healthyLifeEnd ?? care.careStartAge) : null
  const healthOutcome: HealthOutcome | null =
    care && healthyLifeEnd !== null
      ? {
          healthyLifeEnd,
          freeYears: Math.max(0, healthyLifeEnd - retireAge),
          careStartAge: care.careStartAge,
          careYears: care.careYears,
          needsCare: care.careYears > 0,
        }
      : null

  return {
    retireAge,
    spendTier: tier,
    success: firstShortfallAge === null,
    firstShortfallAge,
    depletionAge: firstShortfallAge,
    initialWithdrawalRate,
    finalSpendFactor: spendFactor,
    terminalAssets,
    terminalRealAssets,
    healthOutcome,
    rows,
    warnings,
    meta: {
      engineVersion: ENGINE_VERSION,
      deterministic: options.rng === undefined,
      startAge: normalized.currentAge,
      endAge: normalized.endAge,
      totalMonths: (normalized.endAge - normalized.currentAge) * MONTHS_PER_YEAR,
      targetSuccessRate,
    },
  }
}

interface ResolvedOptions {
  retireAge: number
  tier: SpendTier
  guardrails: GuardrailConfig
  targetSuccessRate: number
  warnings: string[]
}

function resolveOptions(
  input: NormalizedSimInput,
  options: SimulationOptions,
): ResolvedOptions {
  const retireAge = options.retireAge ?? input.planRetireAge
  if (
    !Number.isInteger(retireAge) ||
    retireAge < input.currentAge ||
    retireAge > input.endAge
  ) {
    throw new SimInputError(
      'retireAge',
      `退休年龄 ${retireAge} 必须是 ${input.currentAge} 到 ${input.endAge} 之间的整数`,
    )
  }

  const tier = options.spendTier ?? 'home'
  if (SPEND_TIER_FACTORS[tier] === undefined) {
    throw new SimInputError('spendTier', `未知的退休生活档位：${String(tier)}`)
  }

  if (options.care) {
    const { careStartAge, careYears } = options.care
    if (
      typeof careStartAge !== 'number' ||
      !Number.isFinite(careStartAge) ||
      careStartAge < 0
    ) {
      throw new SimInputError('care.careStartAge', '照护开始年龄必须是非负有限数字')
    }
    if (typeof careYears !== 'number' || !Number.isFinite(careYears) || careYears < 0) {
      throw new SimInputError('care.careYears', '照护年数必须是非负有限数字')
    }
  }

  const targetSuccessRate = options.targetSuccessRate ?? input.targetSuccessRate
  if (
    typeof targetSuccessRate !== 'number' ||
    !Number.isFinite(targetSuccessRate) ||
    targetSuccessRate <= 0 ||
    targetSuccessRate > 1
  ) {
    throw new SimInputError('targetSuccessRate', '目标成功率必须在 (0, 1] 之间')
  }

  const warnings: string[] = []
  const impliedSaving = input.monthlyIncome - input.monthlySpendNow
  const savingGap = Math.abs(impliedSaving - input.monthlySaving)
  if (savingGap / Math.max(Math.abs(impliedSaving), 1) > 0.05) {
    warnings.push(
      `月储蓄 ${input.monthlySaving.toFixed(0)} 元与「月收入 − 当前月支出」= ${impliedSaving.toFixed(0)} 元偏差超过 5%，已按 monthlySaving 入账。`,
    )
  }
  if (totalOf(input.assets) <= 0) {
    warnings.push('初始资产为 0：退休前的资产增长全部来自月储蓄。')
  }
  if (input.health.medicalInflation < input.inflation) {
    warnings.push(
      `医疗通胀 ${(input.health.medicalInflation * 100).toFixed(1)}% 低于一般通胀 ${(input.inflation * 100).toFixed(1)}%，与「医疗通胀高于一般通胀」的默认假设不符。`,
    )
  }

  return {
    retireAge,
    tier,
    guardrails: resolveGuardrails({ ...input.guardrails, ...options.guardrails }),
    targetSuccessRate,
    warnings,
  }
}

function allocationWeights(assets: Record<AssetBucket, number>): Record<AssetBucket, number> {
  const total = totalOf(assets)
  if (total <= 0) {
    return { cash: 1, bond: 0, equity: 0 }
  }
  return {
    cash: assets.cash / total,
    bond: assets.bond / total,
    equity: assets.equity / total,
  }
}

/** 新增资金/提取按初始配置比例摊到三桶（目标配置近似，不做漂移再平衡）。 */
function applyFlow(
  buckets: Record<AssetBucket, number>,
  amount: number,
  weights: Record<AssetBucket, number>,
): void {
  if (amount === 0) {
    return
  }
  buckets.cash += amount * weights.cash
  buckets.bond += amount * weights.bond
  buckets.equity += amount * weights.equity
}

function totalOf(buckets: Record<AssetBucket, number>): number {
  return buckets.cash + buckets.bond + buckets.equity
}

function pensionMonthlyAtAge(input: NormalizedSimInput, age: number): number {
  return age >= input.pension.startAge ? input.pension.monthly : 0
}

/**
 * 照护成本按月计提：careAnnualCost × (1 + medicalInflation)^elapsedYears / 12。
 * 只替换一般通胀对“照护”这一项的放大，不与一般通胀叠加。
 */
function careCostForMonth(params: {
  normalized: NormalizedSimInput
  care: CarePlan | null
  yearIndex: number
  month: number
  medicalInflation: number
}): number {
  const { normalized, care, yearIndex, month, medicalInflation } = params
  if (!care || care.careYears <= 0) {
    return 0
  }

  const elapsedYears = yearIndex + month / MONTHS_PER_YEAR
  const absoluteAge = normalized.currentAge + elapsedYears
  if (
    absoluteAge < care.careStartAge ||
    absoluteAge >= care.careStartAge + care.careYears
  ) {
    return 0
  }

  return (
    (normalized.health.careAnnualCost * Math.pow(1 + medicalInflation, elapsedYears)) /
    MONTHS_PER_YEAR
  )
}

/** 某个年度内的照护成本合计，用于 guardrails 的年度支出决策。 */
function careCostForYear(params: {
  normalized: NormalizedSimInput
  care: CarePlan | null
  yearIndex: number
  medicalInflation: number
}): number {
  let total = 0
  for (let month = 0; month < MONTHS_PER_YEAR; month += 1) {
    total += careCostForMonth({ ...params, month })
  }
  return total
}

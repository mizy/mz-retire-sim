import { SimInputError } from './errors'
import { resolveGuardrails } from './guardrails'
import { ASSET_BUCKETS } from './types'
import type {
  AssetBucket,
  HealthInput,
  MonteCarloConfig,
  NormalizedSimInput,
  SimEvent,
  SimInput,
} from './types'

export const DEFAULT_END_AGE = 95
export const DEFAULT_TARGET_SUCCESS_RATE = 0.85
export const DEFAULT_HEALTH: HealthInput = {
  healthyLifeEndMean: 78,
  healthyLifeEndSd: 6,
  lifestyleAdjustYears: 0,
  // 终身照护概率与照护年数均为可编辑的 MVP 假设，不是精算表。
  careProbability: 0.45,
  careYearsMean: 3.5,
  careYearsSd: 2.5,
  careAnnualCost: 60_000,
  // 医疗/照护通胀默认高于一般通胀。
  medicalInflation: 0.045,
}
// 节点要求：默认 seed=20261208，默认路径数 ≥ 10,000；均可覆盖。
export const DEFAULT_MONTE_CARLO: MonteCarloConfig = { paths: 10_000, seed: 20_261_208 }

/**
 * 校验输入，失败时抛出结构化错误 { code, field, message }。
 * 引擎和 CLI/UI 的边界约定：校验失败不产生部分结果。
 */
export function validateSimInput(input: SimInput): void {
  if (typeof input !== 'object' || input === null) {
    throw new SimInputError('input', '模拟输入必须是对象')
  }

  if (input.id !== undefined && typeof input.id !== 'string') {
    throw new SimInputError('id', 'id 必须是字符串')
  }
  if (input.label !== undefined && typeof input.label !== 'string') {
    throw new SimInputError('label', 'label 必须是字符串')
  }

  const currentAge = assertInteger(input.currentAge, 'currentAge', 18, 120)
  const planRetireAge = assertInteger(input.planRetireAge, 'planRetireAge', currentAge, 120)
  const endAge =
    input.endAge === undefined
      ? DEFAULT_END_AGE
      : assertInteger(input.endAge, 'endAge', currentAge + 1, 120)
  if (planRetireAge > endAge) {
    throw new SimInputError(
      'planRetireAge',
      `计划退休年龄 ${planRetireAge} 不能大于模拟终点年龄 ${endAge}`,
    )
  }

  assertNumber(input.monthlyIncome, 'monthlyIncome', 0)
  assertNumber(input.monthlySaving, 'monthlySaving', 0)
  assertNumber(input.monthlySpendNow, 'monthlySpendNow', 0)
  assertNumber(input.monthlySpendRetireBase, 'monthlySpendRetireBase', 0)

  assertRecord(input.assets, 'assets')
  for (const bucket of ASSET_BUCKETS) {
    assertNumber(input.assets[bucket], `assets.${bucket}`, 0)
  }

  assertRecord(input.returns, 'returns')
  for (const bucket of ASSET_BUCKETS) {
    const assumption = input.returns[bucket]
    assertRecord(assumption, `returns.${bucket}`)
    assertNumber(assumption.mean, `returns.${bucket}.mean`, -1)
    assertNumber(assumption.vol, `returns.${bucket}.vol`, 0)
  }

  assertNumber(input.inflation, 'inflation', -0.5, 0.5)
  assertNumber(input.feeRate, 'feeRate', 0, 1)

  assertRecord(input.pension, 'pension')
  assertNumber(input.pension.monthly, 'pension.monthly', 0)
  const pensionStartAge = assertInteger(input.pension.startAge, 'pension.startAge', 0, 120)
  if (pensionStartAge > endAge) {
    throw new SimInputError(
      'pension.startAge',
      `养老金起领年龄 ${pensionStartAge} 不能大于模拟终点年龄 ${endAge}`,
    )
  }
  assertNumber(input.pension.indexation, 'pension.indexation', 0, 5)

  if (input.events !== undefined) {
    if (!Array.isArray(input.events)) {
      throw new SimInputError('events', 'events 必须是数组')
    }
    input.events.forEach((event, index) => validateEvent(event, index, currentAge, endAge))
  }

  if (input.health !== undefined) {
    assertRecord(input.health, 'health')
    assertOptionalNumber(input.health.healthyLifeEndMean, 'health.healthyLifeEndMean', 30, 120)
    assertOptionalNumber(input.health.healthyLifeEndSd, 'health.healthyLifeEndSd', 0, 40)
    assertOptionalNumber(input.health.lifestyleAdjustYears, 'health.lifestyleAdjustYears', -30, 30)
    assertOptionalNumber(input.health.careProbability, 'health.careProbability', 0, 1)
    assertOptionalNumber(input.health.careYearsMean, 'health.careYearsMean', 0, 30)
    assertOptionalNumber(input.health.careYearsSd, 'health.careYearsSd', 0, 30)
    assertOptionalNumber(input.health.careAnnualCost, 'health.careAnnualCost', 0, 2_000_000)
    assertOptionalNumber(input.health.medicalInflation, 'health.medicalInflation', 0, 0.3)
  }

  if (input.mc !== undefined) {
    assertRecord(input.mc, 'mc')
    if (input.mc.paths !== undefined) {
      assertInteger(input.mc.paths, 'mc.paths', 1, 1_000_000)
    }
    if (input.mc.seed !== undefined) {
      if (!Number.isSafeInteger(input.mc.seed)) {
        throw new SimInputError('mc.seed', 'mc.seed 必须是安全整数')
      }
    }
  }

  if (input.targetSuccessRate !== undefined) {
    assertNumber(input.targetSuccessRate, 'targetSuccessRate', Number.EPSILON, 1)
  }

  if (input.withdrawalTaxRate !== undefined) {
    assertNumber(input.withdrawalTaxRate, 'withdrawalTaxRate', 0, 1)
  }

  if (input.guardrails !== undefined) {
    // 合并默认值后统一校验区间，错误仍指向具体 guardrails 字段。
    resolveGuardrails(input.guardrails)
  }
}

/** 校验并填充默认值，展开周期性事件。返回值是新对象，不修改入参。 */
export function normalizeSimInput(input: SimInput): NormalizedSimInput {
  validateSimInput(input)

  const endAge = input.endAge ?? DEFAULT_END_AGE
  const rawEvents = input.events ?? []

  return {
    ...input,
    id: input.id ?? 'custom',
    label: input.label ?? '自定义情景',
    endAge,
    events: expandEvents(rawEvents, input.currentAge, endAge),
    health: { ...DEFAULT_HEALTH, ...input.health },
    mc: { ...DEFAULT_MONTE_CARLO, ...input.mc },
    targetSuccessRate: input.targetSuccessRate ?? DEFAULT_TARGET_SUCCESS_RATE,
    guardrails: resolveGuardrails(input.guardrails),
    withdrawalTaxRate: input.withdrawalTaxRate ?? 0,
  }
}

/**
 * 把周期性事件展开为逐年事件。超出模拟终点的事件直接忽略（不报错）。
 */
export function expandEvents(events: SimEvent[], currentAge: number, endAge: number): SimEvent[] {
  const expanded: SimEvent[] = []

  for (const event of events) {
    const times = event.repeat?.times ?? 1
    const everyYears = event.repeat?.everyYears ?? 1

    for (let index = 0; index < times; index += 1) {
      const age = event.age + index * everyYears
      if (age < currentAge || age >= endAge) {
        continue
      }
      expanded.push({
        ...event,
        age,
        label: index === 0 ? event.label : `${event.label}（第 ${index + 1} 期）`,
        repeat: null,
      })
    }
  }

  return expanded.sort((left, right) => left.age - right.age)
}

/** 某一年的净事件现金流（同一年多个事件求和）。 */
export function eventCashFlowAt(events: SimEvent[], age: number): number {
  let total = 0
  for (const event of events) {
    if (event.age === age) {
      total += event.amount
    }
  }
  return total
}

function validateEvent(event: SimEvent, index: number, currentAge: number, endAge: number): void {
  if (typeof event !== 'object' || event === null) {
    throw new SimInputError(`events[${index}]`, '事件必须是对象')
  }

  const field = `events[${index}]`
  if (typeof event.label !== 'string' || event.label.trim() === '') {
    throw new SimInputError(`${field}.label`, '事件说明不能为空')
  }

  assertInteger(event.age, `${field}.age`, currentAge, endAge)
  assertNumber(event.amount, `${field}.amount`)

  if (event.repeat !== undefined && event.repeat !== null) {
    assertRecord(event.repeat, `${field}.repeat`)
    assertInteger(event.repeat.everyYears, `${field}.repeat.everyYears`, 1, 50)
    assertInteger(event.repeat.times, `${field}.repeat.times`, 1, 100)
  }
}

function assertRecord(value: unknown, field: string): asserts value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new SimInputError(field, `${field} 必须是对象`)
  }
}

function assertNumber(
  value: unknown,
  field: string,
  min = -Infinity,
  max = Infinity,
): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new SimInputError(field, `${field} 必须是有限数字`)
  }
  if (value < min || value > max) {
    throw new SimInputError(field, `${field} 必须在 ${min} 到 ${max} 之间`)
  }
}

function assertOptionalNumber(
  value: number | undefined,
  field: string,
  min: number,
  max: number,
): void {
  if (value !== undefined) {
    assertNumber(value, field, min, max)
  }
}

function assertInteger(
  value: unknown,
  field: string,
  min = -Infinity,
  max = Infinity,
): number {
  assertNumber(value, field, min, max)
  if (!Number.isInteger(value)) {
    throw new SimInputError(field, `${field} 必须是整数`)
  }
  return value
}

/** 供 UI/CLI 做类型收窄的辅助：资产桶求和。 */
export function totalAssets(assets: Record<AssetBucket, number>): number {
  return assets.cash + assets.bond + assets.equity
}

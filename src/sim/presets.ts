import { SimInputError } from './errors'
import type { PresetId, SimInput } from './types'

export type { PresetId } from './types'

export const PRESET_IDS: readonly PresetId[] = ['conservative', 'base', 'optimistic']

/**
 * 三个内置 golden 场景（spec §4.1）。
 *
 * 这些参数是产品验收与 golden 测试的唯一基准；修改任何数字都必须同步
 * docs/product-spec.md §4.1 与 outputs/retire-sim-report.md 的变更说明。
 *
 * 收益率口径：均为名义年化“费前”收益，费用由 feeRate 单独计提。
 * 若把页面展示的“计提后年化”填进来，请把 feeRate 设为 0，禁止二次扣费。
 */
export const PRESETS: Record<PresetId, SimInput> = {
  conservative: {
    id: 'conservative',
    label: '保守',
    currentAge: 35,
    planRetireAge: 60,
    endAge: 95,
    monthlyIncome: 20_000,
    monthlySaving: 5_000,
    monthlySpendNow: 15_000,
    monthlySpendRetireBase: 10_000,
    assets: { cash: 250_000, bond: 400_000, equity: 150_000 },
    returns: {
      cash: { mean: 0.015, vol: 0.003 },
      bond: { mean: 0.025, vol: 0.035 },
      equity: { mean: 0.045, vol: 0.14 },
    },
    inflation: 0.03,
    feeRate: 0.009,
    pension: { monthly: 3_000, startAge: 60, indexation: 0.8 },
    events: [
      { age: 50, amount: -300_000, label: '子女教育', kind: 'children' },
      { age: 58, amount: -250_000, label: '父母照护', kind: 'parents' },
      { age: 62, amount: -100_000, label: '退休启动金', kind: 'other' },
    ],
    health: {
      healthyLifeEndMean: 78,
      healthyLifeEndSd: 6,
      lifestyleAdjustYears: 0,
      careProbability: 0.45,
      careYearsMean: 3.5,
      careYearsSd: 2.5,
      careAnnualCost: 60_000,
      medicalInflation: 0.045,
    },
    mc: { paths: 10_000, seed: 20_261_208 },
    targetSuccessRate: 0.85,
  },
  base: {
    id: 'base',
    label: '基准',
    currentAge: 35,
    planRetireAge: 55,
    endAge: 95,
    monthlyIncome: 30_000,
    monthlySaving: 10_000,
    monthlySpendNow: 20_000,
    monthlySpendRetireBase: 13_000,
    assets: { cash: 200_000, bond: 550_000, equity: 750_000 },
    returns: {
      cash: { mean: 0.02, vol: 0.005 },
      bond: { mean: 0.035, vol: 0.04 },
      equity: { mean: 0.065, vol: 0.16 },
    },
    inflation: 0.025,
    feeRate: 0.006,
    pension: { monthly: 4_500, startAge: 60, indexation: 1 },
    events: [
      { age: 45, amount: -300_000, label: '子女教育', kind: 'children' },
      { age: 54, amount: -150_000, label: '换车', kind: 'house' },
      { age: 60, amount: -200_000, label: '旅居启动', kind: 'travel' },
    ],
    health: {
      healthyLifeEndMean: 78,
      healthyLifeEndSd: 6,
      lifestyleAdjustYears: 0,
      careProbability: 0.45,
      careYearsMean: 3.5,
      careYearsSd: 2.5,
      careAnnualCost: 60_000,
      medicalInflation: 0.045,
    },
    mc: { paths: 10_000, seed: 20_261_208 },
    targetSuccessRate: 0.85,
  },
  optimistic: {
    id: 'optimistic',
    label: '乐观',
    currentAge: 35,
    planRetireAge: 50,
    endAge: 95,
    monthlyIncome: 45_000,
    monthlySaving: 18_000,
    monthlySpendNow: 27_000,
    monthlySpendRetireBase: 18_000,
    assets: { cash: 300_000, bond: 800_000, equity: 1_500_000 },
    returns: {
      cash: { mean: 0.025, vol: 0.005 },
      bond: { mean: 0.045, vol: 0.05 },
      equity: { mean: 0.085, vol: 0.18 },
    },
    inflation: 0.02,
    feeRate: 0.004,
    pension: { monthly: 6_000, startAge: 60, indexation: 1 },
    events: [
      { age: 42, amount: -400_000, label: '子女教育', kind: 'children' },
      { age: 55, amount: -250_000, label: '换车', kind: 'house' },
      { age: 62, amount: -500_000, label: '全球旅居', kind: 'travel' },
    ],
    health: {
      healthyLifeEndMean: 78,
      healthyLifeEndSd: 6,
      lifestyleAdjustYears: 0,
      careProbability: 0.45,
      careYearsMean: 3.5,
      careYearsSd: 2.5,
      careAnnualCost: 60_000,
      medicalInflation: 0.045,
    },
    mc: { paths: 10_000, seed: 20_261_208 },
    targetSuccessRate: 0.85,
  },
}

/** 返回预设场景的深拷贝，避免调用方修改共享常量。 */
export function createPreset(id: PresetId): SimInput {
  const preset = PRESETS[id]
  if (!preset) {
    throw new SimInputError('preset', `未知的预设场景：${String(id)}`)
  }
  return JSON.parse(JSON.stringify(preset)) as SimInput
}

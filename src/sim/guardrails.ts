import { SimInputError } from './errors'
import type { GuardrailConfig } from './types'

/**
 * 默认 guardrails（Guyton–Klinger 简化版）。
 *
 * 与 4% 规则的区别：
 * - 4% 规则：首年提取组合的 4%，之后只随通胀调整，不因市场表现改变支出；
 *   它是一个“安全提取率”经验法则，通常假设 30 年期限、忽略费用与税费。
 * - 这里：先设定退休实际支出目标，再用提取率护栏动态增减支出——
 *   资产跌得多（提取率 > 初始 × upperBand）就削减实际支出，
 *   资产涨得多（提取率 < 初始 × lowerBand）才提高支出，且始终限制在
 *   [minSpendFactor, maxSpendFactor] 区间内。
 *
 * 因此本引擎输出的成功率不是“4% 规则成功率”，而是“带护栏支出策略”的成功率。
 */
export const DEFAULT_GUARDRAILS: GuardrailConfig = {
  enabled: true,
  upperBand: 1.2,
  lowerBand: 0.8,
  adjustStep: 0.1,
  minSpendFactor: 0.7,
  maxSpendFactor: 1.3,
}

export type GuardrailAction = 'none' | 'cut' | 'raise'

export interface GuardrailDecision {
  spendFactor: number
  action: GuardrailAction
}

export function validateGuardrailConfig(config: GuardrailConfig): void {
  if (typeof config.enabled !== 'boolean') {
    throw new SimInputError('guardrails.enabled', 'guardrails.enabled 必须是布尔值')
  }
  assertRange(config.upperBand, 'guardrails.upperBand', 1, 3)
  assertRange(config.lowerBand, 'guardrails.lowerBand', 0.1, 1)
  assertRange(config.adjustStep, 'guardrails.adjustStep', 0, 1)
  assertRange(config.minSpendFactor, 'guardrails.minSpendFactor', 0.1, 1)
  assertRange(config.maxSpendFactor, 'guardrails.maxSpendFactor', 1, 5)
  if (config.minSpendFactor > config.maxSpendFactor) {
    throw new SimInputError(
      'guardrails',
      'guardrails.minSpendFactor 不能大于 maxSpendFactor',
    )
  }
}

export function resolveGuardrails(overrides?: Partial<GuardrailConfig>): GuardrailConfig {
  const config: GuardrailConfig = { ...DEFAULT_GUARDRAILS, ...overrides }
  validateGuardrailConfig(config)
  return config
}

/**
 * 根据当前提取率相对初始提取率的偏离，返回新的实际支出系数。
 *
 * 只在退休期、且已有初始提取率时生效；资产 ≤ 0 时保持当前系数（由模拟标记失败）。
 */
export function applyGuardrails(params: {
  config: GuardrailConfig
  spendFactor: number
  initialWithdrawalRate: number
  currentWithdrawalRate: number
}): GuardrailDecision {
  const { config, spendFactor, initialWithdrawalRate, currentWithdrawalRate } = params

  if (!config.enabled || initialWithdrawalRate <= 0 || !Number.isFinite(currentWithdrawalRate)) {
    return { spendFactor, action: 'none' }
  }

  if (currentWithdrawalRate > initialWithdrawalRate * config.upperBand) {
    const next = clamp(spendFactor * (1 - config.adjustStep), config.minSpendFactor, config.maxSpendFactor)
    return { spendFactor: round4(next), action: 'cut' }
  }

  if (currentWithdrawalRate < initialWithdrawalRate * config.lowerBand) {
    const next = clamp(spendFactor * (1 + config.adjustStep), config.minSpendFactor, config.maxSpendFactor)
    return { spendFactor: round4(next), action: 'raise' }
  }

  return { spendFactor, action: 'none' }
}

function assertRange(value: number, field: string, min: number, max: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new SimInputError(field, `${field} 必须在 ${min} 到 ${max} 之间`)
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

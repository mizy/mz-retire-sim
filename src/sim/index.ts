/**
 * 退休模拟引擎公开入口（二级模块 boundary）。
 *
 * 唯一 owner：src/sim/。src/engine/index.ts 只是规格 §3.4 约定路径的转发别名。
 * 纯函数、无 DOM / 文件 / 网络副作用，可直接单测。
 */
export * from './types'

export { SimInputError } from './errors'
export type { SimErrorCode } from './errors'

export {
  DEFAULT_END_AGE,
  DEFAULT_HEALTH,
  DEFAULT_MONTE_CARLO,
  DEFAULT_TARGET_SUCCESS_RATE,
  eventCashFlowAt,
  expandEvents,
  normalizeSimInput,
  totalAssets,
  validateSimInput,
} from './validation'

export {
  DEFAULT_GUARDRAILS,
  applyGuardrails,
  resolveGuardrails,
  validateGuardrailConfig,
} from './guardrails'
export type { GuardrailAction, GuardrailDecision } from './guardrails'

export { createGaussianSampler, createSeededRng, deriveStreamSeed } from './rng'

export {
  HEALTHY_LIFE_END_MAX,
  HEALTHY_LIFE_END_MIN,
  MAX_CARE_YEARS,
  sampleHealthPath,
} from './health'
export type { HealthPathSample } from './health'

export { runMonteCarlo, runMonteCarloPresets } from './monteCarlo'
export type { MonteCarloPresetOptions } from './monteCarlo'

export { scanEarliestRetireAge } from './retirementScan'

export { ENGINE_VERSION, simulate } from './simulate'

export { PRESET_IDS, PRESETS, createPreset } from './presets'
export type { PresetId } from './presets'

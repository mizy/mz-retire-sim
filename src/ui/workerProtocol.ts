import type {
  EarliestRetireAgeScan,
  MonteCarloResult,
  SimInput,
  SpendTier,
} from '../engine'

export interface BudgetTierSummary {
  tier: SpendTier
  label: string
  factor: number
  monthlySpendReal: number
  successRate: number
  successCount: number
  successAtTarget: boolean
}

export interface WorkerRunOptions {
  seed?: number
  paths: number
  tierPaths: number
  scanPaths: number
  targetSuccessRate?: number
  spendTier?: SpendTier
  scanFrom?: number
  scanTo?: number
  scanStep?: number
}

export interface CompareScenarioInput {
  key: string
  label: string
  input: SimInput
}

/**
 * 对比模式下每个情景仍是独立的 SimInput：seed / 目标成功率以情景自己的输入
 * 为准，只有路径预算等 UI 交互参数沿用统一 options。没有输入值时回退 options。
 */
export function resolveScenarioRunOptions(
  options: WorkerRunOptions,
  input: SimInput,
): WorkerRunOptions {
  return {
    ...options,
    seed: input.mc?.seed ?? options.seed,
    targetSuccessRate: input.targetSuccessRate ?? options.targetSuccessRate,
  }
}

export interface ScenarioBundle {
  key: string
  label: string
  input: SimInput
  main: MonteCarloResult
  tiers: BudgetTierSummary[]
  scan: EarliestRetireAgeScan
}

export type WorkerRequest =
  | {
      id: number
      kind: 'current'
      input: SimInput
      options: WorkerRunOptions
    }
  | {
      id: number
      kind: 'compare'
      scenarios: CompareScenarioInput[]
      options: WorkerRunOptions
    }

export type WorkerResponse =
  | {
      type: 'progress'
      id: number
      stage: 'main' | 'tiers' | 'scan' | 'compare'
      done?: number
      total?: number
      message: string
    }
  | { type: 'main'; id: number; result: MonteCarloResult }
  | { type: 'tiers'; id: number; tiers: BudgetTierSummary[] }
  | { type: 'scan'; id: number; scan: EarliestRetireAgeScan }
  | { type: 'compareScenario'; id: number; bundle: ScenarioBundle }
  | { type: 'done'; id: number }
  | { type: 'error'; id: number; message: string }

import {
  SPEND_TIER_FACTORS,
  runMonteCarlo,
  scanEarliestRetireAge,
} from '../engine'
import type { MonteCarloResult, SimInput, SpendTier } from '../engine'
import { resolveScenarioRunOptions } from './workerProtocol'
import type {
  BudgetTierSummary,
  ScenarioBundle,
  WorkerRequest,
  WorkerResponse,
  WorkerRunOptions,
} from './workerProtocol'

const TIER_ORDER: SpendTier[] = ['home', 'nearby', 'travel']
const TIER_LABELS: Record<SpendTier, string> = {
  home: '宅家',
  nearby: '周边',
  travel: '旅居',
}

const scope = self as unknown as {
  postMessage: (response: WorkerResponse) => void
  addEventListener: (
    type: 'message',
    listener: (event: MessageEvent<WorkerRequest>) => void,
  ) => void
}

scope.addEventListener('message', (event) => {
  const request = event.data
  try {
    if (request.kind === 'current') {
      runCurrent(request.id, request.input, request.options)
    } else {
      runCompare(request.id, request.scenarios, request.options)
    }
  } catch (error) {
    scope.postMessage({
      type: 'error',
      id: request.id,
      message: error instanceof Error ? error.message : String(error),
    })
  }
})

function runCurrent(id: number, input: SimInput, options: WorkerRunOptions): void {
  progress(id, 'main', '正在运行主场景蒙特卡洛…')
  const main = runMain(input, options)
  scope.postMessage({ type: 'main', id, result: main })

  progress(id, 'tiers', '正在模拟三档退休生活预算…')
  const tiers = runTiers(input, options, main)
  scope.postMessage({ type: 'tiers', id, tiers })

  progress(id, 'scan', '正在扫描最早退休年龄分布…')
  const scan = scanEarliestRetireAge(input, {
    seed: options.seed,
    paths: options.scanPaths,
    targetSuccessRate: options.targetSuccessRate,
    spendTier: options.spendTier ?? 'home',
    from: options.scanFrom,
    to: options.scanTo,
    step: options.scanStep,
    onProgress: (done, total) => {
      if (done === 1 || done === total || done % 8 === 0) {
        progress(id, 'scan', `扫描最早退休年龄 ${done}/${total}`, done, total)
      }
    },
  })
  scope.postMessage({ type: 'scan', id, scan })
  scope.postMessage({ type: 'done', id })
}

function runCompare(
  id: number,
  scenarios: Array<{ key: string; label: string; input: SimInput }>,
  options: WorkerRunOptions,
): void {
  const bundles: ScenarioBundle[] = []
  scenarios.forEach((scenario, index) => {
    progress(id, 'compare', `正在计算对比情景 ${index + 1}/${scenarios.length}：${scenario.label}`)
    // 对比模式下每个情景仍是独立的 SimInput：seed / targetSuccessRate 以该
    // 情景自己的输入为准，不能沿用第一个情景的 options（否则协议字段被忽略）。
    const scenarioOptions = resolveScenarioRunOptions(options, scenario.input)
    const main = runMain(scenario.input, scenarioOptions)
    const tiers = runTiers(scenario.input, scenarioOptions, main)
    const scan = scanEarliestRetireAge(scenario.input, {
      seed: scenarioOptions.seed,
      paths: scenarioOptions.scanPaths,
      targetSuccessRate: scenarioOptions.targetSuccessRate,
      spendTier: scenarioOptions.spendTier ?? 'home',
      from: scenarioOptions.scanFrom,
      to: scenarioOptions.scanTo,
      step: scenarioOptions.scanStep,
      onProgress: (done, total) => {
        if (done === total) {
          progress(id, 'compare', `对比情景 ${index + 1}/${scenarios.length} 扫描完成`)
        }
      },
    })
    const bundle: ScenarioBundle = {
      key: scenario.key,
      label: scenario.label,
      input: scenario.input,
      main,
      tiers,
      scan,
    }
    bundles.push(bundle)
    scope.postMessage({ type: 'compareScenario', id, bundle })
  })
  scope.postMessage({ type: 'done', id })
}

function runMain(input: SimInput, options: WorkerRunOptions): MonteCarloResult {
  return runMonteCarlo(input, {
    seed: options.seed,
    paths: options.paths,
    retireAge: input.planRetireAge,
    spendTier: options.spendTier ?? 'home',
    targetSuccessRate: options.targetSuccessRate,
  })
}

function runTiers(
  input: SimInput,
  options: WorkerRunOptions,
  homeResult: MonteCarloResult,
): BudgetTierSummary[] {
  const tierPaths = Math.max(1, Math.min(options.tierPaths, options.paths))
  return TIER_ORDER.map((tier) => {
    // 主结果就是宅家档，直接复用，避免同一路径预算重复跑一遍。
    const result =
      tier === 'home'
        ? homeResult
        : runMonteCarlo(input, {
            seed: options.seed,
            paths: tierPaths,
            retireAge: input.planRetireAge,
            spendTier: tier,
            targetSuccessRate: options.targetSuccessRate,
          })
    return {
      tier,
      label: TIER_LABELS[tier],
      factor: SPEND_TIER_FACTORS[tier],
      monthlySpendReal: input.monthlySpendRetireBase * SPEND_TIER_FACTORS[tier],
      successRate: result.successRate,
      successCount: result.successCount,
      successAtTarget: result.successAtTarget,
    }
  })
}

function progress(
  id: number,
  stage: 'main' | 'tiers' | 'scan' | 'compare',
  message: string,
  done?: number,
  total?: number,
): void {
  scope.postMessage({ type: 'progress', id, stage, message, done, total })
}

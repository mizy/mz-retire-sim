import { describe, expect, it } from 'vitest'
import { createPreset } from '../src/sim'
import { resolveScenarioRunOptions } from '../src/ui/workerProtocol'
import type { WorkerRunOptions } from '../src/ui/workerProtocol'

const baseOptions: WorkerRunOptions = {
  seed: 1,
  paths: 100,
  tierPaths: 100,
  scanPaths: 10,
  targetSuccessRate: 0.8,
}

describe('Worker 对比协议', () => {
  it('uses each scenario seed and target instead of the first scenario options', () => {
    const input = createPreset('optimistic')
    input.mc = { paths: 2_000, seed: 777 }
    input.targetSuccessRate = 0.9

    const options = resolveScenarioRunOptions(baseOptions, input)
    expect(options.seed).toBe(777)
    expect(options.targetSuccessRate).toBe(0.9)
    // 路径预算等交互参数仍沿用统一 options。
    expect(options.paths).toBe(100)
    expect(options.scanPaths).toBe(10)
  })

  it('falls back to options when the scenario does not define seed or target', () => {
    const input = createPreset('base')
    input.mc = undefined
    input.targetSuccessRate = undefined

    const options = resolveScenarioRunOptions(baseOptions, input)
    expect(options.seed).toBe(1)
    expect(options.targetSuccessRate).toBe(0.8)
  })
})

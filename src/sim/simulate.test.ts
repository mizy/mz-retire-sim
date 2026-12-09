import { describe, expect, it } from 'vitest'
import {
  createPreset,
  createSeededRng,
  SimInputError,
  simulate,
  type SimInput,
} from './index'

function withOverrides(overrides: Partial<SimInput>): SimInput {
  return { ...createPreset('base'), ...overrides }
}

describe('simulate', () => {
  it('runs the base golden preset deterministically', () => {
    const first = simulate(createPreset('base'))
    const second = simulate(createPreset('base'))

    expect(first.rows).toHaveLength(60)
    expect(first.rows[0]?.age).toBe(35)
    expect(first.meta.deterministic).toBe(true)
    expect(first).toEqual(second)
  })

  it('reproduces the same path for the same seed', () => {
    const first = simulate(createPreset('base'), { rng: createSeededRng(42) })
    const second = simulate(createPreset('base'), { rng: createSeededRng(42) })

    expect(first.meta.deterministic).toBe(false)
    expect(first.rows).toEqual(second.rows)
    expect(first.terminalAssets).toBe(second.terminalAssets)
  })

  it('keeps guardrail spend factor inside its bounds', () => {
    const result = simulate(createPreset('conservative'))
    expect(result.finalSpendFactor).toBeGreaterThanOrEqual(0.7)
    expect(result.finalSpendFactor).toBeLessThanOrEqual(1.3)
  })

  it('rejects a retirement age beyond the simulation horizon', () => {
    expect(() => simulate(withOverrides({ planRetireAge: 96 }))).toThrow(SimInputError)
  })

  it('reports structured field errors', () => {
    try {
      simulate(withOverrides({ monthlyIncome: Number.NaN }))
      expect.unreachable('should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(SimInputError)
      expect((error as SimInputError).field).toBe('monthlyIncome')
      expect((error as SimInputError).code).toBe('INVALID_INPUT')
    }
  })
})

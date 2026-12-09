import { describe, expect, it } from 'vitest'
import { createPreset } from '../src/sim'
import { clampEventAges } from '../src/ui/state'

describe('UI 输入归一化', () => {
  it('clamps preset events that fall before a raised current age', () => {
    const input = createPreset('base')
    const event = input.events?.find((entry) => entry.age === 45)
    expect(event).toBeDefined()

    input.currentAge = 50
    expect(clampEventAges(input)).toBe(true)
    expect(input.events?.every((entry) => entry.age >= 50)).toBe(true)
    expect(event?.age).toBe(50)
  })

  it('clamps events beyond the simulation horizon and reports no change when valid', () => {
    const input = createPreset('base')
    input.events = [{ label: '越界事件', age: 120, amount: -10_000 }]

    expect(clampEventAges(input)).toBe(true)
    expect(input.events?.[0]?.age).toBe((input.endAge ?? 95) - 1)
    expect(clampEventAges(input)).toBe(false)
  })
})

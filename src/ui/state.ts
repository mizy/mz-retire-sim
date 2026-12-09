import { PRESET_IDS, createPreset } from '../engine'
import type { PresetId, SimInput } from '../engine'

export const STORAGE_KEY = 'retire-sim.ui.v1'
export const COMPARE_MAX = 3

export interface CompareEntry {
  key: string
  label: string
  input: SimInput
}

export interface UiState {
  input: SimInput
  nominal: boolean
  activePreset: PresetId | null
  compare: CompareEntry[]
}

export const PRESET_LABELS: Record<PresetId, string> = {
  conservative: '保守',
  base: '基准',
  optimistic: '乐观',
}

export function cloneInput(input: SimInput): SimInput {
  return JSON.parse(JSON.stringify(input)) as SimInput
}

/**
 * 把大事件年龄夹到输入允许的区间 [currentAge, endAge-1]。
 *
 * 引擎的 validateEvent 要求事件年龄 ≥ 当前年龄且 < 模拟终点；当前年龄被
 * 调高后，预设或本地缓存里的事件可能整条失效。UI 在改年龄时调用本函数，
 * 避免把本可修复的输入直接送进 validateSimInput 被整体拒绝。
 */
export function clampEventAges(input: SimInput): boolean {
  const events = input.events
  if (!Array.isArray(events)) {
    return false
  }
  const endAge = input.endAge ?? 95
  const upper = endAge - 1
  let changed = false
  for (const event of events) {
    if (typeof event.age !== 'number' || !Number.isFinite(event.age)) {
      continue
    }
    const next = Math.max(input.currentAge, Math.min(upper, Math.round(event.age)))
    if (next !== event.age) {
      event.age = next
      changed = true
    }
  }
  return changed
}

export function defaultState(): UiState {
  const input = createPreset('base')
  return {
    input,
    nominal: false,
    activePreset: 'base',
    compare: defaultCompareEntries(),
  }
}

export function defaultCompareEntries(): CompareEntry[] {
  return [
    { key: 'conservative', label: PRESET_LABELS.conservative, input: createPreset('conservative') },
    { key: 'base', label: PRESET_LABELS.base, input: createPreset('base') },
  ]
}

export function stateFromPreset(preset: PresetId): UiState {
  const input = createPreset(preset)
  return {
    input,
    nominal: false,
    activePreset: preset,
    compare: defaultCompareEntries(),
  }
}

export function loadState(): UiState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return defaultState()
    }
    const parsed = JSON.parse(raw) as Partial<UiState>
    if (!isRecord(parsed.input)) {
      return defaultState()
    }
    const activePreset =
      parsed.activePreset && PRESET_IDS.includes(parsed.activePreset as PresetId)
        ? (parsed.activePreset as PresetId)
        : null
    const input = parsed.input as SimInput
    clampEventAges(input)
    return {
      input,
      nominal: parsed.nominal !== false,
      activePreset,
      compare: normalizeCompare(parsed.compare),
    }
  } catch {
    return defaultState()
  }
}

export function saveState(state: UiState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        input: state.input,
        nominal: state.nominal,
        activePreset: state.activePreset,
        compare: state.compare,
      }),
    )
  } catch {
    // localStorage 不可用（隐私模式/配额）时静默降级：模拟仍可本地运行。
  }
}

export function normalizeCompare(value: unknown): CompareEntry[] {
  if (!Array.isArray(value)) {
    return defaultCompareEntries()
  }
  const entries: CompareEntry[] = []
  for (const item of value.slice(0, COMPARE_MAX)) {
    if (!isRecord(item) || !isRecord(item.input)) {
      continue
    }
    entries.push({
      key: typeof item.key === 'string' ? item.key : `compare-${entries.length}`,
      label: typeof item.label === 'string' ? item.label : '未命名情景',
      input: item.input as unknown as SimInput,
    })
  }
  return entries.length >= 2 ? entries : defaultCompareEntries()
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 从导出的 JSON / 场景 JSON 中找出 SimInput。 */
export function extractImportedInput(document: unknown): SimInput | null {
  if (!isRecord(document)) {
    return null
  }
  const candidates = [document.inputs, document.input, document.simInput, document.scenarioInput]
  for (const candidate of candidates) {
    if (isRecord(candidate) && typeof candidate.currentAge === 'number') {
      return candidate as unknown as SimInput
    }
  }
  if (typeof document.currentAge === 'number' && isRecord(document.assets)) {
    return document as unknown as SimInput
  }
  return null
}

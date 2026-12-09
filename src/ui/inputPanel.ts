import { createPreset, totalAssets } from '../engine'
import type { PresetId, SimEvent, SimInput } from '../engine'
import { clamp, escapeHtml, formatMoney, formatPercent } from './format'
import { clampEventAges } from './state'
import type { UiState } from './state'

interface FieldSpec {
  path: string
  label: string
  min: number | ((input: SimInput) => number)
  max: number | ((input: SimInput) => number)
  step: number
  unit: string
  group: GroupId
  scale?: number
  digits?: number
  hint?: string
}

type GroupId = 'basic' | 'income' | 'assets' | 'retire' | 'market' | 'pension' | 'health' | 'sim'

interface FieldGroup {
  id: GroupId
  title: string
  subtitle: string
  open: boolean
}

const GROUP_ICONS: Record<GroupId, string> = {
  basic:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="6.5" r="3"/><path d="M4.5 16c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" stroke-linecap="round"/></svg>',
  income:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 15V5M6 9l4-4 4 4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16.5h12" stroke-linecap="round"/></svg>',
  assets:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8H10Z" stroke-linejoin="round"/><path d="M12.6 3.9A6.8 6.8 0 0 1 16.1 7.4H12.6Z" stroke-linejoin="round"/></svg>',
  retire:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 15.5h14" stroke-linecap="round"/><path d="M5 15.5c0-4.2 2.2-7 6-8.4" stroke-linecap="round"/><circle cx="13.6" cy="5.4" r="1.8"/></svg>',
  market:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3.5 15.5V11M8 15.5V7M12.5 15.5V9M17 15.5V4.5" stroke-linecap="round"/></svg>',
  pension:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3l6 2.4v4.3c0 3.4-2.4 5.9-6 7.3-3.6-1.4-6-3.9-6-7.3V5.4Z" stroke-linejoin="round"/><path d="M7.4 9.8l1.8 1.8 3.4-3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  health:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 16.5S3.5 12.7 3.5 8.2A3.4 3.4 0 0 1 10 6.4a3.4 3.4 0 0 1 6.5 1.8c0 4.5-6.5 8.3-6.5 8.3Z" stroke-linejoin="round"/></svg>',
  sim:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="3.5" width="13" height="13" rx="3"/><circle cx="7.4" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="12.6" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="12.4" r="1" fill="currentColor" stroke="none"/></svg>',
}

const GROUPS: FieldGroup[] = [
  { id: 'basic', title: '基础', subtitle: '年龄与退休计划', open: true },
  { id: 'income', title: '收入与储蓄', subtitle: '工作期现金流', open: true },
  { id: 'assets', title: '资产分桶', subtitle: '现金 / 固收 / 权益', open: true },
  { id: 'retire', title: '退休支出', subtitle: '宅家档月支出', open: true },
  { id: 'market', title: '市场假设', subtitle: '通胀、收益、波动、费率', open: false },
  { id: 'pension', title: '社保养老金', subtitle: '月额、起领、指数化', open: false },
  { id: 'health', title: '健康与照护', subtitle: '自由活动年数与照护成本', open: false },
  { id: 'sim', title: '模拟参数', subtitle: '路径数、种子、目标成功率', open: false },
]

const FIELDS: FieldSpec[] = [
  { path: 'currentAge', label: '当前年龄', min: 25, max: 60, step: 1, unit: '岁', group: 'basic' },
  {
    path: 'planRetireAge',
    label: '计划退休年龄',
    min: (input) => input.currentAge + 1,
    max: 75,
    step: 1,
    unit: '岁',
    group: 'basic',
    hint: '结果里的“计划年龄成功率”按这个年龄计算。',
  },
  { path: 'monthlyIncome', label: '月收入（税后）', min: 5_000, max: 100_000, step: 1_000, unit: '元', group: 'income' },
  { path: 'monthlySpendNow', label: '当前月支出', min: 3_000, max: 80_000, step: 500, unit: '元', group: 'income' },
  {
    path: 'monthlySaving',
    label: '月储蓄',
    min: 0,
    max: (input) => input.monthlyIncome,
    step: 500,
    unit: '元',
    group: 'income',
    hint: '工作期按这个金额入账；与「收入 − 支出」偏差 >5% 时引擎会给出提示。',
  },
  { path: 'assets.cash', label: '现金 / 货基', min: 0, max: 10_000_000, step: 10_000, unit: '元', group: 'assets' },
  { path: 'assets.bond', label: '固收', min: 0, max: 10_000_000, step: 10_000, unit: '元', group: 'assets' },
  { path: 'assets.equity', label: '权益', min: 0, max: 10_000_000, step: 10_000, unit: '元', group: 'assets' },
  {
    path: 'monthlySpendRetireBase',
    label: '退休后月支出（宅家档）',
    min: 3_000,
    max: 60_000,
    step: 500,
    unit: '元',
    group: 'retire',
    hint: '周边档 ×1.4、旅居档 ×2.0；三档分别独立模拟，不做线性外推。',
  },
  {
    path: 'inflation',
    label: '年通胀率',
    min: 0,
    max: 0.06,
    step: 0.001,
    unit: '%',
    group: 'market',
    scale: 100,
    digits: 1,
  },
  { path: 'returns.cash.mean', label: '现金名义年化', min: 0, max: 0.12, step: 0.001, unit: '%', group: 'market', scale: 100, digits: 1 },
  { path: 'returns.cash.vol', label: '现金波动率', min: 0, max: 0.3, step: 0.005, unit: '%', group: 'market', scale: 100, digits: 1 },
  { path: 'returns.bond.mean', label: '固收名义年化', min: 0, max: 0.12, step: 0.001, unit: '%', group: 'market', scale: 100, digits: 1 },
  { path: 'returns.bond.vol', label: '固收波动率', min: 0, max: 0.3, step: 0.005, unit: '%', group: 'market', scale: 100, digits: 1 },
  { path: 'returns.equity.mean', label: '权益名义年化', min: 0, max: 0.12, step: 0.001, unit: '%', group: 'market', scale: 100, digits: 1 },
  { path: 'returns.equity.vol', label: '权益波动率', min: 0, max: 0.3, step: 0.005, unit: '%', group: 'market', scale: 100, digits: 1 },
  {
    path: 'feeRate',
    label: '综合年费率',
    min: 0,
    max: 0.03,
    step: 0.0005,
    unit: '%',
    group: 'market',
    scale: 100,
    digits: 2,
    hint: '收益率按费前口径输入；若引用已计提年化，请把费率设为 0，避免二次扣费。',
  },
  { path: 'pension.monthly', label: '养老金月额', min: 0, max: 30_000, step: 100, unit: '元', group: 'pension' },
  { path: 'pension.startAge', label: '起领年龄', min: 50, max: 70, step: 1, unit: '岁', group: 'pension' },
  { path: 'pension.indexation', label: '指数化系数', min: 0, max: 1.5, step: 0.1, unit: '倍', group: 'pension', digits: 1 },
  { path: 'health.healthyLifeEndMean', label: '自由活动终点均值', min: 60, max: 95, step: 1, unit: '岁', group: 'health' },
  { path: 'health.healthyLifeEndSd', label: '自由活动终点标准差', min: 2, max: 12, step: 1, unit: '岁', group: 'health' },
  { path: 'health.lifestyleAdjustYears', label: '生活方式修正', min: -10, max: 10, step: 1, unit: '年', group: 'health' },
  { path: 'health.careProbability', label: '终身需照护概率', min: 0, max: 1, step: 0.05, unit: '%', group: 'health', scale: 100, digits: 0 },
  { path: 'health.careYearsMean', label: '条件照护年数均值', min: 0, max: 20, step: 0.5, unit: '年', group: 'health', digits: 1 },
  { path: 'health.careYearsSd', label: '条件照护年数标准差', min: 0, max: 10, step: 0.5, unit: '年', group: 'health', digits: 1 },
  { path: 'health.careAnnualCost', label: '照护年成本', min: 0, max: 200_000, step: 5_000, unit: '元', group: 'health' },
  { path: 'health.medicalInflation', label: '医疗 / 照护通胀', min: 0, max: 0.1, step: 0.001, unit: '%', group: 'health', scale: 100, digits: 1 },
  { path: 'mc.paths', label: '蒙特卡洛路径数', min: 1_000, max: 20_000, step: 1_000, unit: '条', group: 'sim' },
  {
    path: 'targetSuccessRate',
    label: '目标成功率',
    min: 0.7,
    max: 0.95,
    step: 0.01,
    unit: '%',
    group: 'sim',
    scale: 100,
    digits: 0,
    hint: '用于判断“最早达标年龄”和可达预算档。',
  },
]

export interface InputPanelCallbacks {
  onChange: () => void
  onRerender: () => void
  onReset: () => void
  onImport: () => void
  onPreset: (preset: PresetId) => void
}

export function renderInputPanel(
  container: HTMLElement,
  state: UiState,
  callbacks: InputPanelCallbacks,
): void {
  const input = state.input
  const defaultInput = createPreset(state.activePreset ?? 'base')
  const assetTotal = totalAssets(input.assets)
  const groupsHtml = GROUPS.map((group) => {
    const fields = FIELDS.filter((field) => field.group === group.id)
    const assetSummary =
      group.id === 'assets'
        ? `<div class="asset-summary">
            <span>合计 <strong data-asset-total>${formatMoney(assetTotal)}</strong></span>
            <span data-asset-mix>${assetMixText(input, assetTotal)}</span>
          </div>`
        : ''
    return `<details class="field-group" ${group.open ? 'open' : ''}>
      <summary>
        <span class="group-heading">
          <span class="group-icon" aria-hidden="true">${GROUP_ICONS[group.id]}</span>
          <span class="group-title">${group.title}</span>
        </span>
        <span class="group-subtitle">${group.subtitle}</span>
      </summary>
      <div class="field-list">
        ${fields.map((field) => renderField(field, input, defaultInput)).join('')}
        ${assetSummary}
        ${group.id === 'sim' ? renderSeedField(input) : ''}
      </div>
    </details>`
  }).join('')

  container.innerHTML = `
    <div class="panel-heading">
      <div>
        <h2>输入参数</h2>
        <p class="muted">拖动滑块或直接输入数字，两者实时联动。所有数据只留在本机。</p>
      </div>
      <div class="panel-actions">
        <button type="button" class="btn btn-ghost" data-action="reset">恢复基准默认</button>
        <button type="button" class="btn btn-ghost" data-action="import">导入 JSON</button>
      </div>
    </div>
    <div class="preset-row">
      <span class="preset-label">预设</span>
      ${(['conservative', 'base', 'optimistic'] as PresetId[])
        .map(
          (preset) =>
            `<button type="button" class="chip ${state.activePreset === preset ? 'is-active' : ''}" data-preset="${preset}">
              ${preset === 'conservative' ? '保守' : preset === 'base' ? '基准' : '乐观'}
              <small>${createPreset(preset).planRetireAge} 岁退休</small>
            </button>`,
        )
        .join('')}
      <span class="chip chip--muted">${state.activePreset ? '已载入预设' : '自定义'}</span>
    </div>
    ${groupsHtml}
    ${renderEvents(input)}
    <div class="panel-footer-actions">
      <button type="button" class="btn btn-primary" data-action="simulate">重新模拟</button>
      <span class="muted small">修改参数后会自动重新模拟（防抖 250ms）。</span>
    </div>
  `

  bindControls(container, state, defaultInput, callbacks)
}

function renderField(field: FieldSpec, input: SimInput, defaultInput: SimInput): string {
  const rawValue = getNumber(input, field.path)
  const scale = field.scale ?? 1
  const digits = field.digits ?? 0
  const min = resolveBound(field.min, input)
  const max = resolveBound(field.max, input)
  const displayValue = roundDisplay(rawValue * scale, digits)
  const displayMin = roundDisplay(min * scale, digits)
  const displayMax = roundDisplay(max * scale, digits)
  const displayStep = roundDisplay(field.step * scale, digits)
  const defaultDisplay = roundDisplay(getNumber(defaultInput, field.path) * scale, field.digits ?? 0)
  const id = `field-${field.path.replaceAll('.', '-')}`
  return `<div class="field" data-field="${field.path}">
    <div class="field-head">
      <label for="${id}">${field.label}</label>
      <span class="field-value">
        <input id="${id}" type="number" inputmode="decimal" value="${displayValue}"
          min="${displayMin}" max="${displayMax}" step="${displayStep}"
          data-path="${field.path}" data-role="number" data-scale="${scale}" data-digits="${digits}" />
        <span class="field-unit">${field.unit}</span>
        <button type="button" class="icon-btn" title="恢复默认" data-role="reset" data-path="${field.path}" data-default="${defaultDisplay}">↺</button>
      </span>
    </div>
    <input type="range" value="${displayValue}" min="${displayMin}" max="${displayMax}" step="${displayStep}"
      data-path="${field.path}" data-role="range" data-scale="${scale}" aria-label="${field.label}" />
    ${field.hint ? `<p class="field-hint">${field.hint}</p>` : ''}
  </div>`
}

function renderSeedField(input: SimInput): string {
  return `<div class="field field--plain" data-field="mc.seed">
    <div class="field-head">
      <label for="field-mc-seed">随机种子</label>
      <span class="field-value">
        <input id="field-mc-seed" type="number" inputmode="numeric" step="1" value="${input.mc?.seed ?? 20261208}"
          data-path="mc.seed" data-role="number" data-scale="1" data-digits="0" />
        <button type="button" class="icon-btn" title="恢复默认" data-role="reset" data-path="mc.seed" data-default="20261208">↺</button>
      </span>
    </div>
    <p class="field-hint">同输入 + 同种子 ⇒ 结果可复现。默认 20261208。</p>
  </div>`
}

function renderEvents(input: SimInput): string {
  const events = input.events ?? []
  return `<details class="field-group" open>
    <summary><span class="group-title">大事件</span><span class="group-subtitle">按年龄年初一次性计入</span></summary>
    <div class="events">
      ${
        events.length === 0
          ? '<p class="muted small">暂无大事件。负数为支出，正数为收入。</p>'
          : events
              .map(
                (event, index) => `<div class="event-row" data-event-index="${index}">
                  <label>年龄<input type="number" min="${input.currentAge}" max="${(input.endAge ?? 95) - 1}" step="1" value="${event.age}" data-event-field="age" data-event-index="${index}" /></label>
                  <label>金额<input type="number" step="10000" value="${event.amount}" data-event-field="amount" data-event-index="${index}" /></label>
                  <label class="event-label">说明<input type="text" maxlength="24" value="${escapeHtml(event.label)}" data-event-field="label" data-event-index="${index}" /></label>
                  <button type="button" class="icon-btn" title="删除事件" data-event-remove="${index}">✕</button>
                </div>`,
              )
              .join('')
      }
      <button type="button" class="btn btn-ghost" data-action="add-event">+ 添加事件</button>
    </div>
  </details>`
}

function bindControls(
  container: HTMLElement,
  state: UiState,
  defaultInput: SimInput,
  callbacks: InputPanelCallbacks,
): void {
  container.querySelectorAll<HTMLInputElement>('input[data-role="range"], input[data-role="number"]').forEach((element) => {
    const path = element.dataset.path
    if (!path) {
      return
    }
    const isRange = element.dataset.role === 'range'
    element.addEventListener(isRange ? 'input' : 'input', () => {
      const scale = Number(element.dataset.scale ?? '1')
      const parsed = Number(element.value)
      if (!Number.isFinite(parsed)) {
        return
      }
      const spec = FIELDS.find((field) => field.path === path)
      const min = spec ? resolveBound(spec.min, state.input) : -Infinity
      const max = spec ? resolveBound(spec.max, state.input) : Infinity
      const value = clamp(parsed / scale, min, max)
      setNumber(state.input, path, value)
      syncField(container, path, value, spec, state.input)
      refreshDependentFields(container, state.input)
      callbacks.onChange()
    })
    element.addEventListener('blur', () => {
      const scale = Number(element.dataset.scale ?? '1')
      const spec = FIELDS.find((field) => field.path === path)
      const min = spec ? resolveBound(spec.min, state.input) : -Infinity
      const max = spec ? resolveBound(spec.max, state.input) : Infinity
      const current = getNumber(state.input, path)
      const value = clamp(Number(element.value) / scale, min, max)
      setNumber(state.input, path, value)
      syncField(container, path, value, spec, state.input)
      refreshDependentFields(container, state.input)
      if (value !== current) {
        callbacks.onChange()
      }
    })
  })

  container.querySelectorAll<HTMLButtonElement>('button[data-role="reset"]').forEach((button) => {
    button.addEventListener('click', () => {
      const path = button.dataset.path
      if (!path) {
        return
      }
      const spec = FIELDS.find((field) => field.path === path)
      const value = getNumber(defaultInput, path)
      setNumber(state.input, path, value)
      syncField(container, path, value, spec, state.input)
      refreshDependentFields(container, state.input)
      callbacks.onChange()
    })
  })

  container.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
    button.addEventListener('click', () => {
      const preset = button.dataset.preset as PresetId | undefined
      if (preset) {
        callbacks.onPreset(preset)
      }
    })
  })

  container.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      switch (button.dataset.action) {
        case 'reset':
          callbacks.onReset()
          break
        case 'import':
          callbacks.onImport()
          break
        case 'simulate':
          callbacks.onChange()
          break
        case 'add-event':
          addEvent(state.input)
          callbacks.onRerender()
          callbacks.onChange()
          break
        default:
          break
      }
    })
  })

  container.querySelectorAll<HTMLElement>('[data-event-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.eventRemove)
      if (Array.isArray(state.input.events)) {
        state.input.events.splice(index, 1)
        callbacks.onRerender()
        callbacks.onChange()
      }
    })
  })

  container.querySelectorAll<HTMLInputElement>('[data-event-field]').forEach((element) => {
    element.addEventListener('input', () => {
      const index = Number(element.dataset.eventIndex)
      const field = element.dataset.eventField as keyof SimEvent | undefined
      const events = state.input.events ?? []
      const event = events[index]
      if (!field || !event) {
        return
      }
      if (field === 'label') {
        event.label = element.value
      } else {
        const value = Number(element.value)
        if (Number.isFinite(value)) {
          if (field === 'age') {
            event.age = clamp(Math.round(value), state.input.currentAge, (state.input.endAge ?? 95) - 1)
          } else {
            event.amount = value
          }
        }
      }
      callbacks.onChange()
    })
  })

  refreshDependentFields(container, state.input)
}

function refreshDependentFields(container: HTMLElement, input: SimInput): void {
  input.planRetireAge = clamp(input.planRetireAge, input.currentAge + 1, 75)
  input.monthlySaving = clamp(input.monthlySaving, 0, input.monthlyIncome)
  if (clampEventAges(input)) {
    syncEventAgeFields(container, input)
  }
  const total = totalAssets(input.assets)
  const totalNode = container.querySelector<HTMLElement>('[data-asset-total]')
  if (totalNode) {
    totalNode.textContent = formatMoney(total)
  }
  const mixNode = container.querySelector<HTMLElement>('[data-asset-mix]')
  if (mixNode) {
    mixNode.textContent = assetMixText(input, total)
  }
  const saving = FIELDS.find((field) => field.path === 'monthlySaving')
  if (saving) {
    syncField(container, 'monthlySaving', input.monthlySaving, saving, input)
  }
  const retire = FIELDS.find((field) => field.path === 'planRetireAge')
  if (retire) {
    syncField(container, 'planRetireAge', input.planRetireAge, retire, input)
  }
}

function syncEventAgeFields(container: HTMLElement, input: SimInput): void {
  container
    .querySelectorAll<HTMLInputElement>('input[data-event-field="age"]')
    .forEach((element) => {
      const index = Number(element.dataset.eventIndex)
      const event = input.events?.[index]
      if (!event || document.activeElement === element) {
        return
      }
      element.min = String(input.currentAge)
      element.max = String((input.endAge ?? 95) - 1)
      element.value = String(event.age)
    })
}

function syncField(
  container: HTMLElement,
  path: string,
  storedValue: number,
  spec: FieldSpec | undefined,
  input: SimInput,
): void {
  const digits = spec?.digits ?? 0
  const scale = spec?.scale ?? 1
  const display = roundDisplay(storedValue * scale, digits)
  const min = spec ? resolveBound(spec.min, input) : undefined
  const max = spec ? resolveBound(spec.max, input) : undefined
  container.querySelectorAll<HTMLInputElement>(`input[data-path="${cssEscape(path)}"]`).forEach((element) => {
    if (element.dataset.role === 'number' || element.dataset.role === 'range') {
      if (min !== undefined && max !== undefined) {
        element.min = String(roundDisplay(min * scale, digits))
        element.max = String(roundDisplay(max * scale, digits))
      }
      if (document.activeElement !== element || element.dataset.role === 'range') {
        element.value = String(display)
      }
    }
  })
}

function resolveBound(bound: number | ((input: SimInput) => number), input: SimInput): number {
  return typeof bound === 'function' ? bound(input) : bound
}

function getNumber(input: SimInput, path: string): number {
  let current: unknown = input
  for (const segment of path.split('.')) {
    if (typeof current !== 'object' || current === null) {
      return 0
    }
    current = (current as Record<string, unknown>)[segment]
  }
  return typeof current === 'number' ? current : 0
}

function setNumber(input: SimInput, path: string, value: number): void {
  const segments = path.split('.')
  let current: Record<string, unknown> = input as unknown as Record<string, unknown>
  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index]
    if (!segment) {
      return
    }
    const next = current[segment]
    if (typeof next !== 'object' || next === null) {
      current[segment] = {}
    }
    current = current[segment] as Record<string, unknown>
  }
  const leaf = segments[segments.length - 1]
  if (leaf) {
    current[leaf] = value
  }
}

function addEvent(input: SimInput): void {
  const events = input.events ?? []
  const age = Math.min(input.planRetireAge, (input.endAge ?? 95) - 1)
  events.push({ age, amount: -100_000, label: '新事件', kind: 'other' })
  input.events = events
}

function assetMixText(input: SimInput, total: number): string {
  if (total <= 0) {
    return '现金 0% · 固收 0% · 权益 0%'
  }
  return `现金 ${formatPercent(input.assets.cash / total, 0)} · 固收 ${formatPercent(
    input.assets.bond / total,
    0,
  )} · 权益 ${formatPercent(input.assets.equity / total, 0)}`
}

function roundDisplay(value: number, digits: number): number {
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}

function cssEscape(value: string): string {
  return value.replaceAll('"', '\\"')
}

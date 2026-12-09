import type {
  EarliestRetireAgeScan,
  MonteCarloResult,
  SimInput,
} from '../engine'
import {
  DISCLAIMER,
  formatAge,
  formatDateStamp,
  formatDateTime,
  formatMoney,
  formatPercent,
  formatYears,
} from './format'
import type { BudgetTierSummary } from './workerProtocol'

export interface ExportContext {
  input: SimInput
  main: MonteCarloResult
  tiers: BudgetTierSummary[]
  scan: EarliestRetireAgeScan
  nominal: boolean
}

export function buildExportPayload(context: ExportContext, generatedAt: Date): Record<string, unknown> {
  const { input, main, tiers, scan, nominal } = context
  const terminal = nominal ? main.terminalNominal : main.terminal
  return {
    schema: 'retire-sim.export.v1',
    scenario: {
      id: input.id ?? 'custom',
      label: input.label ?? '自定义情景',
    },
    seed: main.seed,
    engineVersion: main.meta.engineVersion,
    generatedAt: generatedAt.toISOString(),
    disclaimer: DISCLAIMER,
    inputs: input,
    assumptions: {
      currency: 'CNY',
      valueBasis: nominal ? 'nominal' : 'real',
      paths: main.paths,
      targetSuccessRate: main.targetSuccessRate,
      spendTier: main.spendTier,
      scanPaths: scan.scan.paths,
      scanFingerprint: scan.scanFingerprint,
      pathFingerprint: main.pathFingerprint,
      note: '收益率按名义年化费前输入；feeRate 按月计提。若输入的是已计提年化，请把 feeRate 设为 0。',
    },
    result: {
      successRate: main.successRate,
      successAtTarget: main.successAtTarget,
      earliestRetireAge: {
        targetAge: scan.targetAge,
        percentiles: scan.percentiles,
        infeasible: scan.infeasible,
        feasibleShare: scan.feasibleShare,
        distribution: scan.earliestAgeDistribution,
        successByAge: scan.successByAge,
      },
      terminal,
      fanChart: nominal ? main.fanChartNominal : main.fanChart,
      depletion: main.depletion,
      health: main.health,
      withdrawal: main.withdrawal,
      budgetTiers: tiers,
    },
    meta: main.meta,
  }
}

export function exportFileBase(input: SimInput, date: Date): string {
  const scenario = (input.id ?? 'custom').replaceAll(/[^a-zA-Z0-9_-]/g, '-')
  return `retire-sim-${scenario}-${formatDateStamp(date)}`
}

export function downloadJson(payload: Record<string, unknown>, filename: string): void {
  const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
    type: 'application/json;charset=utf-8',
  })
  downloadBlob(blob, filename)
}

export function downloadPng(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (blob) {
      downloadBlob(blob, filename)
    }
  }, 'image/png')
}

export function renderExportCard(
  canvas: HTMLCanvasElement,
  context: ExportContext,
  generatedAt: Date,
): void {
  const width = 1200
  const height = 820
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }
  const { input, main, tiers, scan, nominal } = context
  const terminal = nominal ? main.terminalNominal : main.terminal

  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, width, height)
  const gradient = ctx.createLinearGradient(0, 0, width, 180)
  gradient.addColorStop(0, '#0f766e')
  gradient.addColorStop(1, '#115e59')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, 150)

  ctx.fillStyle = '#ffffff'
  ctx.font = '700 38px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText('退休人生模拟器 · 结果卡片', 56, 66)
  ctx.font = '400 20px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#d1fae5'
  ctx.fillText(`${input.label ?? '自定义情景'} · 计划 ${input.planRetireAge} 岁退休 · 模拟至 ${input.endAge ?? 95} 岁`, 56, 102)
  ctx.fillStyle = '#fecaca'
  ctx.font = '700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText('教育性模拟，不构成投资建议', width - 330, 60)
  ctx.font = '400 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#fee2e2'
  ctx.fillText('不接真实账户 · 不抓实时净值 · 不做自动交易', width - 330, 88)

  const cards = [
    { label: '最早退休年龄 P50', value: formatAge(scan.percentiles.p50), note: `可行路径 ${formatPercent(scan.feasibleShare)}` },
    { label: '计划年龄成功率', value: formatPercent(main.successRate), note: `${main.successCount.toLocaleString('zh-CN')} / ${main.paths.toLocaleString('zh-CN')} 路径` },
    { label: `${main.meta.endAge} 岁终值 P50`, value: formatMoney(terminal.p50, 1), note: `P10 ${formatMoney(terminal.p10, 1)}` },
    { label: '自由活动年数 P50', value: formatYears(main.health.freeYears.p50), note: `需照护路径 ${formatPercent(main.health.careShare)}` },
  ]
  const cardWidth = (width - 112 - 24 * 3) / 4
  cards.forEach((card, index) => {
    const x = 56 + index * (cardWidth + 24)
    roundedRect(ctx, x, 188, cardWidth, 112, 16)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.strokeStyle = '#dbe4ee'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#64748b'
    ctx.font = '400 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.fillText(card.label, x + 18, 220)
    ctx.fillStyle = '#0f172a'
    ctx.font = '700 31px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.fillText(card.value, x + 18, 260)
    ctx.fillStyle = '#64748b'
    ctx.font = '400 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.fillText(card.note, x + 18, 285)
  })

  drawFanChart(ctx, input, main, nominal, 56, 330, width - 112, 270)

  ctx.fillStyle = '#0f172a'
  ctx.font = '700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText('退休生活预算档（计划年龄）', 56, 646)
  tiers.forEach((tier, index) => {
    const x = 56 + index * 300
    roundedRect(ctx, x, 664, 280, 62, 12)
    ctx.fillStyle = tier.successAtTarget ? '#ecfdf5' : '#f8fafc'
    ctx.fill()
    ctx.strokeStyle = tier.successAtTarget ? '#6ee7b7' : '#dbe4ee'
    ctx.stroke()
    ctx.fillStyle = '#334155'
    ctx.font = '600 16px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.fillText(`${tier.label} · ${formatMoney(tier.monthlySpendReal, 0)}/月`, x + 14, 690)
    ctx.fillStyle = tier.successAtTarget ? '#047857' : '#64748b'
    ctx.font = '400 14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.fillText(`成功率 ${formatPercent(tier.successRate)} ${tier.successAtTarget ? '· 达标' : '· 未达标'}`, x + 14, 712)
  })

  ctx.fillStyle = '#64748b'
  ctx.font = '400 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText(`生成时间 ${formatDateTime(generatedAt)} · seed ${main.seed} · engine ${main.meta.engineVersion}`, 56, 762)
  ctx.fillStyle = '#b45309'
  ctx.font = '600 14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText(DISCLAIMER, 56, 790)
}

function drawFanChart(
  ctx: CanvasRenderingContext2D,
  input: SimInput,
  main: MonteCarloResult,
  nominal: boolean,
  x0: number,
  y0: number,
  width: number,
  height: number,
): void {
  const points = nominal ? main.fanChartNominal : main.fanChart
  if (points.length === 0) {
    return
  }
  const left = x0 + 64
  const right = x0 + width - 16
  const top = y0 + 36
  const bottom = y0 + height - 28
  const ages = points.map((point) => point.age)
  const values = points.flatMap((point) => [point.p10, point.p50, point.p90])
  const ageMin = Math.min(...ages)
  const ageMax = Math.max(...ages)
  const valueMin = Math.min(0, ...values)
  const valueMax = Math.max(1, ...values)
  const pad = (valueMax - valueMin) * 0.08 || 1
  const x = (age: number): number => left + ((age - ageMin) / Math.max(1, ageMax - ageMin)) * (right - left)
  const y = (value: number): number =>
    bottom - ((value - (valueMin - pad)) / (valueMax + pad - (valueMin - pad))) * (bottom - top)

  roundedRect(ctx, x0, y0, width, height, 16)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = '#dbe4ee'
  ctx.stroke()
  ctx.fillStyle = '#0f172a'
  ctx.font = '700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText(`资产曲线（${nominal ? '名义值' : '今日购买力'}）`, x0 + 20, y0 + 26)

  for (let tick = 0; tick <= 4; tick += 1) {
    const value = valueMin - pad + ((valueMax + pad - (valueMin - pad)) * tick) / 4
    const py = y(value)
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(left, py)
    ctx.lineTo(right, py)
    ctx.stroke()
    ctx.fillStyle = '#64748b'
    ctx.font = '400 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(axisMoney(value), left - 8, py + 4)
    ctx.textAlign = 'left'
  }

  const step = ageMax - ageMin > 40 ? 10 : ageMax - ageMin > 20 ? 5 : 2
  for (let age = Math.ceil(ageMin / step) * step; age <= ageMax; age += step) {
    ctx.fillStyle = '#64748b'
    ctx.font = '400 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${age}`, x(age), bottom + 20)
  }
  ctx.textAlign = 'left'

  ctx.beginPath()
  points.forEach((point, index) => {
    const px = x(point.age)
    const py = y(point.p90)
    if (index === 0) {
      ctx.moveTo(px, py)
    } else {
      ctx.lineTo(px, py)
    }
  })
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index]
    if (point) {
      ctx.lineTo(x(point.age), y(point.p10))
    }
  }
  ctx.closePath()
  ctx.fillStyle = 'rgba(96, 165, 250, 0.24)'
  ctx.fill()

  ctx.beginPath()
  points.forEach((point, index) => {
    const px = x(point.age)
    const py = y(point.p50)
    if (index === 0) {
      ctx.moveTo(px, py)
    } else {
      ctx.lineTo(px, py)
    }
  })
  ctx.strokeStyle = '#1d4ed8'
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(left, y(0))
  ctx.lineTo(right, y(0))
  ctx.stroke()

  const retireX = x(input.planRetireAge)
  ctx.strokeStyle = '#ea580c'
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(retireX, top)
  ctx.lineTo(retireX, bottom)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = '#ea580c'
  ctx.font = '600 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  ctx.fillText('退休', retireX + 4, top + 12)
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function axisMoney(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 100_000_000) {
    return `${(value / 100_000_000).toFixed(1)} 亿`
  }
  if (abs >= 10_000) {
    return `${(value / 10_000).toFixed(0)} 万`
  }
  return `${Math.round(value)}`
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

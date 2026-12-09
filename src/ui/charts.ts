import type {
  AssetPercentilePoint,
  EarliestRetireAgeScan,
  SimInput,
} from '../engine'
import { escapeHtml, formatMoney, formatPercent } from './format'

interface ChartBox {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
}

const FAN_BOX: ChartBox = { width: 860, height: 320, left: 76, right: 18, top: 34, bottom: 40 }
const SUCCESS_BOX: ChartBox = { width: 860, height: 300, left: 56, right: 18, top: 28, bottom: 38 }
const HIST_BOX: ChartBox = { width: 860, height: 200, left: 56, right: 18, top: 24, bottom: 38 }
const OVERLAY_BOX: ChartBox = { width: 860, height: 300, left: 76, right: 18, top: 34, bottom: 40 }

export function fanChartSvg(
  points: AssetPercentilePoint[],
  input: SimInput,
  nominal: boolean,
): string {
  if (points.length === 0) {
    return emptyChart('暂无资产曲线数据')
  }
  const box = FAN_BOX
  const xMin = points[0]?.age ?? input.currentAge
  const xMax = points[points.length - 1]?.age ?? input.endAge ?? 95
  const values = points.flatMap((point) => [point.p10, point.p50, point.p90])
  const yMin = Math.min(0, ...values)
  const yMax = Math.max(1, ...values)
  const pad = (yMax - yMin) * 0.08 || 1
  const domain = { xMin, xMax: Math.max(xMin + 1, xMax), yMin: yMin - pad, yMax: yMax + pad }
  const x = (age: number): number =>
    box.left + ((age - domain.xMin) / (domain.xMax - domain.xMin)) * (box.width - box.left - box.right)
  const y = (value: number): number =>
    box.height - box.bottom - ((value - domain.yMin) / (domain.yMax - domain.yMin)) * (box.height - box.top - box.bottom)

  const upper = points.map((point) => `${x(point.age).toFixed(1)},${y(point.p90).toFixed(1)}`)
  const lower = [...points].reverse().map((point) => `${x(point.age).toFixed(1)},${y(point.p10).toFixed(1)}`)
  const bandPath = `M ${upper.join(' L ')} L ${lower.join(' L ')} Z`
  const medianPath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(point.age).toFixed(1)} ${y(point.p50).toFixed(1)}`)
    .join(' ')

  const yTicks = ticks(domain.yMin, domain.yMax, 5)
  const xTicks = ageTicks(domain.xMin, domain.xMax)
  const zeroY = y(0)

  const markers: string[] = []
  const retireAge = input.planRetireAge
  markers.push(markerFlag(x(retireAge), '退休', '#ea580c', box))
  markers.push(markerLine(x(input.pension.startAge), '养老金', '#059669', box))
  const eventAges = [...new Set((input.events ?? []).map((event) => event.age))]
  for (const age of eventAges) {
    if (age >= domain.xMin && age <= domain.xMax) {
      markers.push(
        `<line x1="${x(age).toFixed(1)}" y1="${box.top}" x2="${x(age).toFixed(1)}" y2="${box.height - box.bottom}" stroke="#7c3aed" stroke-width="1" stroke-dasharray="2 4" opacity="0.45" />`,
      )
    }
  }

  return `<svg class="chart" viewBox="0 0 ${box.width} ${box.height}" role="img" aria-label="资产 P10/P50/P90 曲线">
    <defs>
      <linearGradient id="fan-band" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.32" />
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.05" />
      </linearGradient>
      <linearGradient id="fan-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#0f766e" />
        <stop offset="55%" stop-color="#0d9488" />
        <stop offset="100%" stop-color="#1d4ed8" />
      </linearGradient>
    </defs>
    <rect width="${box.width}" height="${box.height}" fill="transparent" />
    ${gridLines(box, yTicks.map((value) => ({ value, y: y(value) })))}
    ${yTicks
      .map(
        (value) =>
          `<text x="${box.left - 10}" y="${y(value) + 4}" text-anchor="end" class="axis-label">${axisMoney(value)}</text>`,
      )
      .join('')}
    ${xTicks
      .map(
        (age) =>
          `<text x="${x(age)}" y="${box.height - 12}" text-anchor="middle" class="axis-label">${age} 岁</text>`,
      )
      .join('')}
    <line x1="${box.left}" y1="${zeroY}" x2="${box.width - box.right}" y2="${zeroY}" stroke="#94a3b8" stroke-width="1" />
    <path d="${bandPath}" fill="url(#fan-band)" stroke="#7dd3fc" stroke-opacity="0.35" stroke-width="0.6" />
    <path d="${medianPath}" fill="none" stroke="url(#fan-line)" stroke-width="3" stroke-linejoin="round" />
    ${markers.join('')}
    <g class="legend">
      <rect x="${box.width - 250}" y="8" width="14" height="14" rx="3" fill="url(#fan-band)" stroke="#7dd3fc" stroke-opacity="0.6" />
      <text x="${box.width - 230}" y="20" class="axis-label">P10–P90</text>
      <line x1="${box.width - 160}" y1="15" x2="${box.width - 138}" y2="15" stroke="url(#fan-line)" stroke-width="3" />
      <text x="${box.width - 132}" y="20" class="axis-label">P50</text>
    </g>
    <text x="${box.left}" y="20" class="chart-caption">资产曲线（${nominal ? '名义值' : '今日购买力'}）</text>
  </svg>`
}

export function successChartSvg(scan: EarliestRetireAgeScan): string {
  const box = SUCCESS_BOX
  const points = scan.successByAge
  if (points.length === 0) {
    return emptyChart('暂无成功率-年龄数据')
  }
  const xMin = points[0]?.age ?? 0
  const xMax = points[points.length - 1]?.age ?? 1
  const x = (age: number): number =>
    box.left + ((age - xMin) / Math.max(1, xMax - xMin)) * (box.width - box.left - box.right)
  const y = (rate: number): number =>
    box.height - box.bottom - rate * (box.height - box.top - box.bottom)

  const line = points
    .map((entry, index) => `${index === 0 ? 'M' : 'L'} ${x(entry.age).toFixed(1)} ${y(entry.successRate).toFixed(1)}`)
    .join(' ')
  const areaPath = `${line} L ${x(xMax).toFixed(1)} ${(box.height - box.bottom).toFixed(1)} L ${x(xMin).toFixed(1)} ${(box.height - box.bottom).toFixed(1)} Z`
  const targetAge = scan.targetAge
  const targetMarker =
    targetAge === null
      ? ''
      : `<circle cx="${x(targetAge).toFixed(1)}" cy="${y(scan.targetSuccessRate).toFixed(1)}" r="5" fill="#ea580c" stroke="#fff" stroke-width="2" />
         <text x="${x(targetAge).toFixed(1)}" y="${(y(scan.targetSuccessRate) - 10).toFixed(1)}" text-anchor="middle" class="chart-note">${targetAge} 岁达标</text>`

  return `<svg class="chart" viewBox="0 0 ${box.width} ${box.height}" role="img" aria-label="成功率-年龄曲线">
    <defs>
      <linearGradient id="success-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#14b8a6" stop-opacity="0.28" />
        <stop offset="100%" stop-color="#14b8a6" stop-opacity="0.02" />
      </linearGradient>
      <linearGradient id="success-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#0f766e" />
        <stop offset="100%" stop-color="#0ea5e9" />
      </linearGradient>
    </defs>
    ${[0, 0.25, 0.5, 0.75, 1]
      .map(
        (rate) =>
          `<line x1="${box.left}" y1="${y(rate)}" x2="${box.width - box.right}" y2="${y(rate)}" stroke="#e2e8f0" stroke-width="1" />
           <text x="${box.left - 8}" y="${y(rate) + 4}" text-anchor="end" class="axis-label">${Math.round(rate * 100)}%</text>`,
      )
      .join('')}
    ${ageTicks(xMin, xMax)
      .map(
        (age) =>
          `<text x="${x(age)}" y="${box.height - 12}" text-anchor="middle" class="axis-label">${age} 岁</text>`,
      )
      .join('')}
    <line x1="${box.left}" y1="${y(0.7)}" x2="${box.width - box.right}" y2="${y(0.7)}" stroke="#cbd5e1" stroke-dasharray="4 5" />
    <line x1="${box.left}" y1="${y(0.95)}" x2="${box.width - box.right}" y2="${y(0.95)}" stroke="#cbd5e1" stroke-dasharray="4 5" />
    <line x1="${box.left}" y1="${y(scan.targetSuccessRate)}" x2="${box.width - box.right}" y2="${y(scan.targetSuccessRate)}" stroke="#ea580c" stroke-width="1.5" stroke-dasharray="6 4" />
    <text x="${box.width - box.right - 2}" y="${y(scan.targetSuccessRate) - 6}" text-anchor="end" class="chart-note">目标 ${formatPercent(scan.targetSuccessRate)}</text>
    <path d="${areaPath}" fill="url(#success-area)" stroke="none" />
    <path d="${line}" fill="none" stroke="url(#success-line)" stroke-width="3" stroke-linejoin="round" />
    ${targetMarker}
    <text x="${box.left}" y="18" class="chart-caption">成功率-年龄曲线（扫描 ${scan.scan.paths.toLocaleString('zh-CN')} 条路径）</text>
  </svg>`
}

export function earliestHistogramSvg(scan: EarliestRetireAgeScan): string {
  const box = HIST_BOX
  const buckets = new Map<number, number>()
  for (const entry of scan.earliestAgeDistribution) {
    const lower = Math.floor(entry.age / 5) * 5
    buckets.set(lower, (buckets.get(lower) ?? 0) + entry.count)
  }
  const keys = [...buckets.keys()].sort((left, right) => left - right)
  const total = scan.scan.paths
  const maxShare = Math.max(
    scan.infeasible.share,
    ...keys.map((key) => (buckets.get(key) ?? 0) / total),
    0.01,
  )
  const slot = (box.width - box.left - box.right) / Math.max(1, keys.length + (scan.infeasible.count > 0 ? 1 : 0))
  const bars: string[] = []
  keys.forEach((key, index) => {
    const share = (buckets.get(key) ?? 0) / total
    const h = (share / maxShare) * (box.height - box.top - box.bottom)
    const x = box.left + index * slot + slot * 0.12
    const y = box.height - box.bottom - h
    bars.push(
      `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(slot * 0.76).toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="4" fill="url(#bar-teal)" />`,
      `<text x="${(x + slot * 0.38).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" class="chart-note">${formatPercent(share, 1)}</text>`,
      `<text x="${(x + slot * 0.38).toFixed(1)}" y="${box.height - 14}" text-anchor="middle" class="axis-label">${key}–${key + 4}</text>`,
    )
  })
  if (scan.infeasible.count > 0) {
    const index = keys.length
    const share = scan.infeasible.share
    const h = (share / maxShare) * (box.height - box.top - box.bottom)
    const x = box.left + index * slot + slot * 0.12
    bars.push(
      `<rect x="${x.toFixed(1)}" y="${(box.height - box.bottom - h).toFixed(1)}" width="${(slot * 0.76).toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="4" fill="#ef4444" />`,
      `<text x="${(x + slot * 0.38).toFixed(1)}" y="${(box.height - box.bottom - h - 5).toFixed(1)}" text-anchor="middle" class="chart-note">${formatPercent(share, 1)}</text>`,
      `<text x="${(x + slot * 0.38).toFixed(1)}" y="${box.height - 14}" text-anchor="middle" class="axis-label">无法退休</text>`,
    )
  }

  return `<svg class="chart chart--short" viewBox="0 0 ${box.width} ${box.height}" role="img" aria-label="最早退休年龄分布">
    <defs>
      <linearGradient id="bar-teal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2dd4bf" />
        <stop offset="100%" stop-color="#0d9488" />
      </linearGradient>
      <linearGradient id="bar-red" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f87171" />
        <stop offset="100%" stop-color="#dc2626" />
      </linearGradient>
    </defs>
    <text x="${box.left}" y="16" class="chart-caption">逐路径最早可行退休年龄分布（每 5 岁一档）</text>
    <line x1="${box.left}" y1="${box.height - box.bottom}" x2="${box.width - box.right}" y2="${box.height - box.bottom}" stroke="#cbd5e1" />
    ${bars.join('')}
  </svg>`
}

export function overlayMedianChart(
  series: Array<{ label: string; color: string; points: AssetPercentilePoint[] }>,
  startAge: number,
  endAge: number,
): string {
  const box = OVERLAY_BOX
  const allValues = series.flatMap((entry) => entry.points.map((point) => point.p50))
  if (allValues.length === 0) {
    return emptyChart('暂无对比曲线')
  }
  const yMin = Math.min(0, ...allValues)
  const yMax = Math.max(1, ...allValues)
  const pad = (yMax - yMin) * 0.08 || 1
  const x = (age: number): number =>
    box.left + ((age - startAge) / Math.max(1, endAge - startAge)) * (box.width - box.left - box.right)
  const y = (value: number): number =>
    box.height - box.bottom - ((value - (yMin - pad)) / (yMax + pad - (yMin - pad))) * (box.height - box.top - box.bottom)

  const yTicks = ticks(yMin - pad, yMax + pad, 5)
  const paths = series
    .map((entry) => {
      const path = entry.points
        .map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(point.age).toFixed(1)} ${y(point.p50).toFixed(1)}`)
        .join(' ')
      return `<path d="${path}" fill="none" stroke="${entry.color}" stroke-width="2.5" stroke-linejoin="round" />`
    })
    .join('')

  return `<svg class="chart" viewBox="0 0 ${box.width} ${box.height}" role="img" aria-label="情景资产中位数对比">
    ${yTicks
      .map(
        (value) =>
          `<line x1="${box.left}" y1="${y(value)}" x2="${box.width - box.right}" y2="${y(value)}" stroke="#e2e8f0" />
           <text x="${box.left - 8}" y="${y(value) + 4}" text-anchor="end" class="axis-label">${axisMoney(value)}</text>`,
      )
      .join('')}
    ${ageTicks(startAge, endAge)
      .map(
        (age) =>
          `<text x="${x(age)}" y="${box.height - 12}" text-anchor="middle" class="axis-label">${age} 岁</text>`,
      )
      .join('')}
    <line x1="${box.left}" y1="${y(0)}" x2="${box.width - box.right}" y2="${y(0)}" stroke="#94a3b8" />
    ${paths}
    <g class="legend">
      ${series
        .map((entry, index) => {
          const offset = index * 108
          return `<line x1="${box.left + offset}" y1="16" x2="${box.left + offset + 20}" y2="16" stroke="${entry.color}" stroke-width="3" />
            <text x="${box.left + offset + 26}" y="20" class="axis-label">${escapeHtml(entry.label)}</text>`
        })
        .join('')}
    </g>
  </svg>`
}

function markerLine(x: number, label: string, color: string, box: ChartBox): string {
  return `<line x1="${x.toFixed(1)}" y1="${box.top}" x2="${x.toFixed(1)}" y2="${box.height - box.bottom}" stroke="${color}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.85" />
    <text x="${(x + 4).toFixed(1)}" y="${box.top + 12}" fill="${color}" class="chart-note">${label}</text>`
}

function markerFlag(x: number, label: string, color: string, box: ChartBox): string {
  const width = label.length * 12 + 16
  const px = Math.min(Math.max(x + 6, box.left), box.width - box.right - width)
  return `<line x1="${x.toFixed(1)}" y1="${box.top}" x2="${x.toFixed(1)}" y2="${box.height - box.bottom}" stroke="${color}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.85" />
    <g transform="translate(${px.toFixed(1)}, ${(box.top + 2).toFixed(1)})">
      <rect width="${width}" height="18" rx="9" fill="${color}" />
      <text x="${width / 2}" y="12.5" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${label}</text>
    </g>`
}

function gridLines(box: ChartBox, lines: Array<{ y: number; value: number }>): string {
  return lines
    .map(
      (line) =>
        `<line x1="${box.left}" y1="${line.y}" x2="${box.width - box.right}" y2="${line.y}" stroke="#e2e8f0" stroke-width="1" />`,
    )
    .join('')
}

function ticks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return [0]
  }
  const step = (max - min) / (count - 1)
  return Array.from({ length: count }, (_unused, index) => min + step * index)
}

function ageTicks(min: number, max: number): number[] {
  const span = Math.max(1, max - min)
  const step = span > 40 ? 10 : span > 20 ? 5 : 2
  const result: number[] = []
  const first = Math.ceil(min / step) * step
  for (let age = first; age <= max; age += step) {
    result.push(age)
  }
  if (result.length === 0) {
    result.push(Math.round(min))
  }
  return result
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

function emptyChart(message: string): string {
  return `<div class="chart-empty">${escapeHtml(message)}</div>`
}

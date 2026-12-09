import { simulate } from '../engine'
import type {
  EarliestRetireAgeScan,
  MonteCarloResult,
  SimInput,
  SimRow,
  SimulationResult,
  SpendTier,
} from '../engine'
import { earliestHistogramSvg, fanChartSvg, successChartSvg } from './charts'
import {
  DISCLAIMER,
  SHORT_DISCLAIMER,
  escapeHtml,
  formatAge,
  formatMoney,
  formatPercent,
  formatYears,
} from './format'
import type { BudgetTierSummary } from './workerProtocol'

export interface ReportView {
  status: 'idle' | 'running' | 'partial' | 'ready' | 'error'
  main?: MonteCarloResult
  tiers?: BudgetTierSummary[]
  scan?: EarliestRetireAgeScan
  message: string
  error?: string
}

export interface KpiSnapshot {
  earliest: string
  success: string
  terminal: string
  freeYears: string
  ready: boolean
}

const TIER_LABELS: Record<SpendTier, string> = {
  home: '宅家',
  nearby: '周边',
  travel: '旅居',
}

export function renderResults(
  container: HTMLElement,
  input: SimInput,
  report: ReportView,
  nominal: boolean,
): void {
  if (!report.main) {
    container.innerHTML = `
      <div class="panel-heading">
        <div>
          <h2>模拟结果</h2>
          <p class="muted">主结果、预算档与最早退休年龄分布会分批出现，不必等全部算完。</p>
        </div>
      </div>
      ${renderStatus(report)}
      <div class="skeleton-grid">
        ${Array.from({ length: 4 }, () => '<div class="skeleton-card"></div>').join('')}
      </div>
      <div class="skeleton-chart"></div>
      <div class="skeleton-chart skeleton-chart--short"></div>
      <p class="inline-disclaimer">${SHORT_DISCLAIMER}。所有金额默认按今日购买力展示。</p>
    `
    return
  }

  const main = report.main
  const terminal = nominal ? main.terminalNominal : main.terminal
  const fanChart = nominal ? main.fanChartNominal : main.fanChart
  const scan = report.scan
  const yearly = computeRows(input)
  const rows = yearly?.rows ?? null
  const achievableTier = highestAchievable(report.tiers)
  const tierCards = renderTierCards(report.tiers, achievableTier)

  container.innerHTML = `
    <div class="panel-heading">
      <div>
        <h2>模拟结果</h2>
        <p class="muted">
          ${escapeHtml(input.label ?? '自定义情景')} · ${escapeHtml(input.id ?? 'custom')} ·
          计划 ${input.planRetireAge} 岁退休 · 模拟至 ${input.endAge ?? 95} 岁
        </p>
      </div>
      <div class="result-meta">
        <span class="badge">seed ${main.seed}</span>
        <span class="badge">${main.paths.toLocaleString('zh-CN')} 路径</span>
        <span class="badge">engine ${escapeHtml(main.meta.engineVersion)}</span>
      </div>
    </div>
    ${renderStatus(report)}
    <div class="kpi-grid">
      ${kpiCard('最早退休年龄 P50', scan ? formatAge(scan.percentiles.p50) : '扫描中…', scan ? `可行路径 ${formatPercent(scan.feasibleShare)}` : '后台扫描中')}
      ${kpiCard('计划年龄成功率', formatPercent(main.successRate), `${main.successCount.toLocaleString('zh-CN')} / ${main.paths.toLocaleString('zh-CN')} 条路径${main.successAtTarget ? ' · 达标' : ' · 未达标'}`)}
      ${kpiCard(`${main.meta.endAge} 岁终值 P50`, formatMoney(terminal.p50), `P10 ${formatMoney(terminal.p10)} / P90 ${formatMoney(terminal.p90)}`)}
      ${kpiCard('自由活动年数 P50', formatYears(main.health.freeYears.p50), `需照护路径 ${formatPercent(main.health.careShare)}`)}
    </div>

    <section class="result-section">
      <div class="section-heading">
        <h3>最早退休年龄分布</h3>
        <span class="muted small">目标成功率 ${scan ? formatPercent(scan.targetSuccessRate) : '—'} · 分位数只在可行路径内计算</span>
      </div>
      ${
        scan
          ? `<div class="stat-strip">
              <span>最早达标年龄 <strong>${scan.targetAge === null ? '扫描范围内未达标' : formatAge(scan.targetAge)}</strong></span>
              <span>逐路径 P10/P50/P90 <strong>${formatAge(scan.percentiles.p10)} / ${formatAge(scan.percentiles.p50)} / ${formatAge(scan.percentiles.p90)}</strong></span>
              <span>无法退休 <strong>${scan.infeasible.count === 0 ? '0 条' : `${scan.infeasible.count} 条（${formatPercent(scan.infeasible.share)}）`}</strong></span>
              <span>扫描范围 <strong>${scan.scan.from}–${scan.scan.to} 岁 / ${scan.scan.paths.toLocaleString('zh-CN')} 路径</strong></span>
            </div>
            ${successChartSvg(scan)}
            ${earliestHistogramSvg(scan)}`
          : skeletonBlock('最早退休年龄扫描进行中…')
      }
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>资产曲线</h3>
        <span class="muted small">P10 = 悲观情形，P50 = 中位情形，P90 = 乐观情形</span>
      </div>
      ${fanChartSvg(fanChart, input, nominal)}
      <div class="mini-stats">
        <span>${main.meta.endAge} 岁终值：P10 <strong>${formatMoney(terminal.p10)}</strong></span>
        <span>P50 <strong>${formatMoney(terminal.p50)}</strong></span>
        <span>P90 <strong>${formatMoney(terminal.p90)}</strong></span>
        <span>失败路径耗尽中位年龄 <strong>${formatAge(main.depletion.p50)}</strong></span>
      </div>
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>退休生活预算档</h3>
        <span class="muted small">三档分别独立模拟；当前可达最高档：${achievableTier ? TIER_LABELS[achievableTier] : '无'}</span>
      </div>
      <div class="tier-grid">${tierCards}</div>
    </section>

    <section class="result-section health-card">
      <div class="section-heading">
        <h3>健康与自由年数</h3>
        <span class="muted small">健康流与财务流独立抽样</span>
      </div>
      <div class="health-grid">
        <div><span class="health-label">自由活动年数</span><strong>${formatYears(main.health.freeYears.p50)}</strong><small>P10 ${formatYears(main.health.freeYears.p10)} / P90 ${formatYears(main.health.freeYears.p90)}</small></div>
        <div><span class="health-label">需照护年数（含 0）</span><strong>${formatYears(main.health.careYears.p50)}</strong><small>P10 ${formatYears(main.health.careYears.p10)} / P90 ${formatYears(main.health.careYears.p90)}</small></div>
        <div><span class="health-label">仅需照护路径 P50</span><strong>${formatYears(main.health.careYearsIfNeeded?.p50)}</strong><small>需照护路径占比 ${formatPercent(main.health.careShare)}</small></div>
        <div><span class="health-label">健康寿命终点 P50</span><strong>${formatAge(main.health.healthyLifeEnd.p50)}</strong><small>退休后约第 ${formatYears(main.health.freeYears.p50)} 开始受健康限制</small></div>
      </div>
      <p class="muted small">照护成本按医疗通胀 ${formatPercent(main.health.medicalInflation)} 放大，已进入资产曲线；不是额外提示项。</p>
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>逐年表</h3>
        <span class="muted small">波动率置零的确定性财务路径，不注入健康/照护抽样；不是蒙特卡洛中位数路径，缺口行标红</span>
      </div>
      ${rows ? renderYearlyTable(rows, input, nominal) : '<p class="muted">当前参数无法生成逐年表。</p>'}
    </section>

    ${renderWarnings(yearly?.warnings ?? [])}
    <p class="inline-disclaimer">${DISCLAIMER}</p>
  `
}

export function extractKpis(report: ReportView, nominal: boolean): KpiSnapshot {
  const main = report.main
  if (!main) {
    return { earliest: '—', success: '—', terminal: '—', freeYears: '—', ready: false }
  }
  const terminal = nominal ? main.terminalNominal : main.terminal
  return {
    earliest: report.scan ? formatAge(report.scan.percentiles.p50) : '扫描中…',
    success: formatPercent(main.successRate),
    terminal: formatMoney(terminal.p50),
    freeYears: formatYears(main.health.freeYears.p50),
    ready: true,
  }
}

export function highestAchievable(tiers: BudgetTierSummary[] | undefined): SpendTier | null {
  if (!tiers) {
    return null
  }
  return (
    [...tiers]
      .filter((tier) => tier.successAtTarget)
      .sort((left, right) => right.factor - left.factor)[0]?.tier ?? null
  )
}

function renderStatus(report: ReportView): string {
  if (report.status === 'error') {
    return `<div class="status-banner status-banner--error">${escapeHtml(report.error ?? '运行失败')}</div>`
  }
  if (report.status === 'running' || report.status === 'partial') {
    const progress =
      report.status === 'running'
        ? '<span class="spinner" aria-hidden="true"></span>'
        : '<span class="status-dot" aria-hidden="true"></span>'
    return `<div class="status-banner">${progress}<span>${escapeHtml(report.message)}</span></div>`
  }
  return ''
}

function kpiCard(label: string, value: string, detail: string): string {
  return `<article class="kpi-card">
    <span class="kpi-label">${label}</span>
    <strong class="kpi-value">${value}</strong>
    <span class="kpi-detail">${detail}</span>
  </article>`
}

function renderTierCards(tiers: BudgetTierSummary[] | undefined, achievable: SpendTier | null): string {
  if (!tiers) {
    return Array.from({ length: 3 }, () => '<div class="tier-card skeleton-card skeleton-card--tall"></div>').join('')
  }
  return tiers
    .map((tier) => {
      const active = tier.tier === achievable ? ' is-achievable' : ''
      const current = tier.tier === 'home' ? ' is-current' : ''
      return `<article class="tier-card${active}${current}">
        <div class="tier-head">
          <span class="tier-name">${tier.label}</span>
          <span class="tier-factor">×${tier.factor.toFixed(1)}</span>
        </div>
        <strong class="tier-monthly">${formatMoney(tier.monthlySpendReal, 0)} / 月</strong>
        <div class="progress"><span style="width:${Math.max(0, Math.min(100, tier.successRate * 100)).toFixed(1)}%"></span></div>
        <div class="tier-foot">
          <span>成功率 <strong>${formatPercent(tier.successRate)}</strong></span>
          <span class="${tier.successAtTarget ? 'ok-text' : 'warn-text'}">${tier.successAtTarget ? '达标' : '未达标'}</span>
        </div>
        ${tier.tier === 'home' ? '<span class="tier-note">计划年龄主结果使用此档</span>' : ''}
        ${tier.tier === achievable ? '<span class="tier-note tier-note--ok">当前可达最高档</span>' : ''}
      </article>`
    })
    .join('')
}

function computeRows(input: SimInput): SimulationResult | null {
  try {
    return simulate(input, { retireAge: input.planRetireAge, spendTier: 'home' })
  } catch {
    return null
  }
}

function renderYearlyTable(rows: SimRow[], input: SimInput, nominal: boolean): string {
  const header = [
    '年龄',
    '年初资产',
    '工资',
    '养老金',
    '生活支出',
    '照护',
    '大事件',
    '投资收益',
    '费用',
    '年末资产',
    '状态',
  ]
  const body = rows
    .map((row) => {
      const value = (nominalValue: number, realValue: number): number =>
        nominal ? nominalValue : realValue
      const startAssets = value(row.startAssets, row.realStartAssets)
      const income = value(row.income, row.realIncome)
      const pension = value(row.pension, row.realPension)
      const spend = value(row.spend, row.realSpend)
      const care = value(row.careCost, row.realCareCost)
      const events = value(row.events, row.realEvents)
      const investment = value(row.investmentReturn, row.realInvestmentReturn)
      const fees = value(row.fees, row.realFees)
      const endAssets = value(row.endAssets, row.realEndAssets)
      const status = row.depleted
        ? '已耗尽'
        : row.shortfall
          ? '缺口'
          : row.age >= input.planRetireAge
            ? '退休'
            : '工作'
      const className = row.shortfall || row.depleted ? ' class="row-shortfall"' : ''
      return `<tr${className}>
        <th scope="row">${row.age}</th>
        <td>${formatMoney(startAssets)}</td>
        <td>${formatMoney(income)}</td>
        <td>${formatMoney(pension)}</td>
        <td>${formatMoney(spend)}</td>
        <td>${formatMoney(care)}</td>
        <td>${formatMoney(events)}</td>
        <td>${formatMoney(investment)}</td>
        <td>${formatMoney(fees)}</td>
        <td>${formatMoney(endAssets)}</td>
        <td><span class="status-tag ${row.shortfall || row.depleted ? 'status-tag--bad' : ''}">${status}</span></td>
      </tr>`
    })
    .join('')

  return `<div class="table-scroll">
    <table class="yearly-table">
      <thead><tr>${header.map((label) => `<th scope="col">${label}</th>`).join('')}</tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>
  <p class="muted small">单位：${nominal ? '名义值' : '今日购买力'}。实际值由引擎按当月通胀因子折算；照护列在本确定性路径中为 0，
  整体照护成本与概率见上方健康卡。缺口行表示该年任一月末资产 < 0。</p>`
}

function renderWarnings(warnings: string[]): string {
  if (warnings.length === 0) {
    return ''
  }
  return `<section class="result-section warning-list">
    <div class="section-heading">
      <h3>输入提示</h3>
      <span class="muted small">由引擎按当前输入生成</span>
    </div>
    <ul>${warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}</ul>
  </section>`
}

function skeletonBlock(message: string): string {
  return `<div class="skeleton-block"><span class="spinner"></span><span>${escapeHtml(message)}</span></div>`
}



import type { CompareEntry } from './state'
import { highestAchievable } from './resultsPanel'
import { overlayMedianChart } from './charts'
import { DISCLAIMER, SHORT_DISCLAIMER, escapeHtml, formatAge, formatMoney, formatPercent, formatYears } from './format'
import type { ScenarioBundle } from './workerProtocol'

export interface CompareState {
  status: 'idle' | 'running' | 'ready' | 'error'
  bundles: ScenarioBundle[]
  message: string
  error?: string
}

export interface CompareCallbacks {
  onRefresh: () => void
  onAddCurrent: () => void
  onRemove: (key: string) => void
}

const TIER_LABELS = { home: '宅家', nearby: '周边', travel: '旅居' } as const

export function renderCompare(
  container: HTMLElement,
  entries: CompareEntry[],
  state: CompareState,
  nominal: boolean,
  callbacks: CompareCallbacks,
): void {
  const bundles = state.bundles
  const chart =
    bundles.length >= 2
      ? overlayMedianChart(
          bundles.map((bundle, index) => ({
            label: bundle.label,
            color: ['#1d4ed8', '#0f766e', '#b45309'][index] ?? '#1d4ed8',
            points: (nominal ? bundle.main.fanChartNominal : bundle.main.fanChart),
          })),
          Math.min(...bundles.map((bundle) => bundle.main.meta.startAge)),
          Math.max(...bundles.map((bundle) => bundle.main.meta.endAge)),
        )
      : ''

  container.innerHTML = `
    <div class="panel-heading">
      <div>
        <h2>情景对比</h2>
        <p class="muted">并排比较至少 2 个方案。默认「保守 vs 基准」；也可以把当前自定义情景加入对比。对比为保持交互流畅使用较少路径，数值与主结果可能有抽样误差。</p>
      </div>
      <div class="panel-actions">
        <button type="button" class="btn btn-ghost" data-compare-action="add">加入当前情景</button>
        <button type="button" class="btn btn-primary" data-compare-action="refresh" ${entries.length < 2 ? 'disabled' : ''}>刷新对比</button>
      </div>
    </div>
    <div class="compare-chips">
      ${entries
        .map(
          (entry) =>
            `<span class="compare-chip">${escapeHtml(entry.label)}
              <button type="button" class="icon-btn" title="移除" data-compare-remove="${escapeHtml(entry.key)}">✕</button>
            </span>`,
        )
        .join('')}
      ${entries.length >= 3 ? '<span class="muted small">最多 3 个情景</span>' : ''}
    </div>
    ${
      state.status === 'running'
        ? `<div class="status-banner"><span class="spinner"></span><span>${escapeHtml(state.message)}</span></div>`
        : ''
    }
    ${state.status === 'error' ? `<div class="status-banner status-banner--error">${escapeHtml(state.error ?? '对比计算失败')}</div>` : ''}
    ${
      bundles.length < 2
        ? `<div class="compare-empty">
            <svg class="compare-art" viewBox="0 0 168 84" role="presentation" aria-hidden="true">
              <rect x="8" y="18" width="66" height="46" rx="8" fill="#ffffff" stroke="#d7e6e4" stroke-width="1.4" />
              <rect x="18" y="30" width="34" height="4" rx="2" fill="#cbd5e1" />
              <rect x="18" y="39" width="24" height="4" rx="2" fill="#e2e8f0" />
              <path d="M16 54l12-10 8 6 11-12" fill="none" stroke="#14b8a6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              <rect x="94" y="10" width="66" height="46" rx="8" fill="#ffffff" stroke="#d7e6e4" stroke-width="1.4" />
              <rect x="104" y="22" width="34" height="4" rx="2" fill="#cbd5e1" />
              <rect x="104" y="31" width="24" height="4" rx="2" fill="#e2e8f0" />
              <path d="M102 46l12-14 8 8 11-16" fill="none" stroke="#0ea5e9" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M76 36h16" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="3 3" />
              <circle cx="84" cy="36" r="2.2" fill="#94a3b8" />
            </svg>
            <p>选择至少 2 个情景后点击「刷新对比」。</p>
            <p class="muted small">对比会分别运行每个情景的蒙特卡洛与最早退休年龄扫描；结果只在本机计算。</p>
          </div>`
        : `<div class="chart-scroll">${chart}</div>
           ${renderCompareTable(bundles, nominal)}`
    }
    <p class="inline-disclaimer">${DISCLAIMER}</p>
    <p class="muted small">${SHORT_DISCLAIMER}；对比差异只反映输入假设与抽样结果，不代表任何产品建议。</p>
  `

  container.querySelectorAll<HTMLButtonElement>('[data-compare-action]').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.compareAction === 'refresh') {
        callbacks.onRefresh()
      } else if (button.dataset.compareAction === 'add') {
        callbacks.onAddCurrent()
      }
    })
  })
  container.querySelectorAll<HTMLButtonElement>('[data-compare-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.compareRemove
      if (key) {
        callbacks.onRemove(key)
      }
    })
  })
}

function renderCompareTable(bundles: ScenarioBundle[], nominal: boolean): string {
  const rows: Array<{
    label: string
    value: (bundle: ScenarioBundle) => string
    numeric?: (bundle: ScenarioBundle) => number
    higherIsBetter?: boolean
  }> = [
    {
      label: '计划退休年龄',
      value: (bundle) => formatAge(bundle.input.planRetireAge),
    },
    {
      label: '最早退休年龄 P50',
      value: (bundle) => `${formatAge(bundle.scan.percentiles.p50)}（${formatPercent(bundle.scan.feasibleShare)} 可行）`,
    },
    {
      label: '最早达标年龄',
      value: (bundle) => (bundle.scan.targetAge === null ? '未达标' : formatAge(bundle.scan.targetAge)),
    },
    {
      label: '计划年龄成功率',
      value: (bundle) => formatPercent(bundle.main.successRate),
      numeric: (bundle) => bundle.main.successRate,
      higherIsBetter: true,
    },
    {
      label: `${bundles[0]?.main.meta.endAge ?? 95} 岁终值 P10`,
      value: (bundle) => formatMoney((nominal ? bundle.main.terminalNominal : bundle.main.terminal).p10),
      numeric: (bundle) => (nominal ? bundle.main.terminalNominal : bundle.main.terminal).p10,
      higherIsBetter: true,
    },
    {
      label: '终值 P50',
      value: (bundle) => formatMoney((nominal ? bundle.main.terminalNominal : bundle.main.terminal).p50),
      numeric: (bundle) => (nominal ? bundle.main.terminalNominal : bundle.main.terminal).p50,
      higherIsBetter: true,
    },
    {
      label: '终值 P90',
      value: (bundle) => formatMoney((nominal ? bundle.main.terminalNominal : bundle.main.terminal).p90),
      numeric: (bundle) => (nominal ? bundle.main.terminalNominal : bundle.main.terminal).p90,
      higherIsBetter: true,
    },
    {
      label: '自由活动年数 P50',
      value: (bundle) => formatYears(bundle.main.health.freeYears.p50),
      numeric: (bundle) => bundle.main.health.freeYears.p50,
      higherIsBetter: true,
    },
    {
      label: '可达最高预算档',
      value: (bundle) => {
        const tier = highestAchievable(bundle.tiers)
        return tier ? TIER_LABELS[tier] : '无'
      },
    },
    {
      label: '无法退休占比',
      value: (bundle) => formatPercent(bundle.scan.infeasible.share),
      numeric: (bundle) => bundle.scan.infeasible.share,
      higherIsBetter: false,
    },
  ]

  return `<div class="table-scroll compare-table-wrap">
    <table class="compare-table">
      <thead>
        <tr>
          <th scope="col">指标</th>
          ${bundles.map((bundle) => `<th scope="col">${escapeHtml(bundle.label)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${rows
          .map((row) => {
            let bestIndex = -1
            if (row.numeric) {
              const values = bundles.map((bundle) => row.numeric?.(bundle) ?? Number.NaN)
              const target = row.higherIsBetter
                ? Math.max(...values)
                : Math.min(...values)
              bestIndex = values.indexOf(target)
            }
            return `<tr>
              <th scope="row">${row.label}</th>
              ${bundles
                .map(
                  (bundle, index) =>
                    `<td class="${index === bestIndex ? 'is-best' : ''}">${row.value(bundle)}</td>`,
                )
                .join('')}
            </tr>`
          })
          .join('')}
      </tbody>
    </table>
  </div>
  <p class="muted small">绿色高亮表示该指标在当前对比中更优；仅用于并排阅读，不构成建议。</p>`
}

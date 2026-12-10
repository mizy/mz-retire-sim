import './style.css'
import { PRESET_IDS, SimInputError, validateSimInput } from './engine'
import type { PresetId, SimInput } from './engine'
import {
  COMPARE_MAX,
  DISCLAIMER,
  SHORT_DISCLAIMER,
  buildExportPayload,
  cloneInput,
  defaultState,
  downloadJson,
  downloadPng,
  escapeHtml,
  exportFileBase,
  extractImportedInput,
  extractKpis,
  formatAge,
  formatPercent,
  loadState,
  renderCompare,
  renderExportCard,
  renderInputPanel,
  renderResults,
  saveState,
  stateFromPreset,
} from './ui'
import type {
  CompareEntry,
  CompareState,
  ExportContext,
  ReportView,
  UiState,
  WorkerRequest,
  WorkerResponse,
  WorkerRunOptions,
} from './ui'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) {
  throw new Error('缺少 #app 挂载点')
}

let state: UiState = loadState()
let report: ReportView = {
  status: 'idle',
  message: '等待模拟…',
}
let compareState: CompareState = {
  status: 'idle',
  bundles: [],
  message: '尚未运行对比',
}
let runCounter = 0
let compareCounter = 0
let currentWorker: Worker | null = null
let compareWorker: Worker | null = null
let simulationTimer: number | null = null
let exportGeneratedAt = new Date()
let installPrompt: BeforeInstallPromptEvent | null = null

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

app.innerHTML = `
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" role="presentation">
            <defs>
              <linearGradient id="brand-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#134e4a" />
                <stop offset="100%" stop-color="#0f766e" />
              </linearGradient>
            </defs>
            <rect x="1" y="1" width="38" height="38" rx="12" fill="url(#brand-sky)" />
            <circle cx="26.5" cy="14.5" r="4.6" fill="#5eead4" />
            <path d="M5 27.5c4.6-5.6 8.4-7.2 12.2-4.6 3.4 2.3 6.2 2.4 9.4.2 2.6-1.8 5.2-2.2 8.4-1" fill="none" stroke="#ccfbf1" stroke-width="2.2" stroke-linecap="round" opacity="0.9" />
            <path d="M5 33h30" stroke="#99f6e4" stroke-width="2" stroke-linecap="round" opacity="0.55" />
            <circle cx="14" cy="19.2" r="3.1" fill="#f0fdfa" />
            <path d="M11.6 22.6l-1.6 5.2M16.4 22.6l1.6 5.2M12.2 26.2h3.6" stroke="#0f766e" stroke-width="1.5" stroke-linecap="round" />
          </svg>
        </span>
        <div>
          <h1>退休人生模拟器</h1>
          <p>最早哪年能退？退了够不够花？</p>
        </div>
      </div>
      <div class="topbar-actions">
        <a class="btn btn-ghost" href="./">← 像素游戏</a>
        <span class="global-status" id="global-status">准备中…</span>
        <label class="toggle">
          <input type="checkbox" id="nominal-toggle" />
          <span>名义值</span>
        </label>
        <button type="button" class="btn btn-ghost" id="install-btn" hidden>安装到桌面</button>
      </div>
    </div>
    <div class="disclaimer-bar">
      <strong>${SHORT_DISCLAIMER}</strong>
      <span>不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机浏览器。</span>
    </div>
  </header>
  <main class="app-shell">
    <section class="hero card">
      <div class="hero-copy">
        <span class="eyebrow">本地优先 · 离线可用 · 无后端</span>
        <h2>把“什么时候退休”变成一条可玩的曲线</h2>
        <p>输入年龄、资产、收支与收益假设，模拟数千到上万条随机路径，看看最早退休年龄、钱够不够、能过哪种退休生活，以及健康允许自由活动多少年。</p>
      </div>
      <div class="hero-side">
        <svg class="hero-art" viewBox="0 0 280 108" role="presentation" aria-hidden="true">
          <defs>
            <linearGradient id="hero-horizon" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#5eead4" stop-opacity="0.5" />
              <stop offset="100%" stop-color="#0f766e" stop-opacity="0.05" />
            </linearGradient>
            <linearGradient id="hero-path" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#f59e0b" />
              <stop offset="55%" stop-color="#0f766e" />
              <stop offset="100%" stop-color="#0ea5e9" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="280" height="108" rx="14" fill="#f2faf8" />
          <circle cx="228" cy="30" r="17" fill="url(#hero-horizon)" stroke="#99f6e4" stroke-width="1.2" />
          <path d="M22 82c34-1 58-16 76-40 12-16 28-24 46-24 22 0 38 12 50 30 9 14 22 22 42 24" fill="none" stroke="url(#hero-path)" stroke-width="3" stroke-linecap="round" />
          <path d="M22 88h236" stroke="#cfe9e4" stroke-width="1.2" stroke-dasharray="3 5" />
          <g fill="#ffffff" stroke="#0f766e" stroke-width="2">
            <circle cx="45" cy="75" r="4.2" />
            <circle cx="103" cy="47" r="4.2" />
            <circle cx="143" cy="24" r="4.2" />
            <circle cx="216" cy="62" r="4.2" />
          </g>
          <g class="hero-art-labels" fill="#0f766e" font-size="9" font-weight="700">
            <text x="36" y="99">今天</text>
            <text x="94" y="99">攒钱</text>
            <text x="132" y="99">退休</text>
            <text x="205" y="99">慢慢花</text>
          </g>
        </svg>
        <ul class="hero-points">
          <li><span class="point-dot" aria-hidden="true"></span>P10 悲观情形与 P90 乐观情形同屏</li>
          <li><span class="point-dot" aria-hidden="true"></span>三档退休预算独立模拟</li>
          <li><span class="point-dot" aria-hidden="true"></span>可导出 JSON / PNG，可离线重开</li>
        </ul>
      </div>
    </section>
    <section class="layout">
      <aside id="input-panel" class="card input-panel"></aside>
      <div id="results-panel" class="card results-panel"></div>
    </section>
    <section id="compare-section" class="card compare-section"></section>
    <section id="export-section" class="card export-section"></section>
    <footer class="app-footer">
      <p><strong>${SHORT_DISCLAIMER}</strong>。${DISCLAIMER.replace(SHORT_DISCLAIMER, '').replace(/^。/, '')}</p>
      <p class="muted small">已知简化：三资产桶独立抽样（不建模相关性）；不含房产、年金险、公积金；健康维度是简化抽样，不构成精算结论。</p>
    </footer>
  </main>
  <div class="sticky-kpi" id="sticky-kpi">
    <div><span>最早退休 P50</span><strong data-sticky="earliest">—</strong></div>
    <div><span>成功率</span><strong data-sticky="success">—</strong></div>
    <div><span>95 岁终值 P50</span><strong data-sticky="terminal">—</strong></div>
    <div><span>自由年数 P50</span><strong data-sticky="freeYears">—</strong></div>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <input type="file" id="import-file" accept=".json,application/json" hidden />
`

const inputPanel = requireElement<HTMLElement>('#input-panel')
const resultsPanel = requireElement<HTMLElement>('#results-panel')
const compareSection = requireElement<HTMLElement>('#compare-section')
const exportSection = requireElement<HTMLElement>('#export-section')
const stickyKpi = requireElement<HTMLElement>('#sticky-kpi')
const globalStatus = requireElement<HTMLElement>('#global-status')
const nominalToggle = requireElement<HTMLInputElement>('#nominal-toggle')
const importFile = requireElement<HTMLInputElement>('#import-file')
const installButton = requireElement<HTMLButtonElement>('#install-btn')
const toastNode = requireElement<HTMLElement>('#toast')

nominalToggle.checked = state.nominal

renderInput()
renderResultsView()
renderCompareView()
renderExportView()
renderSticky()
startSimulation()

nominalToggle.addEventListener('change', () => {
  state.nominal = nominalToggle.checked
  saveState(state)
  renderResultsView()
  renderCompareView()
  renderExportView()
  renderSticky()
})

installButton.addEventListener('click', async () => {
  if (!installPrompt) {
    return
  }
  await installPrompt.prompt()
  const choice = await installPrompt.userChoice
  if (choice.outcome === 'accepted') {
    installButton.hidden = true
  }
  installPrompt = null
})

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event as BeforeInstallPromptEvent
  installButton.hidden = false
})

window.addEventListener('appinstalled', () => {
  installButton.hidden = true
})

importFile.addEventListener('change', async () => {
  const file = importFile.files?.[0]
  importFile.value = ''
  if (!file) {
    return
  }
  try {
    const text = await file.text()
    const documentValue = JSON.parse(text) as unknown
    const imported = extractImportedInput(documentValue)
    if (!imported) {
      throw new Error('没有找到可识别的 SimInput（需要 currentAge / assets / returns 等字段）')
    }
    validateSimInput(imported)
    const preset = presetOf(imported)
    state.input = imported
    state.activePreset = preset
    state.nominal = preset ? false : state.nominal
    nominalToggle.checked = state.nominal
    compareState = { status: 'idle', bundles: [], message: '尚未运行对比' }
    saveState(state)
    renderInput()
    renderCompareView()
    renderExportView()
    showToast('已导入场景并开始重新模拟')
    startSimulation()
  } catch (error) {
    showToast(`导入失败：${error instanceof Error ? error.message : String(error)}`, true)
  }
})

registerServiceWorker()

function renderInput(): void {
  renderInputPanel(inputPanel, state, {
    onChange: handleInputChange,
    onRerender: renderInput,
    onReset: () => {
      state = defaultState()
      nominalToggle.checked = state.nominal
      compareState = { status: 'idle', bundles: [], message: '尚未运行对比' }
      saveState(state)
      renderInput()
      renderCompareView()
      startSimulation()
    },
    onImport: () => importFile.click(),
    onPreset: (preset) => {
      state = stateFromPreset(preset)
      nominalToggle.checked = state.nominal
      compareState = { status: 'idle', bundles: [], message: '尚未运行对比' }
      saveState(state)
      renderInput()
      renderCompareView()
      startSimulation()
    },
  })
}

function handleInputChange(): void {
  if (state.activePreset) {
    state.activePreset = null
  }
  state.input.id = 'custom'
  state.input.label = '自定义情景'
  saveState(state)
  if (state.compare.some((entry) => entry.key === 'current')) {
    state.compare = state.compare.map((entry) =>
      entry.key === 'current'
        ? { key: 'current', label: '当前自定义', input: cloneInput(state.input) }
        : entry,
    )
    saveState(state)
    compareState = {
      status: 'idle',
      bundles: compareState.bundles.filter((bundle) => bundle.key !== 'current'),
      message: '当前情景已变化，请刷新对比',
    }
    renderCompareView()
  }
  scheduleSimulation()
}

function scheduleSimulation(): void {
  if (simulationTimer !== null) {
    window.clearTimeout(simulationTimer)
  }
  simulationTimer = window.setTimeout(() => {
    simulationTimer = null
    startSimulation()
  }, 250)
}

function startSimulation(): void {
  if (simulationTimer !== null) {
    window.clearTimeout(simulationTimer)
    simulationTimer = null
  }
  try {
    validateSimInput(state.input)
  } catch (error) {
    const field = error instanceof SimInputError ? `${error.field}：` : ''
    report = {
      status: 'error',
      message: '输入校验失败',
      error: `${field}${error instanceof Error ? error.message : String(error)}`,
    }
    renderResultsView()
    renderExportView()
    renderSticky()
    updateGlobalStatus()
    return
  }

  currentWorker?.terminate()
  const id = ++runCounter
  const options = buildRunOptions(state.input, 'current')
  const worker = new Worker(new URL('./ui/simWorker.ts', import.meta.url), { type: 'module' })
  currentWorker = worker
  report = {
    status: 'running',
    message: '正在运行主场景蒙特卡洛…',
  }
  exportGeneratedAt = new Date()
  renderResultsView()
  renderExportView()
  renderSticky()
  updateGlobalStatus()

  worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
    const data = event.data
    if (data.id !== id) {
      return
    }
    switch (data.type) {
      case 'progress':
        report = {
          ...report,
          status: report.main ? 'partial' : 'running',
          message: data.message,
        }
        renderResultsView()
        updateGlobalStatus()
        break
      case 'main':
        report = { ...report, status: 'partial', main: data.result, message: '主结果已出，正在计算预算档与最早退休年龄…' }
        renderResultsView()
        renderSticky()
        updateGlobalStatus()
        break
      case 'tiers':
        report = { ...report, tiers: data.tiers, message: '三档预算已出，正在扫描最早退休年龄…' }
        renderResultsView()
        break
      case 'scan':
        report = { ...report, scan: data.scan, message: '最早退休年龄扫描完成，正在收尾…' }
        renderResultsView()
        renderSticky()
        break
      case 'done':
        report = { ...report, status: 'ready', message: '模拟完成' }
        renderResultsView()
        renderSticky()
        renderExportView()
        updateGlobalStatus()
        maybeAutoCompare()
        worker.terminate()
        if (currentWorker === worker) {
          currentWorker = null
        }
        break
      case 'error':
        report = { ...report, status: 'error', message: '模拟失败', error: data.message }
        renderResultsView()
        updateGlobalStatus()
        worker.terminate()
        if (currentWorker === worker) {
          currentWorker = null
        }
        break
      default:
        break
    }
  })
  worker.addEventListener('error', (event) => {
    if (id !== runCounter) {
      return
    }
    report = { ...report, status: 'error', message: '模拟失败', error: event.message || 'Web Worker 运行失败' }
    renderResultsView()
    updateGlobalStatus()
  })

  worker.postMessage({ id, kind: 'current', input: state.input, options } satisfies WorkerRequest)
}

function startCompare(): void {
  const entries = state.compare
  if (entries.length < 2) {
    compareState = { ...compareState, status: 'error', error: '至少选择 2 个情景' }
    renderCompareView()
    return
  }
  for (const entry of entries) {
    try {
      validateSimInput(entry.input)
    } catch (error) {
      compareState = {
        ...compareState,
        status: 'error',
        error: `${entry.label} 输入无效：${error instanceof Error ? error.message : String(error)}`,
      }
      renderCompareView()
      return
    }
  }

  compareWorker?.terminate()
  const id = ++compareCounter
  const worker = new Worker(new URL('./ui/simWorker.ts', import.meta.url), { type: 'module' })
  compareWorker = worker
  const options = buildRunOptions(entries[0]?.input ?? state.input, 'compare')
  compareState = {
    status: 'running',
    bundles: [],
    message: '正在计算对比情景…',
  }
  renderCompareView()

  worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
    const data = event.data
    if (data.id !== id) {
      return
    }
    if (data.type === 'progress') {
      compareState = { ...compareState, message: data.message }
      renderCompareView()
      return
    }
    if (data.type === 'compareScenario') {
      const bundles = [...compareState.bundles.filter((bundle) => bundle.key !== data.bundle.key), data.bundle]
      compareState = { ...compareState, bundles }
      renderCompareView()
      return
    }
    if (data.type === 'done') {
      compareState = { ...compareState, status: 'ready', message: '对比完成' }
      renderCompareView()
      worker.terminate()
      if (compareWorker === worker) {
        compareWorker = null
      }
      return
    }
    if (data.type === 'error') {
      compareState = { ...compareState, status: 'error', error: data.message }
      renderCompareView()
      worker.terminate()
      if (compareWorker === worker) {
        compareWorker = null
      }
    }
  })
  worker.addEventListener('error', (event) => {
    if (id !== compareCounter) {
      return
    }
    compareState = { ...compareState, status: 'error', error: event.message || '对比计算失败' }
    renderCompareView()
  })

  worker.postMessage({
    id,
    kind: 'compare',
    scenarios: entries.map((entry) => ({ key: entry.key, label: entry.label, input: entry.input })),
    options,
  } satisfies WorkerRequest)
}

function buildRunOptions(input: SimInput, mode: 'current' | 'compare'): WorkerRunOptions {
  const configuredPaths = Math.max(1_000, Math.min(20_000, input.mc?.paths ?? 10_000))
  // 主场景与 CLI golden 对齐：Tier 使用与主场景相同的路径数，最早退休扫描
  // 默认 min(paths, 2000)（scripts/simulate.mjs 的同一口径），保证预设一键复现。
  // 对比视图为了保持交互流畅，使用较小的路径预算；它只用于并排阅读，不参与 golden。
  const paths = mode === 'current' ? configuredPaths : Math.min(configuredPaths, 3_000)
  return {
    seed: input.mc?.seed,
    paths,
    tierPaths: paths,
    scanPaths: Math.min(paths, mode === 'current' ? 2_000 : 600),
    targetSuccessRate: input.targetSuccessRate,
    spendTier: 'home',
    scanFrom: mode === 'current' ? input.currentAge : undefined,
    scanTo:
      mode === 'current'
        ? Math.min((input.endAge ?? 95) - 1, input.planRetireAge + 20)
        : undefined,
    scanStep: 1,
  }
}

function maybeAutoCompare(): void {
  if (compareState.status === 'idle' && state.compare.length >= 2) {
    startCompare()
  }
}

function renderResultsView(): void {
  renderResults(resultsPanel, state.input, report, state.nominal)
}

function renderCompareView(): void {
  renderCompare(compareSection, state.compare, compareState, state.nominal, {
    onRefresh: startCompare,
    onAddCurrent: addCurrentToCompare,
    onRemove: (key) => {
      if (state.compare.length <= 2) {
        showToast('至少保留 2 个情景')
        return
      }
      state.compare = state.compare.filter((entry) => entry.key !== key)
      compareState.bundles = compareState.bundles.filter((bundle) => bundle.key !== key)
      compareState = {
        ...compareState,
        status: compareState.bundles.length >= 2 ? 'ready' : 'idle',
      }
      saveState(state)
      renderCompareView()
    },
  })
}

function addCurrentToCompare(): void {
  if (!report.main || !report.scan || !report.tiers) {
    showToast('当前模拟尚未完成')
    return
  }
  const entry: CompareEntry = {
    key: 'current',
    label: '当前自定义',
    input: cloneInput(state.input),
  }
  const existing = state.compare.findIndex((item) => item.key === 'current')
  if (existing >= 0) {
    state.compare[existing] = entry
  } else if (state.compare.length < COMPARE_MAX) {
    state.compare.push(entry)
  } else {
    showToast(`最多对比 ${COMPARE_MAX} 个情景，请先移除一个`)
    return
  }
  saveState(state)
  renderCompareView()
  startCompare()
}

function renderExportView(): void {
  const context = exportContext()
  if (!context) {
    exportSection.innerHTML = `
      <div class="panel-heading">
        <div><h2>导出</h2><p class="muted">主结果、预算档与最早退休年龄扫描完成后即可导出。</p></div>
      </div>
      <div class="export-placeholder">
        <p>正在等待完整结果…</p>
        <button type="button" class="btn btn-ghost" data-export-action="import">导入 JSON</button>
      </div>
      <p class="inline-disclaimer">${DISCLAIMER}</p>
    `
    bindExportActions(null)
    return
  }

  exportSection.innerHTML = `
    <div class="panel-heading">
      <div>
        <h2>导出结果</h2>
        <p class="muted">JSON 含完整输入与 seed，可再次导入复算；PNG 卡片宽度 1200px，含 KPI、曲线与免责声明。</p>
      </div>
      <div class="panel-actions">
        <button type="button" class="btn btn-ghost" data-export-action="import">导入 JSON</button>
        <button type="button" class="btn btn-ghost" data-export-action="json">导出 JSON</button>
        <button type="button" class="btn btn-primary" data-export-action="png">导出 PNG</button>
      </div>
    </div>
    <div class="export-preview">
      <canvas id="export-card" class="export-card" aria-label="可导出的结果卡片预览"></canvas>
    </div>
    <p class="muted small">文件名：${escapeHtml(exportFileBase(state.input, exportGeneratedAt))}.json / .png</p>
    <p class="inline-disclaimer">${DISCLAIMER}</p>
  `
  const canvas = exportSection.querySelector<HTMLCanvasElement>('#export-card')
  if (canvas) {
    renderExportCard(canvas, context, exportGeneratedAt)
  }
  bindExportActions(context)
}

function bindExportActions(context: ExportContext | null): void {
  exportSection.querySelectorAll<HTMLButtonElement>('[data-export-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.exportAction
      if (action === 'import') {
        importFile.click()
        return
      }
      if (!context) {
        return
      }
      const base = exportFileBase(state.input, exportGeneratedAt)
      if (action === 'json') {
        downloadJson(buildExportPayload(context, exportGeneratedAt), `${base}.json`)
        showToast('已导出 JSON')
      }
      if (action === 'png') {
        const canvas = exportSection.querySelector<HTMLCanvasElement>('#export-card')
        if (canvas) {
          downloadPng(canvas, `${base}.png`)
          showToast('已导出 PNG 卡片')
        }
      }
    })
  })
}

function exportContext(): ExportContext | null {
  if (report.status !== 'ready' || !report.main || !report.tiers || !report.scan) {
    return null
  }
  return {
    input: state.input,
    main: report.main,
    tiers: report.tiers,
    scan: report.scan,
    nominal: state.nominal,
  }
}

function renderSticky(): void {
  const kpi = extractKpis(report, state.nominal)
  stickyKpi.querySelectorAll<HTMLElement>('[data-sticky]').forEach((node) => {
    const key = node.dataset.sticky as keyof typeof kpi | undefined
    if (key && key !== 'ready') {
      node.textContent = String(kpi[key])
    }
  })
  stickyKpi.classList.toggle('is-ready', kpi.ready)
}

function updateGlobalStatus(): void {
  if (report.status === 'running' || report.status === 'partial') {
    globalStatus.textContent = report.message
    globalStatus.dataset.state = 'running'
  } else if (report.status === 'error') {
    globalStatus.textContent = report.error ?? '模拟失败'
    globalStatus.dataset.state = 'error'
  } else if (report.status === 'ready') {
    globalStatus.textContent = `完成 · ${formatPercent(report.main?.successRate)} 成功率 · ${formatAge(report.scan?.percentiles.p50 ?? null)} 最早退休 P50`
    globalStatus.dataset.state = 'ready'
  } else {
    globalStatus.textContent = '准备中…'
    globalStatus.dataset.state = 'idle'
  }
}

let toastTimer: number | null = null
function showToast(message: string, isError = false): void {
  toastNode.textContent = message
  toastNode.classList.toggle('is-error', isError)
  toastNode.classList.add('is-visible')
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
  }
  toastTimer = window.setTimeout(() => {
    toastNode.classList.remove('is-visible')
  }, 3_200)
}

function presetOf(input: SimInput): PresetId | null {
  return PRESET_IDS.includes(input.id as PresetId) ? (input.id as PresetId) : null
}

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector)
  if (!element) {
    throw new Error(`缺少页面元素：${selector}`)
  }
  return element
}

function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return
  }
  window.addEventListener('load', () => {
    const swUrl = new URL('sw.js', document.baseURI)
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch(() => {
      // 离线能力不可用时不影响页面本身；不弹出打扰用户。
    })
  })
}



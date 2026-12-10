import type {
  EndingSummary,
  GameEventDef,
  GameState,
  LifestyleId,
  SetupOptions,
} from './types'
import {
  LIFESTYLE_DETAILS,
  LIFESTYLE_LABELS,
  LIFESTYLE_UNLOCK_ASSETS,
  lifestyleUnlocked,
} from './engineBridge'
import { INTERACTABLES } from './world'
import { clamp, escapeHtml, formatAge, formatDay, formatPercent, formatYuan, monthLabel } from './format'

export interface GameUIHandlers {
  onStart: (setup: SetupOptions) => void
  onSpeed: (speed: number) => void
  onLifestyle: (lifestyle: LifestyleId) => void
  onRestart: () => void
  onInteract: () => void
  onEventChoice: (index: number) => void
}

const LIFESTYLE_ORDER: LifestyleId[] = ['simple', 'comfortable', 'refined']
const SPEEDS = [1, 4, 12]

function requireNode<T extends Element>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector)
  if (!node) {
    throw new Error(`game ui missing ${selector}`)
  }
  return node
}

export class GameUI {
  private readonly root: HTMLElement
  private readonly handlers: GameUIHandlers
  private setupSeed = 20_261_208
  private toastTimer: number | null = null
  private lastLogKey = ''

  private setupOverlay!: HTMLElement
  private eventOverlay!: HTMLElement
  private summaryOverlay!: HTMLElement
  private statAge!: HTMLElement
  private statAssets!: HTMLElement
  private statHealth!: HTMLElement
  private statMood!: HTMLElement
  private statRunway!: HTMLElement
  private barHealth!: HTMLElement
  private barMood!: HTMLElement
  private sceneChip!: HTMLElement
  private monthChip!: HTMLElement
  private logList!: HTMLElement
  private prompt!: HTMLElement
  private promptLabel!: HTMLElement
  private toastNode!: HTMLElement
  private lifestyleButtons!: HTMLElement
  private mobileAction!: HTMLButtonElement
  private eventTitle!: HTMLElement
  private eventBody!: HTMLElement
  private eventChoices!: HTMLElement
  private summaryTitle!: HTMLElement
  private summaryReason!: HTMLElement
  private summaryDesc!: HTMLElement
  private summaryQuote!: HTMLElement
  private summaryGrid!: HTMLElement

  constructor(root: HTMLElement, handlers: GameUIHandlers) {
    this.root = root
    this.handlers = handlers
    this.mount()
  }

  private mount(): void {
    const speedButtons = SPEEDS.map(
      (speed) =>
        `<button type="button" data-speed="${speed}"${speed === 1 ? ' class="is-active"' : ''}>${speed}x</button>`,
    ).join('')

    this.root.innerHTML = `
      <div class="game-shell">
        <header class="game-topbar">
          <div class="game-brand">
            <span class="game-brand-mark" aria-hidden="true">▦</span>
            <div>
              <h1>退休人生 · 像素小镇</h1>
              <p>把退休后的每一天，真的过一遍</p>
            </div>
          </div>
          <div class="game-stats">
            <div class="game-stat"><span>年龄</span><strong data-stat="age">—</strong></div>
            <div class="game-stat"><span>资产</span><strong data-stat="assets">—</strong></div>
            <div class="game-stat">
              <span>健康</span><strong data-stat="health">—</strong>
              <i class="game-bar"><b data-bar="health"></b></i>
            </div>
            <div class="game-stat">
              <span>心情</span><strong data-stat="mood">—</strong>
              <i class="game-bar game-bar--mood"><b data-bar="mood"></b></i>
            </div>
            <div class="game-stat game-stat--wide">
              <span>按当前花法</span><strong data-stat="runway">—</strong>
            </div>
          </div>
          <div class="game-topbar-actions">
            <div class="game-speed" role="group" aria-label="时间速度">${speedButtons}</div>
            <a class="game-link" href="?view=data">详细数据</a>
            <button type="button" class="game-btn game-btn--ghost" data-action="restart">重开</button>
          </div>
        </header>

        <main class="game-viewport">
          <canvas id="game-canvas" aria-label="像素小镇游戏画面"></canvas>
          <div class="game-scene-chip" data-scene-chip>梧桐里小区</div>
          <div class="game-month-chip" data-month-chip>第 1 天</div>
          <ul class="game-log" data-log></ul>
          <div class="game-prompt" data-prompt hidden>
            <button type="button" class="game-prompt-btn" data-action="interact">
              <span class="game-key">E</span>
              <strong data-prompt-label>互动</strong>
            </button>
          </div>
          <div class="game-toast" data-toast role="status" aria-live="polite"></div>
          <div class="game-joystick" data-joystick aria-label="虚拟摇杆">
            <div class="game-joystick-knob" data-joystick-knob></div>
          </div>
          <div class="game-mobile-action">
            <button type="button" data-action="interact-mobile">互动</button>
          </div>
          <div class="game-lifestyle">
            <span>生活档</span>
            <div class="game-lifestyle-buttons" data-lifestyle-buttons></div>
          </div>
        </main>

        <section class="game-overlay game-overlay--setup is-visible" data-overlay="setup">
          <div class="game-card game-card--setup">
            <p class="game-eyebrow">2D 像素 · 退休人生</p>
            <h2>这一次，把退休生活过成什么样？</h2>
            <p class="game-lede">你不是在看一张资产曲线，而是在小镇里一天天过日子。钱、健康、心情和选择会一起决定结局。</p>

            <div class="game-field">
              <div class="game-field-head"><span>退休年龄</span><strong data-setup-value="retireAge">60 岁</strong></div>
              <input type="range" min="55" max="70" step="1" value="60" data-setup="retireAge" />
            </div>

            <div class="game-field">
              <div class="game-field-head"><span>初始资产</span><strong data-setup-value="initialAssets">200 万</strong></div>
              <div class="game-tier-buttons" data-asset-tiers>
                <button type="button" data-asset="500000">50 万</button>
                <button type="button" data-asset="2000000" class="is-active">200 万</button>
                <button type="button" data-asset="5000000">500 万</button>
              </div>
              <input type="range" min="300000" max="8000000" step="100000" value="2000000" data-setup="initialAssets" />
            </div>

            <div class="game-field">
              <div class="game-field-head"><span>每月养老金</span><strong data-setup-value="monthlyPension">3500 元</strong></div>
              <input type="range" min="1000" max="10000" step="500" value="3500" data-setup="monthlyPension" />
            </div>

            <label class="game-check">
              <input type="checkbox" data-setup="ownsHome" checked />
              <span>我有自己的房子（不租房，月开支少 2500 元）</span>
            </label>

            <p class="game-unlock-note" data-unlock-note>开局生活档：舒适</p>
            <button type="button" class="game-btn game-btn--primary" data-action="start">开始退休生活</button>
            <p class="game-note">游戏内 1 天约 9 秒，可随时切 4x / 12x。财务结算由现有退休仿真引擎按月推演；健康、心情和随机事件是游戏层。</p>
          </div>
        </section>

        <section class="game-overlay game-overlay--event" data-overlay="event" hidden>
          <div class="game-card game-card--event">
            <p class="game-eyebrow">生活事件</p>
            <h2 data-event-title></h2>
            <p data-event-body></p>
            <div class="game-event-choices" data-event-choices></div>
          </div>
        </section>

        <section class="game-overlay game-overlay--summary" data-overlay="summary" hidden>
          <div class="game-card game-card--summary">
            <p class="game-eyebrow" data-summary-reason></p>
            <h2 data-summary-title></h2>
            <p data-summary-desc></p>
            <div class="game-summary-grid" data-summary-grid></div>
            <p class="game-quote" data-summary-quote></p>
            <div class="game-summary-actions">
              <button type="button" class="game-btn game-btn--primary" data-action="restart">再来一局</button>
              <a class="game-link" href="?view=data">查看详细数据</a>
            </div>
          </div>
        </section>
      </div>
    `

    this.setupOverlay = requireNode(this.root, '[data-overlay="setup"]')
    this.eventOverlay = requireNode(this.root, '[data-overlay="event"]')
    this.summaryOverlay = requireNode(this.root, '[data-overlay="summary"]')
    this.statAge = requireNode(this.root, '[data-stat="age"]')
    this.statAssets = requireNode(this.root, '[data-stat="assets"]')
    this.statHealth = requireNode(this.root, '[data-stat="health"]')
    this.statMood = requireNode(this.root, '[data-stat="mood"]')
    this.statRunway = requireNode(this.root, '[data-stat="runway"]')
    this.barHealth = requireNode(this.root, '[data-bar="health"]')
    this.barMood = requireNode(this.root, '[data-bar="mood"]')
    this.sceneChip = requireNode(this.root, '[data-scene-chip]')
    this.monthChip = requireNode(this.root, '[data-month-chip]')
    this.logList = requireNode(this.root, '[data-log]')
    this.prompt = requireNode(this.root, '[data-prompt]')
    this.promptLabel = requireNode(this.root, '[data-prompt-label]')
    this.toastNode = requireNode(this.root, '[data-toast]')
    this.lifestyleButtons = requireNode(this.root, '[data-lifestyle-buttons]')
    this.mobileAction = requireNode<HTMLButtonElement>(this.root, '[data-action="interact-mobile"]')
    this.eventTitle = requireNode(this.root, '[data-event-title]')
    this.eventBody = requireNode(this.root, '[data-event-body]')
    this.eventChoices = requireNode(this.root, '[data-event-choices]')
    this.summaryTitle = requireNode(this.root, '[data-summary-title]')
    this.summaryReason = requireNode(this.root, '[data-summary-reason]')
    this.summaryDesc = requireNode(this.root, '[data-summary-desc]')
    this.summaryQuote = requireNode(this.root, '[data-summary-quote]')
    this.summaryGrid = requireNode(this.root, '[data-summary-grid]')

    this.buildLifestyleButtons()
    this.bindSetup()
    this.bindActions()
    this.bindSpeed()
  }

  private buildLifestyleButtons(): void {
    this.lifestyleButtons.innerHTML = LIFESTYLE_ORDER.map((id) => {
      const threshold = LIFESTYLE_UNLOCK_ASSETS[id]
      const hint = threshold > 0 ? `<small>需 ${formatYuan(threshold)}</small>` : '<small>默认</small>'
      return `<button type="button" data-lifestyle="${id}" title="${LIFESTYLE_DETAILS[id]}">${LIFESTYLE_LABELS[id]}${hint}</button>`
    }).join('')
    this.lifestyleButtons.querySelectorAll<HTMLButtonElement>('[data-lifestyle]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.lifestyle as LifestyleId | undefined
        if (id && !button.disabled) {
          this.handlers.onLifestyle(id)
        }
      })
    })
  }

  private bindSetup(): void {
    const sliders = this.root.querySelectorAll<HTMLInputElement>('input[data-setup]')
    sliders.forEach((input) => {
      input.addEventListener('input', () => this.syncSetupLabels())
    })
    this.root.querySelectorAll<HTMLButtonElement>('[data-asset]').forEach((button) => {
      button.addEventListener('click', () => {
        const value = Number(button.dataset.asset)
        const slider = this.root.querySelector<HTMLInputElement>('input[data-setup="initialAssets"]')
        if (slider && Number.isFinite(value)) {
          slider.value = String(value)
          this.syncSetupLabels()
        }
      })
    })
    const start = this.root.querySelector<HTMLButtonElement>('[data-action="start"]')
    start?.addEventListener('click', () => {
      this.handlers.onStart(this.readSetup())
    })
  }

  private bindActions(): void {
    this.root.querySelectorAll<HTMLElement>('[data-action="restart"]').forEach((node) => {
      node.addEventListener('click', () => this.handlers.onRestart())
    })
    this.root.querySelectorAll<HTMLElement>('[data-action="interact"]').forEach((node) => {
      node.addEventListener('click', () => this.handlers.onInteract())
    })
    this.mobileAction.addEventListener('click', () => this.handlers.onInteract())
  }

  private bindSpeed(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((button) => {
      button.addEventListener('click', () => {
        const speed = Number(button.dataset.speed)
        if (Number.isFinite(speed) && speed > 0) {
          this.handlers.onSpeed(speed)
        }
      })
    })
  }

  private syncSetupLabels(): void {
    const retireAge = this.setupInput('retireAge')
    const assets = this.setupInput('initialAssets')
    const pension = this.setupInput('monthlyPension')
    this.setupValue('retireAge').textContent = `${Math.round(retireAge)} 岁`
    this.setupValue('initialAssets').textContent = formatYuan(assets)
    this.setupValue('monthlyPension').textContent = `${Math.round(pension).toLocaleString('zh-CN')} 元`

    this.root.querySelectorAll<HTMLButtonElement>('[data-asset]').forEach((button) => {
      button.classList.toggle('is-active', Number(button.dataset.asset) === Math.round(assets))
    })
    const unlock = this.root.querySelector<HTMLElement>('[data-unlock-note]')
    if (unlock) {
      const tier =
        assets >= 3_000_000 ? '体面' : assets >= 1_000_000 ? '舒适' : '朴素'
      unlock.textContent = `开局生活档：${tier}（资产越高，可解锁的生活档越高）`
    }
  }

  private setupInput(key: string): number {
    const input = this.root.querySelector<HTMLInputElement>(`input[data-setup="${key}"]`)
    return input ? Number(input.value) : 0
  }

  private setupValue(key: string): HTMLElement {
    return requireNode(this.root, `[data-setup-value="${key}"]`)
  }

  private readSetup(): SetupOptions {
    const ownsHome =
      this.root.querySelector<HTMLInputElement>('input[data-setup="ownsHome"]')?.checked ?? true
    return {
      retireAge: Math.round(clamp(this.setupInput('retireAge'), 55, 70)),
      initialAssets: Math.round(clamp(this.setupInput('initialAssets'), 300_000, 8_000_000)),
      monthlyPension: Math.round(clamp(this.setupInput('monthlyPension'), 1_000, 10_000)),
      ownsHome,
      seed: this.setupSeed,
    }
  }

  showSetup(defaults: SetupOptions): void {
    this.setupSeed = defaults.seed
    this.lastLogKey = ''
    const retire = this.root.querySelector<HTMLInputElement>('input[data-setup="retireAge"]')
    const assets = this.root.querySelector<HTMLInputElement>('input[data-setup="initialAssets"]')
    const pension = this.root.querySelector<HTMLInputElement>('input[data-setup="monthlyPension"]')
    const ownsHome = this.root.querySelector<HTMLInputElement>('input[data-setup="ownsHome"]')
    if (retire) retire.value = String(defaults.retireAge)
    if (assets) assets.value = String(defaults.initialAssets)
    if (pension) pension.value = String(defaults.monthlyPension)
    if (ownsHome) ownsHome.checked = defaults.ownsHome
    this.syncSetupLabels()
    this.setOverlay('setup')
  }

  showPlaying(): void {
    this.lastLogKey = ''
    this.clearOverlays()
    this.eventOverlay.hidden = true
    this.summaryOverlay.hidden = true
    this.setupOverlay.classList.remove('is-visible')
    this.setupOverlay.hidden = true
  }

  private setOverlay(name: 'setup' | 'event' | 'summary'): void {
    this.setupOverlay.hidden = name !== 'setup'
    this.setupOverlay.classList.toggle('is-visible', name === 'setup')
    this.eventOverlay.hidden = name !== 'event'
    this.summaryOverlay.hidden = name !== 'summary'
  }

  private clearOverlays(): void {
    this.setupOverlay.classList.remove('is-visible')
    this.setupOverlay.hidden = true
    this.eventOverlay.hidden = true
    this.summaryOverlay.hidden = true
  }

  update(state: GameState): void {
    this.statAge.textContent = formatAge(state.age)
    this.statAssets.textContent = formatYuan(state.assets)
    this.statHealth.textContent = `${Math.round(state.health)}`
    this.statMood.textContent = `${Math.round(state.mood)}`
    this.statRunway.textContent = `~${state.projection.runwayYears.toFixed(1)} 年 · ${formatPercent(state.projection.successRate)} 到 95`
    this.barHealth.style.width = `${clamp(state.health, 0, 100)}%`
    this.barMood.style.width = `${clamp(state.mood, 0, 100)}%`

    this.sceneChip.textContent = state.scene === 'town' ? '梧桐里小区' : '我的小屋'
    this.monthChip.textContent = `${monthLabel(state.month)} · ${formatDay(state.day)} · ${state.speed}x`

    this.syncLifestyle(state)
    this.syncPrompt(state)
    this.syncLog(state)
    this.syncSpeed(state.speed)
  }

  private syncSpeed(speed: number): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((button) => {
      button.classList.toggle('is-active', Number(button.dataset.speed) === speed)
    })
  }

  private syncLifestyle(state: GameState): void {
    this.lifestyleButtons.querySelectorAll<HTMLButtonElement>('[data-lifestyle]').forEach((button) => {
      const id = button.dataset.lifestyle as LifestyleId
      const active = state.lifestyle === id
      button.classList.toggle('is-active', active)
      button.disabled = !active && !lifestyleUnlocked(id, state.assets)
    })
  }

  private syncPrompt(state: GameState): void {
    const near = state.nearInteractableId
    const active = Boolean(near) && state.phase === 'playing'
    this.root.querySelector('.game-shell')?.classList.toggle('has-prompt', active)
    if (!near || state.phase !== 'playing') {
      this.prompt.hidden = true
      this.mobileAction.disabled = true
      return
    }
    const item = INTERACTABLES.find((entry) => entry.id === near)
    this.promptLabel.textContent = item?.label ?? '互动'
    this.prompt.hidden = false
    this.mobileAction.disabled = false
  }

  private syncLog(state: GameState): void {
    const recent = state.log.slice(-5).reverse()
    const key = recent.map((entry) => `${entry.day}:${entry.text}`).join('|')
    if (key === this.lastLogKey) {
      return
    }
    this.lastLogKey = key
    this.logList.replaceChildren(
      ...recent.map((entry) => {
        const item = document.createElement('li')
        item.className = `game-log-entry game-log-entry--${entry.tone}`
        item.innerHTML = `<span>${formatDay(entry.day)}</span>${escapeHtml(entry.text)}`
        return item
      }),
    )
  }

  toast(text: string, tone: 'good' | 'bad' | 'neutral' = 'neutral'): void {
    this.toastNode.textContent = text
    this.toastNode.className = `game-toast is-visible game-toast--${tone}`
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer)
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastNode.classList.remove('is-visible')
    }, 2_600)
  }

  showEvent(event: GameEventDef, assets: number): void {
    this.root.querySelector('.game-shell')?.classList.remove('has-prompt')
    this.prompt.hidden = true
    this.mobileAction.disabled = true
    this.eventTitle.textContent = event.title
    this.eventBody.textContent = event.body
    this.eventChoices.replaceChildren()
    event.choices.forEach((choice, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'game-event-choice'
      const affordable = choice.cost === undefined || assets >= choice.cost
      button.disabled = !affordable
      button.innerHTML = `<strong>${escapeHtml(choice.label)}</strong><span>${escapeHtml(choice.detail)}</span>${
        choice.cost !== undefined
          ? `<em>${affordable ? formatYuan(choice.cost) : `钱不够（需 ${formatYuan(choice.cost)}）`}</em>`
          : ''
      }`
      button.addEventListener('click', () => this.handlers.onEventChoice(index))
      this.eventChoices.appendChild(button)
    })
    this.setOverlay('event')
  }

  hideEvent(): void {
    this.clearOverlays()
  }

  showSummary(ending: EndingSummary): void {
    this.root.querySelector('.game-shell')?.classList.remove('has-prompt')
    this.prompt.hidden = true
    this.mobileAction.disabled = true
    this.summaryReason.textContent =
      ending.reason === 'money' ? '资产耗尽' : ending.reason === 'health' ? '健康崩溃' : '寿终正寝'
    this.summaryTitle.textContent = ending.title
    this.summaryDesc.textContent = ending.description
    this.summaryQuote.textContent = `“${ending.oneLiner}”`
    const stats: Array<[string, string]> = [
      ['走到', formatAge(ending.age)],
      ['资产峰值', formatYuan(ending.peakAssets)],
      ['资产谷底', formatYuan(ending.troughAssets)],
      ['平均心情', `${Math.round(ending.averageMood)} / 100`],
      ['结算月数', `${ending.months}`],
      ['旅行次数', `${ending.travels}`],
      ['行动次数', `${ending.actions}`],
      ['目标寿命', `${ending.lifespanTarget} 岁`],
    ]
    this.summaryGrid.replaceChildren(
      ...stats.map(([label, value]) => {
        const item = document.createElement('div')
        item.innerHTML = `<span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong>`
        return item
      }),
    )
    this.setOverlay('summary')
  }
}

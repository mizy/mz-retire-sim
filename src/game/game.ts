import { createSeededRng } from '../sim/index'
import { resolveAction } from './actions'
import {
  END_AGE,
  LIFESTYLE_LABELS,
  LIFESTYLE_UNLOCK_ASSETS,
  baseSpendForAssets,
  computeProjection,
  defaultLifestyle,
  lifestyleUnlocked,
  sampleInitialHealth,
  settleMonth as runMonthlySettlement,
} from './engineBridge'
import { GAME_EVENTS, eventById } from './events'
import { clamp } from './format'
import { InputController } from './input'
import { Renderer } from './renderer'
import type {
  ActionId,
  DebugStartOptions,
  Direction,
  EndingSummary,
  GameDebugApi,
  GameSnapshot,
  GameState,
  LifestyleId,
  SetupOptions,
} from './types'
import { GameUI } from './ui'
import {
  TOWN_HOME_DOOR,
  canStand,
  findNearbyInteractable,
  getScene,
  interactableById,
  sceneSpawn,
} from './world'

const DAY_MS = 9_000
const YEAR_DAYS = 360
const MONTH_DAYS = 30
const PLAYER_SPEED = 64
const MAX_LOG = 60

function defaultSetup(seed: number): SetupOptions {
  return {
    retireAge: 60,
    initialAssets: 2_000_000,
    monthlyPension: 3_500,
    ownsHome: true,
    seed,
  }
}

function createInitialState(setup: SetupOptions): GameState {
  const healthSample = sampleInitialHealth(setup)
  const lifestyle = defaultLifestyle(setup.initialAssets)
  const spawn = sceneSpawn('town')
  return {
    phase: 'setup',
    seed: setup.seed,
    setup,
    baseMonthlySpend: baseSpendForAssets(setup.initialAssets, setup.ownsHome),
    day: 0,
    age: setup.retireAge,
    assets: setup.initialAssets,
    health: 82,
    mood: 72,
    lifestyle,
    scene: 'town',
    player: { x: spawn.x, y: spawn.y, dir: spawn.dir, moving: false, anim: 0 },
    healthSample,
    projection: {
      successRate: 0,
      runwayYears: 0,
      depletionAge: null,
      atDay: 0,
      lifestyle,
    },
    stats: {
      peakAssets: setup.initialAssets,
      troughAssets: setup.initialAssets,
      moodSum: 0,
      moodSamples: 0,
      months: 0,
      actions: 0,
      travels: 0,
      socials: 0,
      workDays: 0,
      events: 0,
    },
    log: [
      {
        day: 0,
        text: `退休了。你带着 ${Math.round(setup.initialAssets / 10_000)} 万资产，开始在梧桐里过日子。`,
        tone: 'neutral',
      },
    ],
    monthReport: null,
    lastEventMonth: 0,
    eventsEnabled: true,
    pendingEvent: null,
    ending: null,
    speed: 1,
    paused: false,
    nearInteractableId: null,
    month: 0,
  }
}

export class PixelRetireGame {
  private readonly root: HTMLElement
  private readonly ui: GameUI
  private readonly renderer: Renderer
  private readonly input: InputController
  private state: GameState
  private raf = 0
  private lastFrame = 0
  private lastUiAt = 0
  private disposed = false

  constructor(root: HTMLElement) {
    this.root = root
    root.classList.add('game-root')
    this.state = createInitialState(defaultSetup(this.nextSeed()))
    this.ui = new GameUI(root, {
      onStart: (setup) => this.startGame(setup, true),
      onSpeed: (speed) => this.setSpeed(speed),
      onLifestyle: (lifestyle) => this.setLifestyle(lifestyle),
      onRestart: () => this.restart(),
      onInteract: () => this.interact(),
      onEventChoice: (index) => this.chooseEvent(index),
    })
    const canvas = root.querySelector<HTMLCanvasElement>('#game-canvas')
    const joystick = root.querySelector<HTMLElement>('[data-joystick]')
    const knob = root.querySelector<HTMLElement>('[data-joystick-knob]')
    if (!canvas || !joystick || !knob) {
      throw new Error('游戏画布/摇杆初始化失败')
    }
    this.renderer = new Renderer(canvas)
    this.input = new InputController(canvas, joystick, knob, {
      onInteract: () => this.interact(),
    })
    this.renderer.setScene('town')
    this.ui.showSetup(this.state.setup)
    this.ui.update(this.state)
    this.exposeDebugApi()
    this.lastFrame = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  private readonly frame = (now: number): void => {
    if (this.disposed) {
      return
    }
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000))
    this.lastFrame = now
    if (this.state.phase === 'playing' && !this.state.paused) {
      this.updateMovement(dt)
      if (this.state.player.moving) {
        this.state.player.anim += dt * 10
      }
      this.advanceDays((dt * this.state.speed * 1000) / DAY_MS)
    }
    this.renderer.render(this.state, dt)
    if (now - this.lastUiAt > 120) {
      this.lastUiAt = now
      this.ui.update(this.state)
    }
    this.raf = requestAnimationFrame(this.frame)
  }

  private startGame(
    setup: SetupOptions,
    eventsEnabled: boolean,
    lifestyleOverride?: LifestyleId,
  ): void {
    this.state = createInitialState(setup)
    this.state.phase = 'playing'
    this.state.eventsEnabled = eventsEnabled
    if (lifestyleOverride) {
      this.state.lifestyle = lifestyleOverride
    }
    this.state.paused = false
    this.ui.showPlaying()
    this.renderer.setScene('town')
    this.refreshNear()
    this.recomputeProjection()
    this.ui.update(this.state)
    this.ui.toast('退休生活开始了：WASD/方向键移动，靠近目标按 E 互动', 'good')
  }

  private restart(): void {
    const setup: SetupOptions = { ...this.state.setup, seed: this.nextSeed() }
    this.state = createInitialState(setup)
    this.ui.showSetup(setup)
    this.renderer.setScene('town')
    this.ui.update(this.state)
    this.lastFrame = performance.now()
  }

  private nextSeed(): number {
    const value = Date.now() ^ Math.floor(performance.now() * 1000)
    return Math.abs(value) % 2_147_483_647 || 20_261_208
  }

  private updateMovement(dt: number): void {
    const vector = this.input.vector()
    if (Math.hypot(vector.x, vector.y) < 0.05) {
      this.state.player.moving = false
      this.refreshNear()
      return
    }
    this.state.player.moving = true
    this.state.player.dir = directionFor(vector.x, vector.y)
    const scene = getScene(this.state.scene)
    const step = PLAYER_SPEED * dt
    const nextX = this.state.player.x + vector.x * step
    if (canStand(scene, nextX, this.state.player.y)) {
      this.state.player.x = nextX
    }
    const nextY = this.state.player.y + vector.y * step
    if (canStand(scene, this.state.player.x, nextY)) {
      this.state.player.y = nextY
    }
    this.refreshNear()
  }

  private refreshNear(): void {
    const item = findNearbyInteractable(
      this.state.scene,
      this.state.player.x,
      this.state.player.y,
    )
    this.state.nearInteractableId = item?.id ?? null
  }

  private advanceDays(delta: number): void {
    if (this.state.phase !== 'playing' || delta <= 0) {
      return
    }
    const startMonth = Math.floor(this.state.day / MONTH_DAYS)
    this.state.day += delta
    this.state.age = this.state.setup.retireAge + this.state.day / YEAR_DAYS
    this.applyPassiveDecay(delta)
    if (this.state.phase !== 'playing') {
      return
    }
    const endMonth = Math.floor(this.state.day / MONTH_DAYS)
    for (let month = startMonth + 1; month <= endMonth; month += 1) {
      this.state.month = month
      this.settleMonth()
      if (this.state.phase !== 'playing') {
        return
      }
    }
    this.state.month = endMonth
    this.checkEndings()
    this.refreshNear()
  }

  private applyPassiveDecay(deltaDays: number): void {
    const age = this.state.age
    const careOnset = age >= this.state.healthSample.healthyLifeEnd ? 2.4 : 1
    const moodPenalty = this.state.mood < 30 ? 1.5 : 1
    const healthLoss =
      (0.003 + Math.max(0, age - 65) * 0.0005) * careOnset * moodPenalty * deltaDays
    this.state.health = clamp(this.state.health - healthLoss, 0, 100)
    const moodLoss = (this.state.mood < 30 ? 0.004 : 0.006) * deltaDays
    this.state.mood = clamp(this.state.mood - moodLoss, 0, 100)
    this.state.stats.moodSum += this.state.mood * deltaDays
    this.state.stats.moodSamples += deltaDays
    if (this.state.health <= 0) {
      this.finish('health')
    }
  }

  private settleMonth(): void {
    const report = runMonthlySettlement(this.state)
    this.state.monthReport = report
    this.state.assets = report.assets
    this.state.stats.months += 1
    this.state.stats.peakAssets = Math.max(this.state.stats.peakAssets, report.assets)
    this.state.stats.troughAssets = Math.min(this.state.stats.troughAssets, report.assets)
    const netTone = report.net >= 0 ? 'good' : 'bad'
    const careText = report.care > 0.5 ? `，照护 -${formatShort(report.care)}` : ''
    const marketText = `${report.market >= 0 ? '+' : ''}${formatShort(report.market)}`
    this.pushLog(
      `第 ${report.month} 个月结算：养老金 +${formatShort(report.pension)}，生活 -${formatShort(report.spend)}${careText}，投资 ${marketText}，净结余 ${report.net >= 0 ? '+' : ''}${formatShort(report.net)}`,
      netTone,
    )
    if (this.state.assets <= 1) {
      this.finish('money')
      return
    }
    this.maybeOpenEvent()
    if (this.state.phase === 'playing') {
      this.recomputeProjection()
    }
  }

  private maybeOpenEvent(): void {
    if (!this.state.eventsEnabled || this.state.phase !== 'playing') {
      return
    }
    if (this.state.month - this.state.lastEventMonth < 2) {
      return
    }
    const rng = createSeededRng(
      (this.state.seed + this.state.month * 3_571 + Math.floor(this.state.day) * 17) %
        2_147_483_647,
    )
    if (rng.next() > 0.24) {
      return
    }
    const index = Math.min(GAME_EVENTS.length - 1, Math.floor(rng.next() * GAME_EVENTS.length))
    const event = GAME_EVENTS[index]
    if (!event) {
      return
    }
    this.state.lastEventMonth = this.state.month
    this.state.pendingEvent = {
      id: event.id,
      title: event.title,
      body: event.body,
      month: this.state.month,
    }
    this.state.phase = 'event'
    this.state.paused = true
    this.pushLog(`第 ${this.state.month} 个月：${event.title}`, 'neutral')
    this.ui.showEvent(event, this.state.assets)
  }

  private performAction(actionId: ActionId): void {
    if (this.state.phase !== 'playing') {
      return
    }
    const action = resolveAction(actionId, this.state)
    if (action.id === 'enter-home' || action.id === 'exit-home') {
      this.switchScene(action.id === 'enter-home' ? 'home' : 'town')
      this.pushLog(action.log, action.tone)
      this.ui.toast(action.log, action.tone)
      this.ui.update(this.state)
      return
    }
    if (action.requiresAssets !== undefined && this.state.assets < action.requiresAssets) {
      this.ui.toast(`需要 ${formatWan(action.requiresAssets)} 资产才能解锁「${action.label}」`, 'bad')
      return
    }
    if (action.cost > this.state.assets) {
      this.ui.toast(`钱不够：「${action.label}」需要 ${formatShort(action.cost)}`, 'bad')
      return
    }
    this.state.assets = Math.max(0, this.state.assets - action.cost + (action.income ?? 0))
    this.state.health = clamp(this.state.health + action.health, 0, 100)
    this.state.mood = clamp(this.state.mood + action.mood, 0, 100)
    this.state.stats.actions += 1
    if (action.id === 'travel') this.state.stats.travels += 1
    if (action.id === 'social') this.state.stats.socials += 1
    if (action.id === 'work') this.state.stats.workDays += 1
    this.state.stats.peakAssets = Math.max(this.state.stats.peakAssets, this.state.assets)
    this.state.stats.troughAssets = Math.min(this.state.stats.troughAssets, this.state.assets)
    this.pushLog(action.log, action.tone)
    this.ui.toast(action.log, action.tone)
    if (this.state.assets <= 1) {
      this.finish('money')
      return
    }
    this.advanceDays(action.days)
    if (this.state.phase !== 'playing') {
      return
    }
    this.checkEndings()
    if (this.state.phase === 'playing' && (action.cost >= 100 || action.income || action.days >= 1)) {
      this.recomputeProjection()
    }
    this.ui.update(this.state)
  }

  private switchScene(target: 'town' | 'home'): void {
    this.state.scene = target
    if (target === 'home') {
      const spawn = sceneSpawn('home')
      this.state.player = { x: spawn.x, y: spawn.y, dir: spawn.dir, moving: false, anim: 0 }
    } else {
      this.state.player = {
        x: TOWN_HOME_DOOR.x,
        y: TOWN_HOME_DOOR.y,
        dir: 'down',
        moving: false,
        anim: 0,
      }
    }
    this.renderer.setScene(target)
    this.refreshNear()
  }

  private interact(id?: string): void {
    if (this.state.phase !== 'playing') {
      return
    }
    const targetId = id ?? this.state.nearInteractableId
    if (!targetId) {
      return
    }
    const item = interactableById(targetId)
    if (!item) {
      return
    }
    this.performAction(item.action)
  }

  private chooseEvent(index: number): void {
    if (this.state.phase !== 'event' || !this.state.pendingEvent) {
      return
    }
    const event = eventById(this.state.pendingEvent.id)
    const choice = event?.choices[index]
    if (!event || !choice) {
      return
    }
    if (choice.cost !== undefined && choice.cost > this.state.assets) {
      this.ui.toast('钱不够，换一个选择吧', 'bad')
      return
    }
    const cost = choice.cost ?? 0
    this.state.assets = Math.max(0, this.state.assets - cost)
    if (choice.effects.assets) {
      this.state.assets = Math.max(0, this.state.assets + choice.effects.assets)
    }
    if (choice.effects.assetsPercent) {
      this.state.assets = Math.max(0, this.state.assets * (1 + choice.effects.assetsPercent))
    }
    this.state.health = clamp(this.state.health + (choice.effects.health ?? 0), 0, 100)
    this.state.mood = clamp(this.state.mood + (choice.effects.mood ?? 0), 0, 100)
    this.state.stats.events += 1
    this.state.stats.peakAssets = Math.max(this.state.stats.peakAssets, this.state.assets)
    this.state.stats.troughAssets = Math.min(this.state.stats.troughAssets, this.state.assets)
    this.pushLog(choice.log, choice.tone)
    this.ui.toast(choice.log, choice.tone)
    this.state.pendingEvent = null
    this.state.phase = 'playing'
    this.state.paused = false
    this.ui.hideEvent()
    if (this.state.assets <= 1) {
      this.finish('money')
      return
    }
    if (choice.effects.days) {
      this.advanceDays(choice.effects.days)
    }
    if (this.state.phase !== 'playing') {
      return
    }
    this.checkEndings()
    if (this.state.phase === 'playing') {
      this.recomputeProjection()
    }
    this.ui.update(this.state)
  }

  private openEventById(id: string): void {
    if (this.state.phase !== 'playing') {
      return
    }
    const event = eventById(id)
    if (!event) {
      return
    }
    this.state.pendingEvent = {
      id: event.id,
      title: event.title,
      body: event.body,
      month: this.state.month,
    }
    this.state.phase = 'event'
    this.state.paused = true
    this.ui.showEvent(event, this.state.assets)
  }

  private checkEndings(): void {
    if (this.state.phase !== 'playing') {
      return
    }
    if (this.state.assets <= 1) {
      this.finish('money')
      return
    }
    if (this.state.health <= 0) {
      this.finish('health')
      return
    }
    if (this.state.age >= END_AGE) {
      this.finish('lifespan')
    }
  }

  private finish(reason: EndingSummary['reason']): void {
    if (this.state.phase === 'summary') {
      return
    }
    this.state.phase = 'summary'
    this.state.paused = true
    this.state.pendingEvent = null
    const averageMood =
      this.state.stats.moodSamples > 0
        ? this.state.stats.moodSum / this.state.stats.moodSamples
        : this.state.mood
    const ending = buildEnding(this.state, reason, averageMood)
    this.state.ending = ending
    this.pushLog(ending.title, reason === 'lifespan' ? 'good' : 'bad')
    this.ui.showSummary(ending)
    this.ui.update(this.state)
  }

  private recomputeProjection(): void {
    if (this.state.phase === 'setup' || this.state.phase === 'summary' || this.state.assets <= 0) {
      return
    }
    try {
      const { projection } = computeProjection(this.state)
      this.state.projection = projection
    } catch (error) {
      console.warn('projection failed', error)
    }
  }

  private setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0) {
      return
    }
    this.state.speed = speed
    this.ui.update(this.state)
  }

  private setLifestyle(lifestyle: LifestyleId): void {
    if (this.state.phase !== 'playing' && this.state.phase !== 'setup') {
      return
    }
    if (this.state.lifestyle === lifestyle) {
      return
    }
    if (!lifestyleUnlocked(lifestyle, this.state.assets)) {
      this.ui.toast(
        `资产达到 ${formatWan(LIFESTYLE_UNLOCK_ASSETS[lifestyle])} 才能解锁「${LIFESTYLE_LABELS[lifestyle]}」`,
        'bad',
      )
      return
    }
    this.state.lifestyle = lifestyle
    this.state.projection = { ...this.state.projection, lifestyle }
    this.pushLog(`生活档切换为「${LIFESTYLE_LABELS[lifestyle]}」。`, 'neutral')
    this.recomputeProjection()
    this.ui.update(this.state)
  }

  private pushLog(text: string, tone: 'good' | 'bad' | 'neutral'): void {
    this.state.log.push({ day: this.state.day, text, tone })
    if (this.state.log.length > MAX_LOG) {
      this.state.log.splice(0, this.state.log.length - MAX_LOG)
    }
  }

  private averageMood(): number {
    return this.state.stats.moodSamples > 0
      ? this.state.stats.moodSum / this.state.stats.moodSamples
      : this.state.mood
  }

  private snapshot(): GameSnapshot {
    const state = this.state
    return {
      phase: state.phase,
      day: state.day,
      month: state.month,
      age: state.age,
      assets: state.assets,
      health: state.health,
      mood: state.mood,
      lifestyle: state.lifestyle,
      scene: state.scene,
      x: state.player.x,
      y: state.player.y,
      speed: state.speed,
      paused: state.paused,
      near: state.nearInteractableId,
      projection: { ...state.projection },
      peakAssets: state.stats.peakAssets,
      troughAssets: state.stats.troughAssets,
      averageMood: this.averageMood(),
      pendingEvent: state.pendingEvent?.id ?? null,
      monthReport: state.monthReport ? { ...state.monthReport } : null,
      ending: state.ending ? { ...state.ending } : null,
    }
  }

  private exposeDebugApi(): void {
    const api: GameDebugApi = {
      getState: () => this.snapshot(),
      start: (options?: DebugStartOptions) => {
        const seed = options?.seed ?? this.nextSeed()
        const { eventsEnabled, lifestyle, ...rest } = options ?? {}
        const setup: SetupOptions = {
          ...defaultSetup(seed),
          ...rest,
          seed,
        }
        this.startGame(setup, eventsEnabled ?? true, lifestyle)
        this.ui.update(this.state)
      },
      advanceDays: (days: number) => {
        if (Number.isFinite(days) && days > 0) {
          this.advanceDays(days)
          this.ui.update(this.state)
        }
      },
      interact: (id?: string) => this.interact(id),
      triggerEvent: (id: string) => this.openEventById(id),
      choose: (index: number) => this.chooseEvent(index),
      setAssets: (value: number) => {
        this.state.assets = Math.max(0, value)
        this.state.stats.peakAssets = Math.max(this.state.stats.peakAssets, this.state.assets)
        this.state.stats.troughAssets = Math.min(this.state.stats.troughAssets, this.state.assets)
        this.recomputeProjection()
        this.ui.update(this.state)
      },
      setHealth: (value: number) => {
        this.state.health = clamp(value, 0, 100)
        this.ui.update(this.state)
      },
      setLifestyle: (id: LifestyleId) => this.setLifestyle(id),
      recompute: () => {
        this.recomputeProjection()
        this.ui.update(this.state)
      },
    }
    window.__retireGame = api
  }

  destroy(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.input.destroy()
    this.renderer.destroy()
    delete window.__retireGame
    this.root.classList.remove('game-root')
  }
}

function directionFor(x: number, y: number): Direction {
  if (Math.abs(x) >= Math.abs(y)) {
    return x >= 0 ? 'right' : 'left'
  }
  return y >= 0 ? 'down' : 'up'
}

function formatShort(amount: number): string {
  const abs = Math.abs(amount)
  if (abs >= 10_000) {
    return `${amount < 0 ? '-' : ''}${(abs / 10_000).toFixed(1)} 万`
  }
  return `${Math.round(amount).toLocaleString('zh-CN')} 元`
}

function formatWan(amount: number): string {
  return `${Math.round(amount / 10_000)} 万`
}

function buildEnding(
  state: GameState,
  reason: EndingSummary['reason'],
  averageMood: number,
): EndingSummary {
  const age = state.age
  const title =
    reason === 'money' ? '钱花完了' : reason === 'health' ? '健康亮起红灯' : '寿终正寝'
  let description = ''
  if (reason === 'money') {
    if (age < 65) {
      description = '退休没几年，账户先见了底。你不得不重新考虑每一笔开销。'
    } else if (age < 75) {
      description = '钱在真正老去之前用完，日子被迫一点点收紧。'
    } else if (age < 85) {
      description = '你撑到了晚年，但资产没能陪你走到最后。'
    } else {
      description = '你活得很久，也花得很久；资产最终先走一步。'
    }
  } else if (reason === 'health') {
    description = '钱或许还在，身体却先按下了暂停键。健康不是账面上的数字。'
  } else {
    description = '你走到了 95 岁的寿命终点。回头看，这是一整段真实的退休人生。'
  }

  let oneLiner = ''
  if (reason === 'money' && age < 70) {
    oneLiner = '退休生活还没铺开，就被账单按下了暂停。'
  } else if (reason === 'money' && age < 80) {
    oneLiner = '精打细算半辈子，晚年还是被开销追上了。'
  } else if (reason === 'money') {
    oneLiner = '活得够久，也花得够久；这是一场漫长的告别。'
  } else if (reason === 'health') {
    oneLiner = '钱还在，身体先说了不。'
  } else if (state.stats.travels >= 5) {
    oneLiner = '看过很多风景，也认真算过每一笔钱。'
  } else if (averageMood >= 70) {
    oneLiner = '你把退休过成了一段松弛而体面的长假期。'
  } else {
    oneLiner = '日子有紧有松，你一直走到了最后。'
  }

  return {
    reason,
    age,
    title,
    description,
    oneLiner,
    peakAssets: state.stats.peakAssets,
    troughAssets: state.stats.troughAssets,
    averageMood,
    months: state.stats.months,
    travels: state.stats.travels,
    actions: state.stats.actions,
    lifespanTarget: END_AGE,
  }
}

export function createGame(root: HTMLElement): PixelRetireGame {
  return new PixelRetireGame(root)
}

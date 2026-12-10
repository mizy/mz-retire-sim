/** 场景：小镇户外 / 玩家家中。 */
export type SceneId = 'town' | 'home'

/** 游戏内生活档，映射到引擎的 SpendTier（朴素/舒适/体面）。 */
export type LifestyleId = 'simple' | 'comfortable' | 'refined'

export type Direction = 'up' | 'down' | 'left' | 'right'

export type GamePhase = 'setup' | 'playing' | 'event' | 'summary'

export type EndReason = 'money' | 'health' | 'lifespan'

export type ActionId =
  | 'eat'
  | 'rest'
  | 'exercise'
  | 'social'
  | 'doctor'
  | 'travel'
  | 'work'
  | 'shop'
  | 'enter-home'
  | 'exit-home'

export interface SetupOptions {
  retireAge: number
  initialAssets: number
  monthlyPension: number
  ownsHome: boolean
  seed: number
}

export interface HealthSampleState {
  healthyLifeEnd: number
  careStartAge: number
  careYears: number
  needsCare: boolean
}

export interface Projection {
  successRate: number
  runwayYears: number
  depletionAge: number | null
  atDay: number
  lifestyle: LifestyleId
}

export interface PlayerState {
  /** 脚底中心的世界坐标（像素，1 tile = 16px）。 */
  x: number
  y: number
  dir: Direction
  moving: boolean
  anim: number
}

export interface LifeStats {
  peakAssets: number
  troughAssets: number
  moodSum: number
  moodSamples: number
  months: number
  actions: number
  travels: number
  socials: number
  workDays: number
  events: number
}

export interface LogEntry {
  day: number
  text: string
  tone: 'good' | 'bad' | 'neutral'
}

export interface MonthReport {
  month: number
  pension: number
  spend: number
  care: number
  fees: number
  taxes: number
  market: number
  net: number
  assets: number
}

export interface EndingSummary {
  reason: EndReason
  age: number
  title: string
  description: string
  oneLiner: string
  peakAssets: number
  troughAssets: number
  averageMood: number
  months: number
  travels: number
  actions: number
  lifespanTarget: number
}

export interface PendingEvent {
  id: string
  title: string
  body: string
  month: number
}

export interface GameState {
  phase: GamePhase
  seed: number
  setup: SetupOptions
  baseMonthlySpend: number
  day: number
  age: number
  assets: number
  health: number
  mood: number
  lifestyle: LifestyleId
  scene: SceneId
  player: PlayerState
  healthSample: HealthSampleState
  projection: Projection
  stats: LifeStats
  log: LogEntry[]
  monthReport: MonthReport | null
  lastEventMonth: number
  eventsEnabled: boolean
  pendingEvent: PendingEvent | null
  ending: EndingSummary | null
  speed: number
  paused: boolean
  nearInteractableId: string | null
  month: number
}

export interface InteractableDef {
  id: string
  scene: SceneId
  label: string
  /** tile 坐标（可含小数）。 */
  x: number
  y: number
  /** 交互半径，单位 tile。 */
  radius: number
  action: ActionId
  color: string
}

export interface SceneDef {
  id: SceneId
  label: string
  width: number
  height: number
  collision: string[]
  imageUrl: string
  spawn: { x: number; y: number }
  spawnDir: Direction
}

export interface ActionDef {
  id: ActionId
  label: string
  cost: number
  health: number
  mood: number
  days: number
  income?: number
  requiresAssets?: number
  tone: 'good' | 'bad' | 'neutral'
  log: string
}

export interface EventEffect {
  assets?: number
  assetsPercent?: number
  health?: number
  mood?: number
  days?: number
}

export interface EventChoice {
  id: string
  label: string
  detail: string
  cost?: number
  effects: EventEffect
  log: string
  tone: 'good' | 'bad' | 'neutral'
}

export interface GameEventDef {
  id: string
  title: string
  body: string
  choices: EventChoice[]
}

export interface GameSnapshot {
  phase: GamePhase
  day: number
  month: number
  age: number
  assets: number
  health: number
  mood: number
  lifestyle: LifestyleId
  scene: SceneId
  x: number
  y: number
  speed: number
  paused: boolean
  near: string | null
  projection: Projection
  peakAssets: number
  troughAssets: number
  averageMood: number
  pendingEvent: string | null
  monthReport: MonthReport | null
  ending: EndingSummary | null
}

export interface DebugStartOptions extends Partial<SetupOptions> {
  eventsEnabled?: boolean
  lifestyle?: LifestyleId
}

/** 验收/调试用的只读+快进接口，挂到 window.__retireGame。 */
export interface GameDebugApi {
  getState(): GameSnapshot
  start(options?: DebugStartOptions): void
  advanceDays(days: number): void
  interact(id?: string): void
  triggerEvent(id: string): void
  choose(index: number): void
  setAssets(value: number): void
  setHealth(value: number): void
  setLifestyle(id: LifestyleId): void
  recompute(): void
}



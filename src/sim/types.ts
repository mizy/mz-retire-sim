/**
 * 退休模拟引擎的公开类型（spec §3.4）。
 *
 * 金额单位统一为人民币元。除特别标注外，输入中的收入/支出/储蓄/事件金额
 * 均按“今日购买力”（实际值）理解；引擎在推演时按月用通胀因子放大为名义值。
 */

/** 资产桶：现金/货基、固收、权益（spec §3.2，MVP 只建模这三桶）。 */
export type AssetBucket = 'cash' | 'bond' | 'equity'

export const ASSET_BUCKETS: readonly AssetBucket[] = ['cash', 'bond', 'equity']

/** 退休生活预算档（spec §5.4）。 */
export type SpendTier = 'home' | 'nearby' | 'travel'

/** 三个内置 golden 场景的 id（参数见 presets.ts）。 */
export type PresetId = 'conservative' | 'base' | 'optimistic'

export const SPEND_TIER_FACTORS: Record<SpendTier, number> = {
  home: 1,
  nearby: 1.4,
  travel: 2,
}

export interface ReturnAssumption {
  /**
   * 名义年化收益率（费前）。若这个数字来自基金页面展示的“计提后年化”，
   * 请把 feeRate 设为 0，避免二次扣费（fund-daily 口径：展示年化 = 已计提）。
   */
  mean: number
  /** 名义年化波动率；0 表示确定性路径。 */
  vol: number
}

export type EventKind = 'house' | 'children' | 'parents' | 'travel' | 'medical' | 'other'

export interface RepeatSpec {
  /** 每隔多少年发生一次（1 = 每年）。 */
  everyYears: number
  /** 总发生次数（含首次）。 */
  times: number
}

export interface SimEvent {
  label: string
  /** 首次发生的整岁年龄。 */
  age: number
  /** 金额：负 = 支出，正 = 收入；按事件发生当年的名义金额计，不再按通胀放大。 */
  amount: number
  kind?: EventKind
  /** 周期性事件（如每年旅行、连续多年医疗支出）。为空表示一次性事件。 */
  repeat?: RepeatSpec | null
}

export interface PensionInput {
  /** 起领时的月金额（今日购买力）。 */
  monthly: number
  /** 起领年龄。 */
  startAge: number
  /**
   * 指数化系数：0 = 永不调整，1 = 完全随通胀调整，0.8 = 按 80% 通胀调整。
   * 对应节点任务里的“是否随通胀调整”。
   */
  indexation: number
}

export interface HealthInput {
  /** 可自由活动终点（健康寿命）均值。 */
  healthyLifeEndMean: number
  /** 健康寿命标准差。 */
  healthyLifeEndSd: number
  /** 生活方式修正年数（正数 = 更健康）。 */
  lifestyleAdjustYears: number
  /**
   * 终身需要长期照护（失能）的概率，0–1。
   * 这是终身发生率，不是逐年的发生风险；MVP 用一个伯努利抽样近似。
   */
  careProbability: number
  /** 条件于「需要照护」时的照护年数均值。 */
  careYearsMean: number
  /** 条件于「需要照护」时的照护年数标准差。 */
  careYearsSd: number
  /** 照护年成本（今日购买力，元/年）。 */
  careAnnualCost: number
  /**
   * 医疗/照护通胀年率。默认高于一般通胀：居住/生活支出用 inflation，
   * 照护支出用 medicalInflation，二者不重复叠加。
   */
  medicalInflation: number
}

export interface MonteCarloConfig {
  paths: number
  seed: number
}

/**
 * 提取策略的 guardrails 配置（详见 guardrails.ts 与 docs/methodology.md）。
 *
 * 与 4% 规则的区别：4% 规则是“首年提取 4%、之后只随通胀调整”的固定提款规则，
 * 不看资产表现；这里采用“固定实际支出目标 + 带护栏的动态调整”：
 * 当提取率显著高于初始水平时削减实际支出，显著低于时提高支出。
 */
export interface GuardrailConfig {
  enabled: boolean
  /** 提取率高于 初始提取率 × upperBand 时削减支出。 */
  upperBand: number
  /** 提取率低于 初始提取率 × lowerBand 时提高支出。 */
  lowerBand: number
  /** 每次调整的幅度（0.1 = 10%）。 */
  adjustStep: number
  /** 实际支出相对基准的下限。 */
  minSpendFactor: number
  /** 实际支出相对基准的上限。 */
  maxSpendFactor: number
}

/** 模拟输入。字段命名对齐 spec §3.4；可选字段带默认值。 */
export interface SimInput {
  id?: string
  label?: string
  currentAge: number
  /** 计划退休年龄；逐年推演可用 options.retireAge 覆盖。 */
  planRetireAge: number
  /** 预期寿命/模拟终点，默认 95。 */
  endAge?: number

  monthlyIncome: number
  monthlySaving: number
  monthlySpendNow: number
  /** 退休后月支出（宅家档，今日购买力）；周边/旅居档按 §5.4 系数放大。 */
  monthlySpendRetireBase: number

  assets: Record<AssetBucket, number>
  returns: Record<AssetBucket, ReturnAssumption>

  /** 年通胀率，如 0.025。 */
  inflation: number
  /** 综合年费率（按月对月初总资产计提 feeRate/12）。 */
  feeRate: number

  pension: PensionInput
  events?: SimEvent[]
  health?: Partial<HealthInput>
  mc?: Partial<MonteCarloConfig>
  /** 目标成功率，默认 0.85（蒙特卡洛阶段使用）。 */
  targetSuccessRate?: number

  guardrails?: Partial<GuardrailConfig>
  /**
   * 退休期从组合提取时的简化税率（0–1，默认 0）。
   * 只作用于“支出 − 养老金”的净提取额，不对养老金或工作期收入征税。
   */
  withdrawalTaxRate?: number
}

/** 归一化后的输入：所有可选项已填充。 */
export interface NormalizedSimInput extends SimInput {
  endAge: number
  events: SimEvent[]
  health: HealthInput
  mc: MonteCarloConfig
  targetSuccessRate: number
  guardrails: GuardrailConfig
  withdrawalTaxRate: number
}

/** 逐年聚合结果。age 表示该年度的起始年龄（年末年龄 = age + 1）。 */
export interface SimRow {
  age: number
  /** 年初总资产（大事件扣减前，名义值）。 */
  startAssets: number
  /** 年初总资产（按今日购买力折算）。 */
  realStartAssets: number
  /** 年内工资收入（名义值，仅工作期）。 */
  income: number
  /** 年内工资收入（按今日购买力折算）。 */
  realIncome: number
  /** 年内养老金收入（名义值）。 */
  pension: number
  /** 年内养老金收入（按今日购买力折算）。 */
  realPension: number
  /** 年内生活支出（名义值，含工作期与退休期）。 */
  spend: number
  /** 年内生活支出（按今日购买力折算）。 */
  realSpend: number
  /** 年内长期照护支出（名义值，额外于生活支出）。 */
  careCost: number
  /** 年内长期照护支出（按今日购买力折算）。 */
  realCareCost: number
  /** 年内大事件净现金流（负 = 支出，名义值）。 */
  events: number
  /** 年内大事件净现金流（按今日购买力折算）。 */
  realEvents: number
  /** 年内投资税（简化，仅退休期净提取，名义值）。 */
  taxes: number
  /** 年内投资税（按今日购买力折算）。 */
  realTaxes: number
  /** 年内投资收益（名义值，可为负）。 */
  investmentReturn: number
  /** 年内投资收益（按今日购买力折算）。 */
  realInvestmentReturn: number
  /** 年内计提的费用（名义值）。 */
  fees: number
  /** 年内计提的费用（按今日购买力折算）。 */
  realFees: number
  /** 年末总资产（名义值）。 */
  endAssets: number
  /** 年末总资产（按今日购买力折算）。 */
  realEndAssets: number
  /** 该年净提取额 / 年初资产；工作期为 0。 */
  withdrawalRate: number
  /** 年内任一月末总资产 < 0。 */
  shortfall: boolean
  /** 年末总资产 ≤ 0。 */
  depleted: boolean
}

/** 可注入的随机源（simulate 的收益冲击 / health 的健康抽样）。next() 返回 [0, 1)。 */
export interface RandomSource {
  next(): number
}

/**
 * 单条路径的健康/照护结果。由 health.ts 的 sampleHealthPath() 生成，
 * 再作为 SimulationOptions.care 注入 simulate()，让照护成本进入现金流。
 */
export interface CarePlan {
  /** 抽样的健康寿命终点；省略时用 careStartAge 代替。 */
  healthyLifeEnd?: number
  /** 照护开始年龄（通常 = healthyLifeEnd，会被截断到模拟终点内）。 */
  careStartAge: number
  /** 需要照护的年数；0 = 该路径不需要长期照护。 */
  careYears: number
}

export interface SimulationOptions {
  /** 覆盖计划退休年龄（情景对比用）。 */
  retireAge?: number
  /** 退休生活预算档，默认 home。 */
  spendTier?: SpendTier
  /** 注入随机源；不传 = 确定性路径（波动率不生效）。 */
  rng?: RandomSource
  /** 覆盖 guardrails 配置（部分字段）。 */
  guardrails?: Partial<GuardrailConfig>
  /** 覆盖目标成功率（simulate 透传；蒙特卡洛用 successAtTarget 判断）。 */
  targetSuccessRate?: number
  /** 单条路径的健康/照护计划；不传 = 不建模照护成本。 */
  care?: CarePlan | null
}

/** simulate() 对健康维度的回显（用于逐路径核对）。 */
export interface HealthOutcome {
  /** 健康寿命终点（自由活动终点）。 */
  healthyLifeEnd: number
  /** 退休后仍可自由活动的年数 = max(0, healthyLifeEnd − retireAge)。 */
  freeYears: number
  careStartAge: number
  careYears: number
  needsCare: boolean
}

export interface SimulationResult {
  retireAge: number
  spendTier: SpendTier
  /** 直到 endAge 的任一月末资产均 ≥ 0。 */
  success: boolean
  /** 首次出现月末资产 < 0 的年龄；成功时为 null。 */
  firstShortfallAge: number | null
  /** 资产耗尽年龄（= firstShortfallAge）；成功时为 null。 */
  depletionAge: number | null
  /** 退休首年的初始提取率（净提取 / 年初资产）。 */
  initialWithdrawalRate: number
  /** 模拟结束时的实际支出系数（guardrails 调整后）。 */
  finalSpendFactor: number
  terminalAssets: number
  terminalRealAssets: number
  /** 健康维度回显；未注入 care 计划时为 null。 */
  healthOutcome: HealthOutcome | null
  rows: SimRow[]
  warnings: string[]
  meta: {
    engineVersion: string
    deterministic: boolean
    startAge: number
    endAge: number
    totalMonths: number
    targetSuccessRate: number
  }
}

/* -------------------------------------------------------------------------- */
/* 蒙特卡洛聚合类型（runMonteCarlo 的公开输出）                                  */
/* -------------------------------------------------------------------------- */

/** P10 / P50 / P90 三元组。金额单位为元，年数单位为年。 */
export interface PercentileTriple {
  p10: number
  p50: number
  p90: number
}

/** 某一年龄的资产分位数（默认实际值 = 今日购买力）。 */
export interface AssetPercentilePoint extends PercentileTriple {
  age: number
}

/** 耗尽年龄直方图的一格；share 为占失败路径的比例。 */
export interface DepletionBucket {
  age: number
  count: number
  share: number
}

export interface DepletionSummary {
  failedPaths: number
  failureRate: number
  /** 按年龄升序；只包含实际出现过的耗尽年龄。 */
  byAge: DepletionBucket[]
  /** 失败路径耗尽年龄的分位数；无失败路径时为 null。 */
  p10: number | null
  p50: number | null
  p90: number | null
}

/** 健康维度聚合：自由年数 / 需照护年数。 */
export interface HealthSummary {
  /** 实际使用的医疗/照护通胀年率。 */
  medicalInflation: number
  /** 配置的终身照护概率。 */
  careProbability: number
  /** 健康寿命终点分位数。 */
  healthyLifeEnd: PercentileTriple
  /** 退休后自由活动年数分位数（含 0，未退休即失能时）。 */
  freeYears: PercentileTriple
  /** 需照护年数分位数（含 0，不需要照护的路径计 0）。 */
  careYears: PercentileTriple
  /** 只对需要照护的路径统计；没有路径需要照护时为 null。 */
  careYearsIfNeeded: PercentileTriple | null
  /** 实际抽样中需要照护的路径占比。 */
  careShare: number
  meanFreeYears: number
  meanCareYears: number
}

/** 提取策略在蒙特卡洛中的回显。 */
export interface WithdrawalSummary {
  strategy: 'fixed-real-plus-guardrails'
  guardrailsEnabled: boolean
  /** 各路径模拟结束时的实际支出系数（1 = 初始实际支出）。 */
  meanFinalSpendFactor: number
  minFinalSpendFactor: number
  maxFinalSpendFactor: number
}

/** 单路径摘要；仅在 includePathSummaries=true 时返回。 */
export interface MonteCarloPathSummary {
  index: number
  success: boolean
  depletionAge: number | null
  terminalAssets: number
  terminalRealAssets: number
  freeYears: number
  careYears: number
  finalSpendFactor: number
}

/** 成功率-年龄曲线上的一个点（最早退休年龄扫描用）。 */
export interface SuccessByAgePoint {
  age: number
  successCount: number
  successRate: number
}

/** 逐路径“最早可行退休年龄”直方图的一格；share 为占扫描路径的比例。 */
export interface EarliestAgeBucket {
  age: number
  count: number
  share: number
}

export interface EarliestRetireAgeScanOptions {
  seed?: number
  /** 扫描路径数；默认 min(input.mc.paths, 2000)。 */
  paths?: number
  /** 候选年龄起点；默认 currentAge。 */
  from?: number
  /** 候选年龄终点；默认 min(endAge - 1, planRetireAge + 20)。 */
  to?: number
  /** 候选年龄步长；默认 1。 */
  step?: number
  targetSuccessRate?: number
  spendTier?: SpendTier
  onProgress?: (done: number, total: number) => void
}

/**
 * 最早退休年龄扫描结果（与 CLI 的 earliestRetireAge 输出同构）。
 *
 * 分位数只在“至少有一个可行退休年龄”的路径内计算；全部候选年龄都失败的
 * 路径单独计入 infeasible，不混入分位数。
 */
export interface EarliestRetireAgeScan {
  targetSuccessRate: number
  scan: { from: number; to: number; step: number; paths: number }
  successByAge: SuccessByAgePoint[]
  earliestAgeDistribution: EarliestAgeBucket[]
  infeasible: { count: number; share: number }
  feasibleShare: number
  percentiles: {
    basis: 'feasible-paths'
    p10: number | null
    p50: number | null
    p90: number | null
  }
  targetAge: number | null
  scanFingerprint: string
}

export interface MonteCarloRunOptions {
  /** 覆盖 seed；默认 input.mc.seed（未指定时为 20261208）。 */
  seed?: number
  /** 覆盖路径数；默认 input.mc.paths（未指定时为 10000）。 */
  paths?: number
  /** 覆盖计划退休年龄。 */
  retireAge?: number
  spendTier?: SpendTier
  targetSuccessRate?: number
  guardrails?: Partial<GuardrailConfig>
  /** 是否返回逐路径摘要（默认 false，避免大对象进入导出/UI 状态）。 */
  includePathSummaries?: boolean
}

export interface MonteCarloResult {
  seed: number
  paths: number
  retireAge: number
  /** 本次蒙特卡洛使用的退休生活预算档（高于 1 的档位由 §5.4 系数放大）。 */
  spendTier: SpendTier
  targetSuccessRate: number
  successCount: number
  successRate: number
  successAtTarget: boolean
  /** 实际值（今日购买力）资产分位数，按年龄升序。 */
  fanChart: AssetPercentilePoint[]
  /** 名义值资产分位数，按年龄升序。 */
  fanChartNominal: AssetPercentilePoint[]
  /** 期末实际资产分位数。 */
  terminal: PercentileTriple
  /** 期末名义资产分位数。 */
  terminalNominal: PercentileTriple
  depletion: DepletionSummary
  health: HealthSummary
  withdrawal: WithdrawalSummary
  /**
   * 逐路径结果指纹（FNV-1a 32 位，非加密）。同一 seed + 同一输入必须一致，
   * 用于在不返回 1 万条路径摘要的情况下验证可复现性。
   */
  pathFingerprint: string
  pathSummaries?: MonteCarloPathSummary[]
  meta: {
    engineVersion: string
    startAge: number
    endAge: number
    paths: number
    seed: number
    /** 蒙特卡洛在同一 seed + 输入下是确定性的（随机源是 seeded PRNG）。 */
    deterministic: true
    /** 仅当输入/选项显式传入时才有路径摘要。 */
    includesPathSummaries: boolean
  }
}

/** 三个预设场景的蒙特卡洛结果（presets.ts 的保守/基准/乐观）。 */
export interface PresetMonteCarloEntry {
  preset: PresetId
  label: string
  result: MonteCarloResult
}

# src/sim — 退休模拟引擎（唯一 owner）

纯函数模拟引擎：月步长逐年推演，无 DOM / 文件 / 网络 / 系统时间依赖。

## 输入

通过 `src/sim/index.ts`（或规格约定的 `src/engine/index.ts` 转发入口）调用 `simulate(input, options?)`：

- `input: SimInput`（详见 `types.ts`）
  - 年龄：`currentAge`、`planRetireAge`、`endAge`（默认 95）
  - 收支：`monthlyIncome`、`monthlySaving`、`monthlySpendNow`、`monthlySpendRetireBase`
  - 资产桶：`assets: { cash, bond, equity }`
  - 收益：`returns: { cash | bond | equity: { mean, vol } }`（一次推演一组假设；保守/基准/乐观三档由 `presets.ts` 提供，情景对比通过多次 `simulate` 实现）
  - 市场：`inflation`、`feeRate`
  - 养老金：`pension: { monthly, startAge, indexation }`
  - 大事件：`events: [{ label, age, amount, kind?, repeat? }]`
  - 健康：`health: { healthyLifeEndMean, healthyLifeEndSd, lifestyleAdjustYears, careProbability, careYearsMean, careYearsSd, careAnnualCost, medicalInflation }`
  - 蒙特卡洛：`mc: { paths, seed }`，默认 `10,000` 路径 / `20261208`
  - 目标成功率：`targetSuccessRate`，默认 0.85
  - 可选：`guardrails`、`withdrawalTaxRate`
- `options?: SimulationOptions`
  - `retireAge`：覆盖计划退休年龄（情景对比）
  - `spendTier: 'home' | 'nearby' | 'travel'`
  - `rng?: RandomSource`：注入 seeded RNG；不传 = 确定性路径
  - `care?: { healthyLifeEnd?, careStartAge, careYears }`：单条路径的健康/照护计划，
    由 `sampleHealthPath()` 生成；不传 = 不建模照护成本
  - `guardrails`、`targetSuccessRate`：局部覆盖

蒙特卡洛入口：

```ts
runMonteCarlo(input: SimInput, options?: {
  seed?: number
  paths?: number
  retireAge?: number
  spendTier?: SpendTier
  targetSuccessRate?: number
  guardrails?: Partial<GuardrailConfig>
  includePathSummaries?: boolean
}): MonteCarloResult

runMonteCarloPresets(options?): Array<{ preset, label, result }>
```

健康抽样入口：`sampleHealthPath({ health, retireAge, endAge, rng })`。

输入非法时抛 `SimInputError`，携带 `{ code, field, message }`。

## 输出

`simulate()` 返回 `SimulationResult`：

- `rows: SimRow[]`：逐年 `age`、`startAssets` / `realStartAssets`、`income` / `realIncome`、`pension` / `realPension`、`spend` / `realSpend`、`careCost` / `realCareCost`、`events` / `realEvents`、`taxes` / `realTaxes`、`investmentReturn` / `realInvestmentReturn`、`fees` / `realFees`、`endAssets` / `realEndAssets`、`withdrawalRate`、`shortfall`、`depleted`。`real*` 是引擎按当月经通胀因子折算的今日购买力，UI 不得自行复算。
- `success`、`firstShortfallAge`、`depletionAge`
- `initialWithdrawalRate`、`finalSpendFactor`
- `terminalAssets` / `terminalRealAssets`
- `healthOutcome`：注入 `care` 时的健康寿命、自由年数、照护年数；否则为 `null`
- `warnings`（如月储蓄与收支差额偏差 > 5%、医疗通胀低于一般通胀）
- `meta: { engineVersion, deterministic, startAge, endAge, totalMonths, targetSuccessRate }`

`runMonteCarlo()` 返回 `MonteCarloResult`：

- `successRate` / `successCount` / `successAtTarget`、`paths`、`seed`、`retireAge`、`spendTier`
- `fanChart` / `fanChartNominal`：逐年龄 P10/P50/P90（实际 / 名义）
- `terminal` / `terminalNominal`：期末 P10/P50/P90
- `depletion: { failedPaths, failureRate, byAge[], p10, p50, p90 }`
- `health: { medicalInflation, careProbability, healthyLifeEnd, freeYears, careYears, careYearsIfNeeded, careShare, meanFreeYears, meanCareYears }`
- `withdrawal: { strategy: 'fixed-real-plus-guardrails', guardrailsEnabled, meanFinalSpendFactor, minFinalSpendFactor, maxFinalSpendFactor }`
- `pathFingerprint`：逐路径结果指纹，用于复现性核对
- `pathSummaries?`：`includePathSummaries: true` 时返回逐路径摘要
- `meta: { engineVersion, startAge, endAge, paths, seed, deterministic: true, includesPathSummaries }`

失败语义：资产任一月末 < 0 即 `success = false`，`firstShortfallAge` 记录首次转负年龄；不抛异常。
蒙特卡洛的 `depletion` 只统计失败路径；无失败路径时分位数为 `null`。

本函数不返回 `generatedAt`：纯函数不读系统时间；导出 JSON 时由 CLI/UI 在边界补充时间戳。

## 健康维度

- `sampleHealthPath()` 抽样 `healthyLifeEnd`（截断 [55,100]）与是否需要长期照护；
  `freeYears = max(0, healthyLifeEnd − retireAge)`。
- 照护成本按 `medicalInflation`（默认 4.5%，高于一般通胀）放大，进入现金流；
  输出 `health.freeYears` / `health.careYears` 的 P10/P50/P90，以及 `careShare`。
- 财务流与健康流使用不同子流：改健康参数不改变财务随机冲击（spec §3.3）。

## 默认 seed 与路径数

- 默认 `paths = 10,000`、`seed = 20261208`，可通过 `mc` 字段或 `runMonteCarlo` 选项覆盖。
- 同一 seed + 同一 `SimInput` → `pathFingerprint`、分位数、成功率逐路径一致。
- 禁止使用 `Math.random`；所有随机数来自 `createSeededRng(seed)`。

## 副作用

无。纯函数：不读写文件、不发网络请求、不读系统时间、不修改入参；同一输入 + 同一随机源 → 同一输出。

## 允许依赖

- 仅标准 ECMAScript 运行时与 `src/sim/` 内部模块。
- 禁止依赖 DOM、Node 专属 API、UI 框架或 CLI 代码。
- 外部（CLI / UI / 测试）只能 import `src/sim/index.ts` 或 `src/engine/index.ts`，不得 import 内部文件。

## 提取策略与 4% 规则的区别

默认退休支出是「固定实际支出目标」（按通胀放大），随后由 `guardrails.ts` 根据提取率偏离初始水平增减支出（默认 1.2 / 0.8 双阈值、±10%、0.7–1.3 上下限）。

4% 规则是「首年提取 4%、之后只随通胀调整」的固定提款法则；本引擎的成功率含义是「带 guardrails 支出策略的成功率」，不是 4% 规则成功率。详见 `docs/methodology.md` §5。

## 费率口径

`returns.*.mean` 视为**费前**名义年化；`feeRate` 按月单独计提。若输入的是页面展示的「计提后年化」，请把 `feeRate` 设为 0，**禁止二次扣费**（fund-daily / fund-analyzer 口径）。

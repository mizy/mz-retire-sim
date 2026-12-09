# docs/methodology.md — 退休模拟方法论（MVP）

> 教育性模拟，不构成投资建议。本文记录引擎使用的公式、假设与已知局限；实现契约见 `docs/product-spec.md`，代码 owner 见 `src/sim/README.md`。

## 0. 口径速览

| 项目 | 口径 |
|---|---|
| 金额 | 默认人民币元；输入用今日购买力，推演时按月放大为名义值；展示默认实际值 |
| 成功 | 从当前年龄到 `endAge`（默认 95），任一月末总资产都 ≥ 0 |
| 收益率 | 名义年化**费前**；`feeRate` 按月单独计提一次 |
| 展示年化 | 基金页面/产品页展示的「计提后年化」= 已费后；填这类数字时 `feeRate = 0`，**禁止二次扣费** |
| 默认路径数 | `10,000`（可覆盖；产品要求至少 10,000） |
| 默认 seed | `20261208`（可覆盖；同一 seed + 同一输入逐路径一致） |
| 随机源 | mulberry32 + Box–Muller；禁止 `Math.random` |

## 1. 时间轴与现金流

- 起点：当前整岁；终点：预期寿命 `endAge`（默认 95）；步长：月，展示按年聚合。
- 第 `t` 年的通胀累计因子：`CPI(t) = (1 + inflation)^t`，月内按 `t + m/12` 连续折算。
- 工作期（`age < retireAge`）：
  - 展示收入 = `monthlyIncome × CPI`，展示支出 = `monthlySpendNow × CPI`。
  - 进入资产桶的现金流以 `monthlySaving × CPI` 为准；若 `monthlySaving` 与 `monthlyIncome − monthlySpendNow` 偏差 > 5%，只给 warning，不报错。
- 退休期（`age ≥ retireAge`）：
  - 实际支出目标 = `monthlySpendRetireBase × 档位系数 × guardrail 支出系数`。
  - 档位系数（spec §5.4）：宅家 1.0、周边 1.4、旅居 2.0。
  - 养老金自 `pension.startAge` 起按月发放，名义值为 `monthly × (1 + indexation × inflation)^t`。
  - 长期照护成本另计（见 §6）：照护期内每月额外支出
    `careAnnualCost × (1 + medicalInflation)^t / 12`。
  - 组合净提取 = `生活支出 + 照护成本 + 简化税 − 养老金`；为负时表示当年有结余回流资产。

## 2. 资产与收益

- 三桶：`cash`（现金/货基）、`bond`（固收）、`equity`（权益）。
- 月度名义收益：`r_m = mean / 12 + vol / √12 × z`，`z ~ N(0,1)`。
  - 确定性模式：`z = 0`，只看均值。
  - 蒙特卡洛模式：`runMonteCarlo()` 为每条路径注入独立 seeded RNG；保守/基准/乐观三档的
    `returns` 与 `vol` 来自 `presets.ts`，波动率参与逐月抽样。
- 月内顺序：月初计费 → 现金流（收入/储蓄/养老金/支出/税）→ 投资收益。
- 负资产（已耗尽）不再产生投资收益，缺口不会因复利继续放大。
- 新增资金/提取按**初始资产比例**摊到三桶，不做漂移再平衡（MVP 简化）。

## 3. 费率与收益口径（硬约束）

- 口径来源：`~/.cah-data/skills/shared/fund-daily/SKILL.md`（展示年化 = 计提后、费后）与 `~/projects/fund-analyzer` 的收益/风险指标口径。
- 引擎输入的 `returns.*.mean` 视为**费前**名义年化收益；`feeRate` 按月单独计提（`feeRate / 12 × 月初总资产`），每个月初扣一次。
- 若某个收益率来自基金页面展示的「计提后年化」（fund-daily 口径：展示年化 = 已计提、费后），必须把 `feeRate` 设为 0，**禁止二次扣费**。
  - 例子：页面显示 2.85%（计提后）→ 填 `mean = 0.0285`、`feeRate = 0`；不要再减管理费/托管费/销售服务费。
  - 例子：拿到的是费前 3.5% → 填 `mean = 0.035`、`feeRate = 综合年费率`；引擎只计提这一次。
- 口径对照：多产品比较/排序时，费前与计提后不能混用；某只只能拿到费前数字时单列并标注。
- 本引擎不接入任何真实产品净值，只接受用户自填假设；不做申购/赎回费的一次性扣减（MVP 不含交易）。

## 4. 大事件

- 事件在指定年龄的**年初**一次性计入：`amount < 0` 为支出，`> 0` 为收入。
- 金额按事件发生当年的名义金额计，不再按通胀放大（用户填多少就是多少）。
- 支持周期性事件：`repeat: { everyYears, times }`，从 `age` 起每隔 `everyYears` 年发生一次，共 `times` 次；超出 `endAge` 的次数忽略。
- 事件导致资产转负时，计入失败路径（`firstShortfallAge` / `depletionAge`）。

## 5. 提取策略：固定实际支出 + guardrails

### 5.1 默认行为

退休后的支出目标以「今日购买力」恒定：每年按月乘以累计通胀，得到名义支出。资产表现好时不会自动多花，表现差时也不会自动少花——直到 guardrails 触发。

### 5.2 Guardrails 规则（`src/sim/guardrails.ts`）

- 退休首年记录初始提取率：`initialRate = (生活支出 + 照护成本 + 简化税) / 年初资产`。
- 之后每个退休年度开始时计算 `currentRate = (当年生活支出 + 照护成本 + 简化税) / 当前资产`：
  - `currentRate > initialRate × upperBand`（默认 1.2）→ 实际支出 × `(1 − adjustStep)`（默认 −10%）。
  - `currentRate < initialRate × lowerBand`（默认 0.8）→ 实际支出 × `(1 + adjustStep)`（默认 +10%）。
- 这里的「资产偏离」通过提取率体现：资产下跌 → 同样支出对应的提取率上升 → 触发削减；
  资产上涨 → 提取率下降 → 触发提高。不是按固定资产阈值直接加减。
- 支出系数被限制在 `[minSpendFactor, maxSpendFactor]`（默认 0.7 – 1.3），因此削减/提高都有上下限。
- 每年最多调整一次，不做路径依赖的冷却期（MVP 简化）；照护成本不参与支出系数缩放，
  它是健康维度的额外硬支出。

### 5.3 与 4% 规则的区别

| 维度 | 4% 规则 | 本引擎（固定实际支出 + guardrails） |
|---|---|---|
| 支出决定 | 首年提取组合的 4%，之后只随通胀调整 | 先设定实际支出目标，再按提取率偏离动态增减 |
| 市场反馈 | 无；资产下跌也照提 | 有；提取率过高时削减实际支出 |
| 期限假设 | 常见 30 年 | 到 `endAge`（默认 95 岁）的完整期限 |
| 费用/税费 | 常被忽略 | 费率按月显式计提；税率为可选的简化参数 |
| 输出含义 | “4% 提款规则的成功率” | “带 guardrails 支出策略的成功率” |

因此不要把本引擎的成功率直接解读为「4% 规则成功率」；两者回答的是不同问题。

## 6. 健康维度：自由年数 / 需照护年数

实现：`src/sim/health.ts` 的 `sampleHealthPath()`；聚合：`runMonteCarlo()` 的 `result.health`。

### 6.1 健康寿命与自由年数

- `healthyLifeEnd ~ Normal(healthyLifeEndMean + lifestyleAdjustYears, healthyLifeEndSd)`，
  截断到 `[55, 100]`（spec §1.2 Q4）。
- `freeYears = max(0, healthyLifeEnd − retireAge)`：退休后仍可自由活动的年数。
  若退休前就已失能，自由年数为 0；若健康寿命超过 `endAge`，P90 仍可能大于模拟剩余年数（这是健康分布，不是资产约束）。
- 输出 `freeYears` 的 P10/P50/P90 与均值。

### 6.2 失能 / 长期照护概率

- `needsCare ~ Bernoulli(careProbability)`，默认 `0.45`。这是**终身发生率**，不是逐年风险；
  MVP 用一个伯努利抽样近似，不做年龄别失能率表。
- 条件于需要照护：`careYears ~ Normal(careYearsMean, careYearsSd)`，截断到 `[0.5, 20]`，
  再截断到 `endAge − healthyLifeEnd` 的可用年数。
- 照护从 `healthyLifeEnd` 开始（先失去自由活动能力，再进入照护期），到
  `healthyLifeEnd + careYears` 结束。
- 输出：
  - `careYears` P10/P50/P90（不需要照护的路径计 0；默认中位数会是 0）；
  - `careYearsIfNeeded`（仅统计需要照护的路径）；
  - `careShare`（实际抽样中需要照护的路径占比，用于核对与配置概率的抽样误差）。

### 6.3 医疗通胀

- 生活支出用一般通胀 `inflation`；照护支出用**更高的** `medicalInflation`（默认 `4.5%`）。
- 照护月成本：`careAnnualCost × (1 + medicalInflation)^t / 12`，`t` 为从当前年龄起的年数。
- 两项通胀**不叠加**：照护成本只按医疗通胀放大，不再乘一般通胀；生活支出只按一般通胀放大。
- 照护成本在工作期也从储蓄中扣除，在退休期进入净提取并计税。

## 7. 蒙特卡洛：聚合口径

实现：`src/sim/monteCarlo.ts` 的 `runMonteCarlo(input, options)`。

### 7.1 路径与随机流

- 默认 `paths = 10,000`、`seed = 20261208`；`options.paths` / `options.seed` 可覆盖。
- 第 `i` 条路径：
  - 财务流：`createSeededRng(deriveStreamSeed(seed, "finance:" + i))`
  - 健康流：`createSeededRng(deriveStreamSeed(seed, "health:" + i))`
- 财务/健康流完全独立：改健康参数不会改变财务冲击，反之亦然（spec §3.3）。
- 路径 seed 与候选退休年龄无关，后续「最早退休年龄」扫描可对同一条路径复用同一组冲击
  （common random numbers），保证不同候选年龄之间可比。
- 不使用 `Math.random`；同一 seed + 同一 `SimInput` + 同一实现 → 逐路径一致。
  `pathFingerprint` 是逐路径结果的 FNV-1a 指纹（非加密），用于低成本核对复现性；
  需要逐路径明细时传 `includePathSummaries: true`。

### 7.2 成功率

- 单路径成功 = 到 `endAge` 前每个月的月末总资产都 ≥ 0。
- `successRate = successCount / paths`。
- `successAtTarget = successRate ≥ targetSuccessRate`（默认 0.85）。
- 失败路径的首次转负年龄进入 `depletion.byAge` 直方图；
  `depletion.p10/p50/p90` 只对失败路径计算，无失败路径时为 `null`。

### 7.3 分位数

- 对每个年龄，把 `paths` 条路径的年末资产排序，取线性插值分位数：
  `position = (n − 1) × p`，在相邻两个值之间线性插值（type-7）。
- `fanChart` 为实际值（今日购买力），`fanChartNominal` 为名义值；
  `terminal` / `terminalNominal` 对应期末资产。
- 分位数在输出时四舍五入到 2 位小数；内部推演保持完整精度。

### 7.4 输出字段

| 字段 | 含义 |
|---|---|
| `successRate` / `successCount` | 成功率与成功路径数 |
| `fanChart` / `fanChartNominal` | 逐年龄 P10/P50/P90（实际 / 名义） |
| `terminal` / `terminalNominal` | 期末 P10/P50/P90（实际 / 名义） |
| `depletion` | 失败路径数、失败率、耗尽年龄直方图与 P10/P50/P90 |
| `health` | 健康寿命、自由年数、需照护年数、照护占比、医疗通胀 |
| `withdrawal` | 提取策略标识、各路径期末支出系数的均值/最小/最大 |
| `pathFingerprint` | 逐路径结果指纹（复现性核对） |
| `pathSummaries` | 可选逐路径摘要（`includePathSummaries: true`） |

## 8. 已知局限

- 三桶收益独立抽样，不建模相关性、不建模尾部跳跃、不建模波动率聚集。
- 不做动态资产配置 / 再平衡；新增资金/提取按初始比例摊分。
- 养老金指数化按 `indexation × inflation` 的简化规则，不建模具体社保政策。
- 税费只作用于退休期净提取，不建模资本利得、专项扣除等细节。
- 健康维度为两个独立正态 + 一个伯努利抽样，不建模年龄别死亡率、失能率、配偶照护、
  照护保险赔付或地区差异；`careAnnualCost` 是用户可编辑的假设值，不是精算报价。
- 照护成本只建模「照护年数 × 年成本 × 医疗通胀」，不区分居家/机构、不建模一次性改造支出。
- 不建模房产、年金险、公积金、长期照护保险等（P1 范围）。
- `docs/product-spec.md` §4.2 的指标参考带是产品初始估计；本引擎严格按 §3 公式实现，
  实际快照可能超出该带。按 spec 约定，超出时在 `outputs/retire-sim-report.md` 记录偏差原因
  并同步更新参考带，而不是反向修改公式迁就参考值。

## 9. 默认假设与实测偏差

### 9.1 默认假设

| 参数 | 默认值 | 说明 |
|---|---|---|
| `mc.paths` | 10,000 | 可覆盖；单元测试用较小值加速 |
| `mc.seed` | 20261208 | 可覆盖；presets 也使用该 seed |
| `health.healthyLifeEndMean` | 78 | 健康寿命均值 |
| `health.healthyLifeEndSd` | 6 | 健康寿命标准差 |
| `health.careProbability` | 0.45 | 终身需照护概率 |
| `health.careYearsMean` / `Sd` | 3.5 / 2.5 | 条件照护年数 |
| `health.careAnnualCost` | 60,000 元/年 | 今日购买力 |
| `health.medicalInflation` | 4.5% | 高于一般通胀；可用输入覆盖 |
| `guardrails` | 1.2 / 0.8 / ±10% / 0.7–1.3 | 见 §5 |

> 与早期 spec 的 `2000 / 42` 相比，引擎阶段按节点要求改为 `10000 / 20261208`；
> 已同步 `docs/product-spec.md` §3.3 / §4.1 / §5.2。路径数增加不改变前 N 条路径
> （每条路径的 seed 由 `seed + index` 派生），只降低分位数的抽样误差。

### 9.2 阶段实测（2026-12-08，seed=20261208，10,000 路径）

> 这是引擎阶段快照，CLI/golden 节点会再次固化；数值用于暴露 §4.2 参考带的偏差，
> 不作为最终验收值。

| 场景 | 成功率 | 期末实际 P50 | 耗尽年龄 P50 | 自由年数 P50 | 需照护年数 P50（仅需照护） |
|---|---:|---:|---:|---:|---:|
| 保守 | 6.8% | −69.2 万 | 80 | 17.9 | 3.5 |
| 基准 | 85.0% | 184.9 万 | 89 | 22.9 | 3.5 |
| 乐观 | 99.1% | 2,041.8 万 | 89 | 27.9 | 3.5 |

逐路径指纹（`pathFingerprint`，同一 seed 可复算）：保守 `d19b4d79`、基准 `2ae328f8`、乐观 `c65584a9`。
这些指纹会随引擎公式/默认假设变化，golden 节点应以当时实现重新固化。

偏差原因：保守场景的 §4.1 参数本身让「退休后月支出 1 万 / 资产 80 万 + 月储蓄 5 千」
在 3% 通胀、约 1.8% 费后名义收益下长期跑不过通胀；确定性均值路径（不含照护成本、
波动为 0）在 83 岁耗尽，蒙特卡洛波动只会让多数路径略早/略晚耗尽。健康照护成本进一步
压低成功率（约 2 个百分点），但不是主因（关掉照护成本后保守成功率仍约 8.6%）。
因此 §4.2 的 60%–88% 参考带与 §4.1 参数不自洽，应在 golden 节点按实际快照校准参考带
或重新审视保守场景参数，**不回改公式**。

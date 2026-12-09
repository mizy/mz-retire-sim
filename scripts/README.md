# scripts/ — CLI 边界

`simulate.mjs` 是 CLI 的唯一入口，也是 `scripts/` 这个二级模块的公开入口。

## 输入

- 内置场景：`--preset conservative|base|optimistic`（也接受 保守 / 基准 / 乐观），读取
  `scenarios/<id>.json`。默认 `base`。
- 自定义场景：`--input <file>`，JSON 支持两种形状：
  1. 纯 `SimInput`（与 `src/sim/types.ts` 一致，seed/paths 写在 `mc` 里）；
  2. `{ "input": SimInput, "seed"?: number, "paths"?: number, "description"?: string }`。
- 覆盖项：`--paths`、`--seed`、`--target-success-rate`、`--tier`、`--scan-*`。
- 默认：`seed = 20261208`、`paths = 10,000`、扫描路径 `min(paths, 2,000)`，全部可覆盖。
- 内置场景文件与 `src/sim/presets.ts` 必须逐字段一致；不一致时 CLI 直接失败，避免 golden 漂移。

## 输出

- `--format table`（默认）：stdout 输出人读摘要；`--out <file>` 可另存完整 JSON。
- `--format json`：stdout 只有可被 `jq` 解析的 JSON；进度写 stderr。
- `--format both`：先摘要，后 `--- JSON ---` 与完整 JSON。
- 摘要固定包含：计划年龄成功率、95 岁终值 P10/P50/P90、80 岁资产 P10/P50/P90、
  最早退休年龄的逐路径 P10/P50/P90 与直方图、聚合成功率-年龄曲线、最早达标年龄、
  耗尽年龄 P10/P50/P90、自由年数 P10/P50/P90、需照护年数 P10/P50/P90 与照护占比、
  三档退休生活预算的成功率与可达最高档、逐路径指纹。
- JSON 顶层：`schemaVersion`、`generatedAt`、`scenario`、`config`、`assumptions`、`result`、
  `meta`、`disclaimer`。`--all` 时使用 `runs[]`。
- 免责声明出现在 `--help` 末尾、每次摘要末尾、JSON 的 `disclaimer` 字段（最后一个键）。

退出码：`0` 成功；`1` 运行失败；`2` 参数 / 输入校验错误（带 `field` / `code`）。

## 最早退休年龄扫描

- 对 `scanFrom..scanTo` 的每个候选年龄调用 `runMonteCarlo()`，同一 seed 下路径 `i` 的
  `finance:i` / `health:i` 子流与年龄无关，因此是共同随机数比较。
- 逐路径记录首次成功年龄，输出完整 `earliestAgeDistribution`；无可行年龄的路径进入
  `infeasible` 桶。`percentiles` 只在可行路径内计算，并注明 `basis: "feasible-paths"`；
  可行路径不足时不要单独引用 P50，必须同时看 `feasibleShare` / `infeasible.share`。
- 默认范围 `currentAge .. min(endAge-1, planRetireAge+20)`，步长 1 岁（从“现在就能退”开始扫，
  不把扫描下界当成最早年龄）；可用 `--scan-from/--scan-to/--scan-step` 调整，`--no-scan` 关闭。

## 可复现性

- 同 seed + 同输入 + 同实现，除 `generatedAt` 外输出一致；`--no-timestamp` 可做逐字节 diff。
- 核对 `result.pathFingerprint`（主结果）、`result.earliestRetireAge.scanFingerprint`（逐路径最早年龄）、
  以及每档 `budgetTiers[].pathFingerprint`。
- `pnpm golden` 以 10,000 路径、seed 20261208、`--no-timestamp` 重写
  `outputs/golden-results.json`，供回归与报告引用。

## 费率口径

- 输入 `returns.*.mean` 视为**名义年化费前**；`feeRate` 按月计提一次。
- 若输入的收益率来自基金页面展示的**计提后年化**（fund-daily / fund-analyzer 口径），
  必须把 `feeRate` 设为 `0`，**禁止二次扣费**。
- CLI 只引用输入值与引擎输出，不引入额外费率、不抓取实时净值、不联网。

## 允许依赖

- `src/sim/index.ts`（公开入口；通过 Node 原生 TS 类型擦除 + 扩展名 resolver 直接加载）。
- 运行环境 Node ≥ 22.18（需要默认开启的 TS 类型擦除与 `node:module` 的 `registerHooks`；
  本机实测 v26.13），不需要额外构建 CLI。
- Node 标准库 `node:module` / `node:fs/promises` / `node:path` / `node:url`。
- 禁止 import `src/sim/` 内部文件，禁止依赖 UI、后端、网络或数据库。

## PWA 构建辅助

- `build-sw.mjs` 在 `vite build` 之后读取 `dist/` 产物，生成 `dist/sw.js`：
  预缓存 `index.html`、manifest、图标和全部哈希化 JS/CSS，离线刷新可直接打开。
- 只读写本地 `dist/`，不访问网络；`pnpm build` 会自动调用。

## 运行时间

10,000 路径 × 3 预算档 + 2,000 路径 × 约 36 个候选年龄的完整基准场景约 1–2 分钟；
`--no-scan` / `--no-tiers` / 较小 `--paths` 可用于快速检查。扫描路径数独立于主结果路径数，
报告中必须同时注明两者。

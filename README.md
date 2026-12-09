# 退休人生模拟器（Retire Sim）

**教育性模拟，不构成投资建议。** 本工具不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机浏览器 / 本地文件中。

一个本地优先、可玩的退休模拟器：输入年龄、资产、收支、收益与通胀假设，回答「最早什么时候能退休、退休后钱够不够、能过什么样的生活、健康允许自由活动多少年」。

## 线上地址

- 站点：https://mizy.github.io/mz-retire-sim/
- 源码：https://github.com/mizy/mz-retire-sim

## 当前进度

- ✅ 工程骨架：Vite + TypeScript（pnpm，2 空格缩进），GitHub 仓库 + Pages 发布
- ✅ 纯函数模拟引擎 `src/sim/`：月步长逐年推演、三资产桶、通胀、费率、社保养老金、大事件、提取策略 guardrails、可注入 seeded RNG
- ✅ 蒙特卡洛（默认 10,000 路径 / seed=20261208，成功率、P10/P50/P90、耗尽年龄分布、逐路径指纹）
- ✅ 健康维度（健康寿命、自由年数、失能/长期照护概率、照护年数、医疗通胀）
- ✅ CLI：`scripts/simulate.mjs` + `scenarios/` 三个 golden 场景（保守/基准/乐观），
  输出人读摘要与可复现 JSON；最早退休年龄扫描使用共同随机数
- ✅ Web UI：滑块 + 数字联动输入、KPI / 最早退休年龄分布 / P10–P50–P90 曲线 /
  三档预算 / 逐年表 / 健康卡、最多 3 情景并排对比、JSON / PNG 导出
- ✅ PWA：manifest、离线 Service Worker、本地 `localStorage`、可安装到桌面
- ✅ Playwright E2E 与产品验收：7 个测试文件 / 56 个用例全绿（含真实 Chrome 桌面、
  移动、对比、导出、离线）；验收报告与截图见 `outputs/retire-sim-report.md`

## 命令

```bash
pnpm install          # 安装依赖（生成/使用 pnpm-lock.yaml）
pnpm dev              # 本地开发服务器
pnpm build            # 类型检查 + 生产构建 + 生成 PWA Service Worker
pnpm preview          # 预览构建产物
pnpm test             # vitest 全量（引擎解析解 / 蒙特卡洛 / CLI 冒烟 / Playwright）
pnpm test:e2e         # 只跑 Playwright E2E（会先 vite build + build-sw，再 preview）
pnpm typecheck        # 仅类型检查
pnpm retire-sim --preset base   # CLI：人读摘要（默认 10,000 路径 / seed=20261208）
pnpm retire-sim --preset base --format json   # 纯 JSON（可接 jq）
pnpm golden           # 三个 golden 场景 → outputs/golden-results.json
```

> 引擎与 CLI/UI 的边界：UI 只通过 `src/sim/index.ts`（或规格约定的 `src/engine/index.ts` 转发入口）调用，不复制引擎公式。

## 自动化测试

```bash
pnpm test          # 全部测试（Vitest 7 个文件 / 56 个用例；含 Playwright，约 75s）
pnpm test:e2e      # 只跑 Playwright E2E（独立脚本，约 75s）
pnpm vitest run src/sim/analytic.test.ts   # 只跑引擎解析解 / 边界
pnpm vitest run tests/cli.test.ts          # 只跑 CLI 冒烟
```

- **引擎单测**（`src/sim/analytic.test.ts`）：零收益 / 零通胀解析解与耗尽年份、精确归零边界、
  guardrails 上下限与非法配置、健康寿命 [55,100] / 自由年数 / 照护年数截断、同 seed 复现
  （`pathFingerprint` / `scanFingerprint`）、蒙特卡洛收敛到已知 50% 成功率（4σ 容差）。
- **CLI 冒烟**（`tests/cli.test.ts`）：三个 golden 场景均可运行，JSON 结构与字段稳定；
  同 seed 两次输出逐字节一致；table 输出含标题、seed、指纹与免责声明。
- **Playwright**（`tests/e2e.test.ts` → `tests/e2e.run.mjs`）：改输入 → 结果更新、切换预设、
  导出 1200×820 PNG 卡片与 JSON、390×844 移动视口无横向溢出；截图与报告写到
  `outputs/screenshots/`（`desktop-results.png`、`compare-view.png`、`export-card.png`、
  `mobile-results.png`、`playwright-report.json`；规范命名的两张主截图与
  `desktop-1440x1000.png` / `mobile-390x844.png` 内容等价）。E2E 先执行
  `vite build` + `build-sw` 再 `vite preview`，
  跑的是生产产物；运行器单独执行：`node tests/e2e.run.mjs`。
- 运行 Playwright 需要本机 Chrome（默认
  `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`，可用 `CHROME_PATH` 覆盖）。
- 仓库当前未配置 lint 脚本；`pnpm typecheck`（含 `src/` 与 `tests/`）是静态检查入口。

## 目录

```
src/sim/      纯函数模拟引擎（唯一 owner；含 README 的四段协议）
src/engine/   规格 §3.4 约定入口的转发别名（无实现）
src/ui/       浏览器展示层：输入 / 结果 / 对比 / 导出 / Worker / PWA 注册
src/main.ts   UI 组合根：只调 src/engine 公开入口和 src/ui 公开函数
scripts/      CLI 与构建辅助（simulate.mjs、build-sw.mjs）
scenarios/    三个 golden 场景的固定 JSON（保守/基准/乐观）
outputs/      可复现的 golden 结果与后续验收报告
docs/         产品规格与方法论
```

## CLI 与 golden 场景

```bash
pnpm retire-sim --preset conservative   # 保守
pnpm retire-sim --preset base           # 基准（默认）
pnpm retire-sim --preset optimistic     # 乐观
pnpm retire-sim --input my-scenario.json --paths 20000 --seed 42
pnpm retire-sim --preset base --format json --out outputs/base.json
```

- 摘要包含：计划年龄成功率、95 岁终值 / 80 岁资产 P10/P50/P90、最早退休年龄逐路径
  P10/P50/P90 与分布、成功率-年龄曲线、耗尽年龄、自由年数、需照护年数、三档预算成功率。
- 默认 `seed = 20261208`、`paths = 10,000`；最早退休年龄扫描默认 `min(paths, 2,000)` 路径，
  三者都可用 `--seed` / `--paths` / `--scan-paths` 覆盖。
- 同 seed + 同输入 + 同实现，除 `generatedAt` 外输出一致；`--no-timestamp` 可逐字节 diff，
  并核对 `pathFingerprint` / `scanFingerprint`。
- 费率口径：`returns.*.mean` 为名义年化**费前**，`feeRate` 按月计提；若引用基金页面展示的
  **计提后年化**，把 `feeRate` 设为 `0`，**禁止二次扣费**（与 fund-daily / fund-analyzer 一致）。
- 详细参数、输出字段与边界见 `scripts/README.md`；场景参数见 `scenarios/README.md`。

## Web UI 与 PWA

```bash
pnpm dev       # 开发服务器（不注册 Service Worker）
pnpm build     # 类型检查 + 构建 + 生成 dist/sw.js
pnpm preview   # 预览生产构建，可验证离线与安装
```

- 输入面板所有数值都同时提供滑块与数字框，失焦夹紧到 spec §5.2 区间；预设一键载入
  保守 / 基准 / 乐观。当前主场景使用 `seed=20261208`、10,000 路径，最早退休年龄扫描
  2,000 路径，与 CLI golden 同一口径；对比视图为保持交互流畅使用较小路径预算。
- 结果面板只展示引擎输出：P10 悲观、P50 中位、P90 乐观，金额可切换今日购买力 / 名义值；
  逐年表的实际值由引擎 `real*` 字段提供，UI 不复制通胀公式。
- 对比默认「保守 vs 基准」，可加入当前自定义情景，最多 3 个；导出 JSON 含
  `schema`、`seed`、`engineVersion`、`disclaimer`，可再次导入复算；PNG 卡片宽 1200px。
- 生产构建注册同源 Service Worker，预缓存应用壳和全部哈希资源；断网刷新仍可打开。
  所有输入与情景只写本机 `localStorage`，无账号、无云同步、无外部请求。

## 口径摘要

- **时间轴**：当前年龄 → 预期寿命（默认 95），月步长、年度聚合。
- **资产**：按 spec §3.2 固定为现金（cash / 货基）、固收（bond）、权益（equity）三桶；节点任务里的「现金/基金/其他」是同一划分的口语表述，以 spec 为准。新增资金与提取按初始配置比例摊分。
- **收益**：`r_m = mean / 12 + vol / √12 × z`；确定性模式 `z = 0`，蒙特卡洛模式注入 seeded RNG。
- **费率**：按月初总资产计提 `feeRate / 12`。引擎把输入的收益率视为**费前**口径；若输入的是页面展示的「计提后年化」，请把 `feeRate` 设为 0，**禁止二次扣费**（与 fund-daily / fund-analyzer 口径一致）。
- **通胀**：月化 `(1 + inflation)^(1/12) − 1`，作用于收入/支出/储蓄与养老金指数化。
- **养老金**：`indexation = 0` 不随通胀调整，`1` 完全随通胀调整。
- **大事件**：在指定年龄的年初一次性计入（负数为支出），金额按事件当年的名义金额计。
- **提取策略**：固定实际支出目标 + guardrails（提取率偏离初始水平时增减实际支出）；与 4% 规则的区别见 `docs/methodology.md` 与 `src/sim/guardrails.ts`。
- **蒙特卡洛**：默认 10,000 条路径、seed=20261208；财务流与健康流使用独立子流，同一 seed 逐路径可复现，不使用 `Math.random`。
- **健康**：健康寿命截断 [55,100]，`freeYears = max(0, 健康寿命 − 退休年龄)`；终身照护概率默认 45%，照护成本按 4.5% 医疗通胀放大。

## 已知简化（MVP）

- 三资产桶独立抽样（不建模相关性）。
- 不做资产配置漂移再平衡；新增资金/提取按初始比例摊分。
- 负资产不再产生投资收益，避免债务复利放大缺口。
- 税费只以简化税率作用于退休期净提取；不建模房产、年金险、公积金。
- 健康维度是两个正态 + 一个伯努利抽样，不建模年龄别失能率、配偶照护或照护保险。

详细公式、假设与局限见 `docs/methodology.md` 与 `docs/product-spec.md`。

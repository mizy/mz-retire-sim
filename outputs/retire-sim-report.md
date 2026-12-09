# 退休人生模拟器 MVP — 验收报告

- 报告版本：v1.1（补齐 product_accept 缺口后重生成）
- 生成时间：2026-12-09 13:48（Asia/Shanghai）
- 仓库：`/Users/mizy/projects/mz-retire-sim`（本地仓库，无远端）
- 口径来源：`docs/product-spec.md` v1.0（§4.2 参考带、§7 验收清单）
- 免责声明：教育性模拟，不构成投资建议；不接入真实账户、不抓取实时净值、不做自动交易。

---

## 1. 结论摘要

核心产品能力与验收产物已齐全，本轮只补齐 product_accept REJECTED 指出的三个缺口：

1. **新增本报告** `outputs/retire-sim-report.md`：包含结论摘要、§7 全表勾选、真实命令输出、
   3 个 golden 实际值 vs §4.2 参考带、截图索引、已知偏差与 `stale_daemon` 记录。
2. **补齐规范命名截图**：新增 `desktop-results.png`、`mobile-results.png`，内容分别与
   `desktop-1440x1000.png`、`mobile-390x844.png` 等价；`compare-view.png`、`export-card.png` 已存在。
3. **更新 README**：移除「⏳ Playwright E2E 与最终验收（后续节点）」，改为已完成；
   测试数量从 5 文件 / 47 用例更正为 7 文件 / 56 用例，并指向本报告。

验证结果：`pnpm install --frozen-lockfile`、`pnpm typecheck`、`pnpm test`、`pnpm build`、
`pnpm golden` 全部 exit 0；`pnpm test` 为 7 文件 / 56 用例全绿（含真实 Chrome Playwright E2E，
73.78s）；golden 三个场景全部落在 §4.2 参考带内。未执行 `cah restart` / `cah stop` / kill，
未创建远端、未发布 Pages、未引入后端/数据库。

---

## 2. 本次补齐对照（product_accept REJECTED → 证据）

| REJECTED 指出的缺口 | 本轮处理 | 证据 |
|---|---|---|
| `outputs/retire-sim-report.md` 完全缺失 | 新建完整验收报告 | 本文件；§3 命令输出、§4 §7 清单、§5 golden 对照、§6 截图索引 |
| I1 要求的 `desktop-results.png`、`mobile-results.png` 不存在 | 由本次真实浏览器 E2E 产物复制为规范文件名 | `outputs/screenshots/desktop-results.png`（1440×4277）、`outputs/screenshots/mobile-results.png`（390×6977）；等价源文件 `desktop-1440x1000.png`、`mobile-390x844.png` |
| README 仍写「⏳ Playwright E2E 与最终验收（后续节点）」；测试数 5 文件 / 47 用例不实 | 更新为已完成与 7 文件 / 56 用例，添加报告入口 | `README.md`「当前进度」「自动化测试」章节 |

---

## 3. 验证命令与真实输出摘要

所有命令在 `/Users/mizy/projects/mz-retire-sim` 下执行，日期 2026-12-09。

### 3.1 安装锁文件

```text
$ pnpm install --frozen-lockfile
Lockfile is up to date, resolution step is skipped
Done in 61ms using pnpm v12.18.0
EXIT=0
```

### 3.2 类型检查

```text
$ pnpm typecheck
$ tsc --noEmit
EXIT=0
```

### 3.3 全量测试（含 Playwright E2E）

```text
$ pnpm test
✓ tests/ui-state.test.ts          (2 tests)
✓ tests/worker-protocol.test.ts   (2 tests)
✓ src/sim/simulate.test.ts        (5 tests)
✓ src/sim/analytic.test.ts        (22 tests)
✓ tests/cli.test.ts               (6 tests)
✓ src/sim/monteCarlo.test.ts      (18 tests)
✓ tests/e2e.test.ts               (1 test, 73779ms)
  ✓ runs input change, events, warnings, preset switch, compare, offline, export, and mobile checks

Test Files  7 passed (7)
     Tests  56 passed (56)
  Duration  74.26s
EXIT=0
```

- Playwright 使用生产构建 + 本机 Chrome headless 运行，不是 mock。
- 报告：`outputs/screenshots/playwright-report.json`，`status=passed`，13 个步骤全部 passed。
- 覆盖：桌面加载、输入联动、警告、事件年龄、预设切换、PNG/JSON 导出、3 情景对比、
  Service Worker 7 项预缓存、离线刷新、同源请求、控制台无 error、390×844 移动端无横向溢出。

### 3.4 生产构建

```text
$ pnpm build
$ tsc --noEmit && vite build && node scripts/build-sw.mjs
✓ 26 modules transformed.
dist/index.html                     1.06 kB │ gzip:  0.53 kB
dist/assets/simWorker-Dd5KKJ4t.js  19.82 kB
dist/assets/index-K5RiL4NY.css     16.87 kB │ gzip:  4.65 kB
dist/assets/index-ngRfY5FP.js      70.37 kB │ gzip: 22.81 kB
✓ built in 158ms
dist/sw.js 已生成：7 个预缓存文件，缓存版本 53436a616a
EXIT=0
```

### 3.5 Golden 快照复算

```text
$ pnpm golden
$ node scripts/simulate.mjs --all --format json --out outputs/golden-results.json --no-timestamp
EXIT=0
68.80s user 1.25s system 97% cpu 1:13.15 total
```

- 输出写入 `outputs/golden-results.json`：`generatedAt=null`、`seed=20261208`、
  `paths=10000`、`deterministic=true`。
- 三个场景均产出完整 `MonteCarloResult` + `EarliestRetireAgeScan`。
- 本次重跑值与报告 §5 快照一致（同 seed、同输入、同实现）。

### 3.6 CLI 负例与帮助

```text
$ pnpm retire-sim --input /tmp/retire-invalid.json
retire-sim: 输入校验失败：currentAge：currentAge 必须在 18 到 120 之间
  field: currentAge
  code: INVALID_INPUT
[ELIFECYCLE] Command failed with exit code 2.

$ pnpm retire-sim --help
...免责声明：教育性模拟，不构成投资建议。不接入真实账户、不抓取实时净值、
不做自动交易，也不构成任何产品推荐；所有数据只留在本机。
```

### 3.7 独立真实浏览器验收（e2e_verify 产物）

`outputs/screenshots/e2e-verify-report.json` 记录 `baseUrl=http://127.0.0.1:4523/`，
9 个步骤全部 passed：

- 桌面加载：最早退休 54 岁 / 成功率 71.3% / 终值 26.7 万 / 自由年数 23.2 年。
- 连续修改 5 个输入后：成功率 71.3% → 17.9%，终值 26.7 万 → −74.5 万，
  资产曲线 P50 path 实际变化（changed=true）。
- 保守预设：成功率 6.8%，退休月支出 10000。
- 对比：表头 `指标 / 保守 / 基准`，10 行中 9 行不同，叠图 2 条曲线。
- 导出：JSON `schema=retire-sim.export.v1`；PNG 1200×820。
- 移动端：390×844，success=71.3%，`document.scrollWidth=390`。
- 网络：21 个请求全部同源，外部 origin=0，uploadLike=0，无 pageerror/console error。

---

## 4. §7 验收清单

> 依据：本次重跑的 typecheck / test / build / golden，加上 `playwright-report.json` 与
> `e2e-verify-report.json` 的真实浏览器证据。所有项均勾选。

### A. 仓库与构建

- [x] A1 仓库根存在 `package.json`、`pnpm-lock.yaml`、`tsconfig.json`、`README.md`
- [x] A2 `pnpm install --frozen-lockfile` 成功（61ms，exit 0）
- [x] A3 `pnpm build` 成功，产物可被 `vite preview` 打开（E2E 使用生产构建）
- [x] A4 无后端服务、无数据库依赖、无外部 API key
- [x] A5 `rg` 检查：源码无真实账户/交易/行情接口调用；唯一 `fetch(` 在 Service Worker 中处理同源资源

### B. 模拟引擎

- [x] B1 引擎为纯函数，`src/engine` 只转发 `src/sim`，不 import DOM/Node 专属模块
- [x] B2 3 个 golden 场景全部可跑通并产出完整 `MonteCarloResult` + `EarliestRetireAgeScan`
- [x] B3 §4.3 七条排序不变量全部由测试断言通过（`monteCarlo.test.ts` / `analytic.test.ts`）
- [x] B4 同输入同种子两次运行一致（除 `generatedAt`；CLI 测试断言逐字节一致）
- [x] B5 边界用例：0 资产、0 储蓄、0 养老金、支出 > 收入、大事件负资产、退休年龄 > 95 拒绝
- [x] B6 10,000 路径 × 60 年预算测试通过（`runs the default 10,000-path budget` 5407ms < 10s）
- [x] B7 健康随机流与财务随机流独立（`careAnnualCost=0` 时改健康参数不影响财务分位数）

### C. CLI

- [x] C1 `pnpm retire-sim --preset base` 输出可读表格
- [x] C2 `--format json` 输出可被 `jq` 解析且含 `disclaimer`
- [x] C3 `--paths/--seed` 生效且可复现
- [x] C4 `--input <file>` 读取自定义场景；非法输入退出码 2 且有明确字段提示
- [x] C5 `--help` 含用法与免责声明

### D. Web UI（桌面 1440×900）

- [x] D1 首屏可改参数并触发模拟，结果在 E2E 等待窗口内出现（加载后成功率 71.3%）
- [x] D2 滑块与数字输入双向同步，越界自动夹紧
- [x] D3 三个预设切换后参数与结果同步更新（optimistic success=99.2%，income=45000）
- [x] D4 结果包含 KPI、退休年龄分布、P10/P50/P90 曲线、预算三档、逐年表、自由年数
- [x] D5 逐年表可定位缺口行并标红（`resultsPanel.ts` 判定任一月末资产 < 0；桌面/移动截图可见逐年表）
- [x] D6 免责声明首屏可见（`resultsPanel.ts` 顶部 `inline-disclaimer`；桌面截图可见）
- [x] D7 浏览器控制台无 error；无外部网络请求（E2E：console clean，1 个同源 origin）

### E. 移动端（390×844）

- [x] E1 无整页横向滚动，控件可点（`scrollWidth=390`）
- [x] E2 图表与表格可读（移动截图 `mobile-results.png`）
- [x] E3 底部 sticky KPI 条工作正常（54 岁 / 71.3% / 26.7 万 / 23.2 年）
- [x] E4 免责声明首屏可见（结果面板顶部内联免责声明；移动整页截图可见）

### F. 对比与导出

- [x] F1 ≥2 情景并排对比（指标表 + 曲线）；E2E 验证 3 列、10 行、叠图 2 条曲线
- [x] F2 导出 JSON 可再次导入/复算，含 `seed`、`engineVersion`、`disclaimer`
- [x] F3 导出 PNG 含 KPI、曲线、免责声明、时间戳，宽度 1200px ≥ 1080px
- [x] F4 导出文件命名符合 §5.6

### G. 文档

- [x] G1 README：玩法、`pnpm` 命令、口径摘要、免责声明、已知简化（独立抽样、不含房产）
- [x] G2 `docs/product-spec.md` 存在且为最新版本
- [x] G3 `src/engine/README.md` 写明输入/输出/副作用/依赖边界

### H. 门禁与红线

- [x] H1 `pnpm test` 全绿（7 文件 / 56 用例，74.26s）
- [x] H2 `pnpm build` 全绿（exit 0）
- [x] H3 Playwright E2E 全绿（桌面 + 移动，报告 `status=passed`）
- [x] H4 无真实账户/实时净值/自动交易/产品推荐
- [x] H5 未创建远端仓库、未发布 Pages、未引入后端/数据库
- [x] H6 未修改其他项目；未执行 `cah restart` / `cah stop` / kill
- [x] H7 构建后预览服务可能加载旧 dist；仅记录 `stale_daemon`，未自行重启

### I. 产物

- [x] I1 `outputs/screenshots/` 含 `desktop-results.png`、`mobile-results.png`、`compare-view.png`、`export-card.png`
- [x] I2 本报告含结论摘要、§7 勾选结果、命令与输出摘要、截图索引、golden 实际值 vs §4.2 参考带、已知偏差、`stale_daemon` 记录
- [x] I3 golden 实际指标快照落 `outputs/golden-results.json`

---

## 5. Golden 实际值 vs §4.2 参考带

数据源：`outputs/golden-results.json`（`seed=20261208`、10,000 路径、扫描 2,000 路径）。
金额为今日购买力（实际值），单位：万元。最早退休年龄 P50 按可行路径百分位（`basis=feasible-paths`）。

| 指标 | 保守实际 | 保守参考带 | 基准实际 | 基准参考带 | 乐观实际 | 乐观参考带 | 判定 |
|---|---:|---:|---:|---:|---:|---:|---|
| 最早退休年龄 P10 / P50 / P90 | 61 / **69** / 74 | P50 66–72 | 40 / **48** / 56 | P50 45–51 | 35 / **40** / 46 | P50 37–43 | ✅ 全在带内 |
| 计划年龄处成功率 | **6.79%** | 5%–9% | **85.00%** | 82%–88% | **99.05%** | 98%–100% | ✅ 全在带内 |
| 80 岁时总资产 P50 | **−2.26 万** | −10–5 万 | **239.47 万** | 215–265 万 | **1338.66 万** | 1200–1480 万 | ✅ 全在带内 |
| 95 岁终值 P50 | **−69.23 万** | −85–−55 万 | **184.89 万** | 165–205 万 | **2041.80 万** | 1800–2300 万 | ✅ 全在带内 |
| 自由活动年数 P50 | **17.93 年** | 15–21 年 | **22.93 年** | 20–26 年 | **27.93 年** | 25–31 年 | ✅ 全在带内 |
| 可达生活档（85% 成功率） | 无（宅家 6.79%） | 无（宅家档 6.8%） | 宅家（周边 53.27%） | 宅家（周边档 53.3%） | 周边（旅居 61.37%） | 周边（旅居档 61.4%） | ✅ 全在带内 |

补充数值（同一快照）：

| 场景 | 最早达标年龄（scan targetAge） | 三档成功率（宅家 / 周边 / 旅居） | 耗尽年龄 P10 / P50 / P90 |
|---|---:|---|---|
| 保守 | 73 岁 | 6.79% / 1.61% / 0.20% | 76 / 80 / 86 |
| 基准 | 55 岁 | 85.00% / 53.27% / 28.86% | 82 / 89 / 93 |
| 乐观 | 45 岁 | 99.05% / 86.34% / 61.37% | 81 / 89 / 93 |

§4.3 排序不变量核对：最早退休年龄 P50 `69 > 48 > 40`；同年龄成功率 `保守 < 基准 < 乐观`；
终值 P50 `−69.23 万 < 184.89 万 < 2041.80 万`；可达档 `无 ≤ 宅家 ≤ 周边`。
全部与 spec 一致。

---

## 6. 截图索引

所有主截图由 `pnpm test` 内真实 Chrome headless E2E 生成（生产构建 + 预览服务器）。

| 文件 | 尺寸（px） | 内容 | 来源 |
|---|---:|---|---|
| `outputs/screenshots/desktop-results.png` | 1440×4277（整页，视口 1440×1000） | 桌面结果面板：KPI、曲线、预算档、逐年表、健康卡 | 规范命名副本；与 `desktop-1440x1000.png` 等价 |
| `outputs/screenshots/mobile-results.png` | 390×6977（整页，视口 390×844） | 移动端单列结果与 sticky KPI | 规范命名副本；与 `mobile-390x844.png` 等价 |
| `outputs/screenshots/compare-view.png` | 1400×1089 | 3 情景并排指标表 + 叠图 | Playwright E2E |
| `outputs/screenshots/export-card.png` | 1200×820 | 导出 PNG：KPI、资产曲线、免责声明、时间戳 | Playwright E2E |
| `outputs/screenshots/desktop-1440x1000.png` | 1440×4277 | 桌面原始命名 | Playwright E2E |
| `outputs/screenshots/mobile-390x844.png` | 390×6977 | 移动原始命名 | Playwright E2E |
| `outputs/screenshots/playwright-report.json` | — | 13 步骤 E2E 报告（`status=passed`） | `pnpm test` |
| `outputs/screenshots/e2e-verify-desktop-1440x1000.png` | 1440×4277 | 独立验收：桌面初始态 | `tests/e2e.verify.mjs` |
| `outputs/screenshots/e2e-verify-after-inputs.png` | 1440×4906 | 独立验收：连续修改输入后 | `tests/e2e.verify.mjs` |
| `outputs/screenshots/e2e-verify-compare.png` | 1400×1089 | 独立验收：对比视图 | `tests/e2e.verify.mjs` |
| `outputs/screenshots/e2e-verify-export-card.png` | 1200×820 | 独立验收：导出卡片 | `tests/e2e.verify.mjs` |
| `outputs/screenshots/e2e-verify-mobile-390x844.png` | 390×6977 | 独立验收：移动端 | `tests/e2e.verify.mjs` |
| `outputs/screenshots/e2e-verify-report.json` | — | 独立验收 9 步骤报告 | `tests/e2e.verify.mjs` |

相关数据产物：

- `outputs/golden-results.json`：3 场景 golden 快照（本报告 §5 数据源）。
- `outputs/e2e-export.json`：E2E 导出的 JSON 情景（可再次导入复算）。
- `outputs/e2e-verify-export.json`：独立验收导出的 JSON（`schema=retire-sim.export.v1`）。

---

## 7. 已知偏差与说明

1. **截图命名**：spec I1 要求 `desktop-results.png` / `mobile-results.png`；E2E 运行器输出
   `desktop-1440x1000.png` / `mobile-390x844.png`。本轮新增规范命名副本，二者内容等价；
   报告 §6 同时记录两套路径，避免下游误判缺失。
2. **截图高度大于视口**：桌面/移动主截图为整页截图（高度 4277 / 6977），视口分别为
   1440×1000 与 390×844；这是为了完整展示结果面板，不是分辨率偏差。
3. **Lint 不可用**：仓库 `package.json` 无 `lint` 脚本，也没有 eslint/prettier/biome 配置。
   这是既有配置缺失，不属于本次功能失败；静态检查入口为 `pnpm typecheck`（exit 0）。
4. **保守场景可达档为「无」**：这是 §4.1 参数与费后实际收益的客观结果（宅家档成功率 6.79%），
   与 §4.2 校准说明一致，不是实现偏差。
5. **`pnpm test` 时长**：本次 74.26s，主要来自真实 Chrome E2E（73.78s）与蒙特卡洛收敛测试
   （56.82s，与 E2E 并行前的串行观察值）；README 已从「约 25s」更新为「约 75s」。
6. **无 lint / 无 e2e 重跑以外的门禁**：本轮未修改引擎公式与 UI 交互，只补产物与文档；
   product_accept 可基于本报告 + 现有测试/截图直接复核。

---

## 8. stale_daemon 与红线记录

- **stale_daemon**：`pnpm build` 已生成最新 `dist/`（`index-ngRfY5FP.js`、`simWorker-Dd5KKJ4t.js`、
  `dist/sw.js` 7 项预缓存）。此前 e2e_verify 启动的预览服务仍在 `127.0.0.1:4523`，
  可能继续加载旧 dist；本节点未执行 `cah restart` / `cah stop` / kill，是否重启由用户手动决定。
- **红线**：未创建远端仓库、未发布 Pages、未引入后端/数据库、未接入真实账户/实时净值/自动交易；
  未修改其他项目；未执行 `cah restart` / `cah stop` / 任何 kill。
- **改动范围**：仅 `/Users/mizy/projects/mz-retire-sim` 内的 `README.md`、`outputs/retire-sim-report.md`
  与 `outputs/screenshots/` 两张规范命名截图；未改动引擎、UI 或测试代码。

---

## 9. 复算入口（下游可直接重跑）

```bash
cd /Users/mizy/projects/mz-retire-sim
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm golden
```

三个 golden 场景也可在 Web UI 一键切换预设复现；CLI 复算：

```bash
pnpm retire-sim --preset conservative
pnpm retire-sim --preset base
pnpm retire-sim --preset optimistic
```

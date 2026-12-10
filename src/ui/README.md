# src/ui — “详细数据”Web UI 与 PWA 边界

浏览器端展示层，现作为 `?view=data` 的“详细数据”入口保留；默认入口是 `src/game/` 的像素游戏。
公开入口是 `src/ui/index.ts`（组合根 `src/legacyMain.ts` 只从这里 import）。
只把 `src/sim/` 的公开结果投影成输入面板、结果、对比和导出卡片；不复制引擎公式，
不写回引擎状态，不访问网络或真实账户。

## 输入

- 用户交互：输入面板的滑块 / 数字 / 预设 / 导入 JSON / 名义值开关。
- 引擎公开入口 `../engine`（转发到 `src/sim/index.ts`）的 `SimInput`、`runMonteCarlo()`、
  `scanEarliestRetireAge()`、`simulate()` 及其返回类型。
- `localStorage` 中的 `retire-sim.ui.v1`：上次输入、预设、名义值开关和对比情景。

## 输出

- DOM：单页输入面板、结果面板（KPI、最早退休年龄分布、资产 P10/P50/P90 曲线、
  三档退休预算、逐年表、健康与自由年数）、最多 3 个情景的对比、导出区。
- Web Worker 协议（`workerProtocol.ts`）：`progress` / `main` / `tiers` / `scan` /
  `compareScenario` / `done` / `error`。对比模式下每个情景各自使用其
  `mc.seed` 与 `targetSuccessRate`；路径数仍由 UI 的交互预算统一限制。
- 用户主动触发的下载：`retire-sim-<scenario>-<yyyyMMdd-HHmm>.json` 与同名 `.png`
  （1200×820 canvas，含 KPI、曲线、免责声明、时间戳和引擎版本）。
- 失败语义：输入校验错误显示在结果状态条；Worker / 计算失败显示错误横幅，不自动重试。

## 副作用

- 读写浏览器 `localStorage`（仅本机）；修改 DOM；启动 / 终止本页创建的 Web Worker。
- 用户点击导出时创建本地 Blob 下载；不做任何上传。
- 生产构建注册同源 Service Worker，缓存应用壳供离线打开。

## 允许依赖

- `../engine`（公开入口）及其公开类型。
- 浏览器标准 API：DOM、Canvas 2D、Web Worker、localStorage、Service Worker。
- 禁止 import `src/sim/` 内部文件、CLI、Node API 或外部网络服务。

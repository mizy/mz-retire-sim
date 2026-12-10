# 退休人生 · 像素小镇（Retire Sim）

**教育性模拟，不构成投资建议。** 本工具不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机浏览器 / 本地文件中。

一个可玩的 2D 像素退休人生游戏：你操控一位退休老人，在梧桐里小区生活——回家做饭、去公园锻炼、到菜市场买菜打工、去医院看病、坐车旅行。钱、健康、心情和每一次选择一起决定这段退休生活能过成什么样、能撑多久。

- 线上站点：https://mizy.github.io/mz-retire-sim/
- 源码：https://github.com/mizy/mz-retire-sim

## 现在就玩

```bash
pnpm install
pnpm dev        # 打开终端提示的本地地址
```

默认入口就是像素游戏；旧版滑块 + 图表 + 导出的“详细数据”界面保留在
`?view=data`（游戏右上角也有入口）。

## 怎么玩

### 开局

- 退休年龄 55–70 岁（默认 60）。
- 初始资产 30 万–800 万；快捷档 50 万 / 200 万 / 500 万。
- 每月养老金 1,000–10,000 元（默认 3,500，60 岁起领）。
- 是否有房：有房时基础月支出少 2,500 元。
- 生活档按资产自动选择：朴素 / 舒适 / 体面；资产不足时高生活档锁定。

### 操作

| 平台 | 移动 | 交互 |
|---|---|---|
| 键盘 | `WASD` 或方向键 | 靠近图钉按 `E` / 空格 / 回车 |
| 鼠标 | 点画布不移动 | 靠近目标时点击画布 |
| 手机 | 左下虚拟摇杆 | 右下“互动”按钮 |

- 相机跟随角色，地图边界 / 水面 / 建筑 / 树木有碰撞。
- 家门口按 `E` 进屋；屋内门口按 `E` 出门，场景真的切换。
- 右上角可切 `1x / 4x / 12x` 时间速度；默认 1 游戏日约 9 秒。
- 底部“生活档”随时切换，HUD 会立刻重算“按当前花法还能撑多少年”。

### 行动与取舍

| 行动 | 地点 | 影响 |
|---|---|---|
| 做饭吃饭 | 家·厨房 | −70 元，健康 +1，心情 +3 |
| 休息 | 家·床/电视 | 健康 +3，心情 +2，耗时 0.6 天 |
| 锻炼 | 公园 | 健康 +5，心情 +2 |
| 下棋/社交 | 公园 / 家·电话 | −180 元，心情 +8 |
| 买菜 | 菜市场 | −120 元，健康 +1，心情 +2 |
| 看病 | 社区医院 | 随年龄变贵，健康 +10 |
| 打零工 | 菜市场 | +1,200 元，健康 −4，心情 −3 |
| 旅行 | 车站 | −2,800/5,000/9,000 元（按生活档），心情 +18，需资产 ≥ 80 万 |

每 30 游戏日自动月度结算：养老金入账、生活支出扣除、资产按带波动的收益率变化，
并计入一般通胀、医疗通胀和照护成本。行动消耗时间，时间又会推动下一次结算。

### 随机事件与结局

- 每月结算后可能触发老友邀约、孙辈来访、市场大跌、突然生病、旅行机会、保健品推销、社区体检等事件，
  每个事件两个选择，立即改变钱/健康/心情。
- 结局：钱提前耗尽（按年龄给出不同描述）、健康崩溃、或活到 95 岁寿命终点。
- 结算卡展示寿命、资产峰值/谷底、平均心情、结算月数、旅行/行动次数和一句话人生总结；
  “再来一局”回到开局面板。

## 复用了哪些引擎能力

游戏层 `src/game/` 只通过 `src/sim/index.ts` 的公开入口调用引擎，不复制财务公式：

- `simulate()`：月度结算。每月对“当前资产 + 当前生活档”做一年期退休推演，取年度分项 ÷ 12 入账。
- `runMonteCarlo()`：HUD 的“按当前花法中位剩余年限 + 95 岁前不破产概率”（200 条路径）。
- `sampleHealthPath()`：开局抽样健康寿命、是否需要照护、照护年数；照护成本由引擎计入。
- `createSeededRng()`：月度市场冲击与随机事件的可复现随机源。
- `DEFAULT_HEALTH`：照护成本与医疗通胀的默认口径。

生活档直接映射到引擎 `SpendTier`：朴素 = `home`（1.0x）、舒适 = `nearby`（1.4x）、
体面 = `travel`（2.0x）。收益率、通胀、费率、养老金指数化、guardrails 全部由引擎持有。
完整映射、月度结算口径、剩余年限定义与难度校准见
[`docs/game-design.md`](docs/game-design.md)。

## 技术选择

**自写 Canvas 2D 渲染器，没有引入 Phaser。**

理由：

- 仓库已有 Vite + TypeScript + PWA，游戏只需 tile 地图、相机、碰撞、像素角色和 DOM HUD；
  自写渲染器约 56 KB JS（gzip 19 KB），比 Phaser 更小、更稳定，构建链不需要新增依赖。
- 离线 PWA 已有 Service Worker 预缓存；自写渲染器不引入额外运行时资源请求。
- 手机端用 DOM 虚拟摇杆 + Pointer Events，Canvas `touch-action: none`，不需要额外插件。
- 地图使用 Kenney CC0 tile 预渲染成 PNG，运行时按相机裁剪绘制，`image-rendering: pixelated` 保持像素感。

## 目录

```
src/sim/       纯函数退休仿真引擎（唯一财务公式 owner；含 README 四段协议）
src/engine/    规格 §3.4 约定入口的转发别名（无实现）
src/game/      2D 像素游戏层（地图/渲染/输入/行动/事件/UI；见 src/game/README.md）
src/ui/        旧版滑块 + 图表 + 导出 UI（保留为“详细数据”入口）
src/main.ts    站点组合根：默认挂载游戏，?view=data 时挂载旧 UI
src/legacyMain.ts  旧 UI 的组合根实现
scripts/       CLI 与构建辅助（simulate.mjs、build-sw.mjs）
scenarios/     三个 golden 场景的固定 JSON（保守/基准/乐观）
outputs/       golden 结果、验收截图与报告
docs/          产品规格、方法论、游戏设计映射
```

## 命令

```bash
pnpm dev              # 开发服务器（默认像素游戏）
pnpm build            # 类型检查 + 生产构建 + 生成 PWA Service Worker
pnpm preview          # 预览生产构建
pnpm typecheck        # 仅类型检查
pnpm test             # Vitest 全量（引擎 / 蒙特卡洛 / CLI / 旧 UI Playwright，56 用例）
pnpm test:e2e         # 只跑旧 UI Playwright E2E
pnpm game:smoke       # 像素游戏 Playwright smoke（真实 Chrome + preview，截图落 outputs/game/）
pnpm retire-sim --preset base   # 保留的 CLI：人读摘要
pnpm retire-sim --preset base --format json   # 纯 JSON
pnpm golden           # 三个 golden 场景 → outputs/golden-results.json
```

- `pnpm test` 仍跑旧 UI 的完整 E2E；运行器通过 `?view=data` 进入详细数据页。
- `pnpm game:smoke` 会先构建，再启动 preview，验证：页面加载、地图/角色可见、键盘移动、
  时间推进与月度结算、进屋/出屋、随机事件、结算卡、移动端 390×844 无横向溢出，
  并存桌面/移动/事件/结算卡截图。
- 运行 Playwright 需要本机 Chrome（默认 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`，
  可用 `CHROME_PATH` 覆盖）。

## 素材与许可证

- 地图 tile：**Kenney Roguelike/RPG pack**，作者 Kenney Vleugels，CC0 1.0，
  来源 https://opengameart.org/content/roguelikerpg-pack-1700-tiles ，下载日期 2026-12-09。
- 像素字体：**Fusion Pixel Font 12px monospaced zh_hans**，作者 TakWolf 与贡献者，OFL-1.1，
  来源 https://github.com/TakWolf/fusion-pixel-font ，下载日期 2026-12-09。
- 角色、UI、图钉、摇杆等由代码程序化绘制。
- 字体加载失败自动回退到 `PingFang SC / monospace`；全部资源内置，无外链 CDN。
- 每个文件的来源 URL、许可证、下载日期、仓库内许可证副本见 [`ASSETS.md`](ASSETS.md)。

## 已知限制

- 寿命终点固定为 95 岁；健康寿命影响自由活动/照护阶段，不改变死亡年龄。
- 健康/心情是游戏层玩法状态，不是精算模型；只有照护成本进入引擎现金流。
- 地图是 Kenney sample_map 的裁剪版本，交互点用固定坐标；扩展地图需同步 `src/game/world.ts` 的碰撞图。
- 随机事件是一次性游戏冲击，不建模保险、子女赡养、房产变现等长期机制。
- 游戏不持久化存档；刷新页面从开局面板重来。
- 旧版 UI 仍保留全部输入/结果/对比/导出/PWA 能力，并通过 `?view=data` 进入。

## 验证摘要（2026-12-09）

- `pnpm typecheck`：通过。
- `pnpm test`：7 个测试文件 / 56 个用例全绿（含旧 UI Playwright E2E）。
- `pnpm build`：通过，生成 `dist/sw.js`（16 个预缓存文件，含字体与两份许可证）。
- `pnpm game:smoke`：全绿；桌面 1440×900、移动 390×844、事件弹窗、结算卡截图在 `outputs/game/`。
  - 键盘移动：x 328.0 → 346.1
  - 真实时钟：12x 下 1.2 秒推进 1.6 个游戏日；快进后 day≈33、month=1、资产变化
  - 月度结算：pension=3,540，spend=11,328（不同市场 seed 下资产变化方向不同）
  - 进屋/出屋、休息、事件选择、健康结局卡均通过
  - 移动端 scrollWidth=390，虚拟摇杆可移动角色

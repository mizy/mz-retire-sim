# src/game — 2D 像素退休人生游戏层

浏览器端可玩的像素游戏层。小镇地图、角色移动、相机、交互、生活行动、随机事件和结局卡都在这里；
财务公式不在这里重写，月度结算与“还能撑多少年”通过 `src/sim/index.ts` 公开入口调用引擎。

## 输入

- `mountGame(root: HTMLElement)`：组合根传入一个挂载点，游戏完整接管该 DOM。
- 用户输入：
  - 键盘 `WASD` / 方向键移动，`E` / 空格 / 回车交互。
  - 鼠标/触屏点击画布：靠近可交互目标时触发交互。
  - 手机上使用左下虚拟摇杆 + 右下“互动”按钮。
  - 开局面板：退休年龄、初始资产、每月养老金、是否有房。
  - HUD：生活档（朴素/舒适/体面）、时间速度（1x/4x/12x）、重开。
- 引擎公开入口 `../sim/index`：
  - `simulate()`：月度结算的一年期推演。
  - `runMonteCarlo()`：200 条路径估“按当前花法的中位剩余年限 + 95 岁前不破产概率”。
  - `sampleHealthPath()`：开局采样本局的健康寿命、是否需要照护、照护年数。
  - `createSeededRng()`：月度市场冲击与随机事件的可复现随机源。
  - `DEFAULT_HEALTH`：照护成本与医疗通胀的默认口径。

## 输出

- Canvas 2D 渲染的像素小镇/小屋、角色、NPC、交互标签、相机跟随。
- HUD：年龄、资产、健康、心情、生活档、按当前花法的剩余年限与成功率、月度结算日志。
- 游戏状态：`GameState`（见 `types.ts`），以及只读快照 `GameSnapshot`。
- 验收/调试接口：`window.__retireGame`，提供 `getState()`、`start()`、`advanceDays()`、
  `interact()`、`triggerEvent()`、`choose()`、`setAssets()`、`setHealth()`、`setLifestyle()`。
  这是浏览器内的调试对象，不是后台进程或持久 helper。
- 结局：钱耗尽 / 健康崩溃 / 活到 95 岁；结算卡展示寿命、资产峰值/谷底、平均心情、
  结算月数、旅行次数、行动次数与一句话总结；“再来一局”回到开局面板。

## 副作用

- 启动 / 停止 `requestAnimationFrame` 游戏循环。
- Canvas 2D 绘制；加载 `assets/town.png`、`assets/home.png`、像素字体。
- 注册键盘、指针、摇杆和 `ResizeObserver` 监听。
- 不访问网络、不读写 localStorage、不启动 Worker、不创建后台进程。

## 允许依赖

- `../sim/index`（引擎唯一公开入口）；禁止 import `src/sim/*` 内部文件。
- 浏览器标准 API：DOM、Canvas 2D、`requestAnimationFrame`、`ResizeObserver`、Pointer Events。
- 本模块内部文件：`game.ts`、`world.ts`、`renderer.ts`、`input.ts`、`ui.ts`、`engineBridge.ts`、
  `actions.ts`、`events.ts`、`format.ts`、`types.ts`。
- 禁止 import `src/ui/`、`src/legacyMain.ts`、CLI 或 Node 专属模块。

## 操作与玩法

- 靠近地图上的彩色图钉，按 `E`（手机点“互动”）执行对应行动。
- 家：休息、做饭、打电话、看电视、出门。
- 小镇：公园锻炼/下棋、菜市场买菜/打零工、社区医院看病、车站旅行。
- 行动会消耗游戏时间并改变钱/健康/心情；时间到 30 天自动月度结算。
- 生活档越高，引擎结算的月支出越高（朴素 1.0x、舒适 1.4x、体面 2.0x），
  同时解锁更贵的旅行/生活质量。资产不足时高生活档锁定。
- 随机事件会暂停时间并给出两个选择；选择会立即改变资产/健康/心情。

## 数值映射

所有游戏数值到引擎参数的映射、月度结算口径、剩余年限定义和校准结果见
[`docs/game-design.md`](../../docs/game-design.md)。游戏层不得出现第二套财务公式。

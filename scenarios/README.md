# scenarios/ — 内置 golden 场景

固定路径：

- `conservative.json` — 保守
- `base.json` — 基准
- `optimistic.json` — 乐观

这些文件是 CLI 与 golden 报告的输入，参数必须与 `src/sim/presets.ts` 的 `PRESETS` 完全一致；
`scripts/simulate.mjs` 在加载时会逐字段比对，不一致直接退出码 2。

每个文件是纯 `SimInput`（见 `src/sim/types.ts`）：`mc.paths = 10000`、`mc.seed = 20261208`。
CLI 的 `--paths` / `--seed` 会覆盖它，但不要改这些文件来“调参”——自定义场景用 `--input`。

`health` 段显式写出 §4.1 的健康/照护假设（终身照护概率 45%、条件照护年数 3.5/2.5、
照护年成本 6 万、医疗通胀 4.5%），避免引擎默认值变化造成 golden 静默漂移。

费率口径：`returns.*.mean` 为名义年化**费前**，`feeRate` 按月计提；
若改用基金页面展示的**计提后年化**，必须把 `feeRate` 设为 `0`，禁止二次扣费。

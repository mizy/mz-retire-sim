# src/engine — 规格 §3.4 入口别名

本目录只提供规格约定的公开入口路径；**唯一实现与 owner 在 `src/sim/`**，本目录不含公式、不复制状态。

## 输入

`import { simulate, runMonteCarlo, ... } from './engine'`，参数与 `src/sim/` 完全一致
（`SimInput` + `SimulationOptions` / `MonteCarloRunOptions`）。

## 输出

`simulate()` 返回 `SimulationResult`，`runMonteCarlo()` 返回 `MonteCarloResult`；
字段与 `src/sim/` 完全一致。

## 副作用

无。转发层不引入任何副作用。

## 允许依赖

只允许依赖 `../sim/index`。UI / CLI / 测试可通过本入口或 `src/sim/index.ts` 调用，不得 import 任一模块的内部文件。

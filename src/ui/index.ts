/**
 * src/ui 二级模块公开入口。
 *
 * 组合根（src/legacyMain.ts，通过 ?view=data 进入）只从这里拿 UI 能力；
 * 模块内部文件仍可互相 import。
 * 公式与模拟状态归 src/sim/（通过 ../engine 转发入口）所有，这里不定义计算。
 */
export * from './charts'
export * from './compareView'
export * from './exportCard'
export * from './format'
export * from './inputPanel'
export * from './resultsPanel'
export * from './state'
export * from './workerProtocol'

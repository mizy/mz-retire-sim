import './game.css'
import { createGame } from './game'
import type { PixelRetireGame } from './game'
import type { GameDebugApi } from './types'

declare global {
  interface Window {
    __retireGame?: GameDebugApi
  }
}

export type { PixelRetireGame }
export type {
  DebugStartOptions,
  EndingSummary,
  GameSnapshot,
  GameState,
  LifestyleId,
  SetupOptions,
} from './types'

/**
 * src/game 公开入口：组合根只调用 mountGame。
 *
 * 输入：一个挂载点 DOM（游戏会完整接管它）。
 * 输出：PixelRetireGame 实例（destroy 可清理）。
 * 副作用：启动 requestAnimationFrame、Canvas 2D、键盘/指针监听、window.__retireGame 调试接口。
 * 允许依赖：../sim/index（引擎公开入口）、浏览器标准 API；禁止 import sim 内部文件。
 */
export function mountGame(root: HTMLElement): PixelRetireGame {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    void document.fonts.load('12px "Fusion Pixel"').catch(() => {
      // 字体加载失败时 CSS 回退到 monospace，不影响游戏可玩性。
    })
  }
  return createGame(root)
}

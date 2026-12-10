/**
 * 站点组合根。
 *
 * 默认进入像素退休人生游戏；旧滑块 + 图表 UI 保留为“详细数据”入口，
 * 通过 ?view=data 或游戏右上角链接进入。两条路径都只调用二级模块公开入口。
 */
const params = new URLSearchParams(window.location.search)
const view = params.get('view')

function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return
  }
  window.addEventListener('load', () => {
    const swUrl = new URL('sw.js', document.baseURI)
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch(() => {
      // 离线能力不可用时不影响页面本身。
    })
  })
}

registerServiceWorker()

if (view === 'data') {
  const app = document.querySelector<HTMLElement>('#app')
  if (!app) {
    throw new Error('缺少 #app 挂载点')
  }
  app.hidden = false
  void import('./legacyMain')
} else {
  const root = document.querySelector<HTMLElement>('#game-root')
  if (!root) {
    throw new Error('缺少 #game-root 挂载点')
  }
  void import('./game').then(({ mountGame }) => {
    mountGame(root)
  })
}

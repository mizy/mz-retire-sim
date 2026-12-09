import { defineConfig } from 'vite'

// 纯静态站点：产物可直接由 file:// 之外的任意静态服务器打开（本地优先，无后端）。
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
  },
})

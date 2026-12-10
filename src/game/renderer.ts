import type { Direction, GameState, InteractableDef, SceneDef, SceneId } from './types'
import { resolveAction } from './actions'
import { INTERACTABLES, NPCS, SCENES, TILE, findNearbyInteractable } from './world'
import { clamp } from './format'

interface Camera {
  x: number
  y: number
}

interface Palette {
  shirt: string
  pants: string
  hair: string
  skin: string
}

const PLAYER_PALETTE: Palette = {
  shirt: '#2f9e7e',
  pants: '#33415c',
  hair: '#d9d9d9',
  skin: '#e8b38b',
}

const FALLBACK_GRASS = '#5c8a3c'
const FALLBACK_SOLID = '#35502b'

export class Renderer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly images = new Map<SceneId, HTMLImageElement>()
  private readonly failed = new Set<SceneId>()
  private readonly camera: Camera = { x: 0, y: 0 }
  private cssWidth = 1
  private cssHeight = 1
  private dpr = 1
  private zoom = 3
  private fade = 0
  private lastScene: SceneId | null = null
  private resizeObserver: ResizeObserver | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('canvas 2d context unavailable')
    }
    this.ctx = context
    for (const scene of Object.values(SCENES)) {
      const image = new Image()
      image.decoding = 'async'
      image.src = scene.imageUrl
      image.addEventListener('load', () => this.images.set(scene.id, image))
      image.addEventListener('error', () => this.failed.add(scene.id))
      this.images.set(scene.id, image)
    }
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas)
    this.resize()
    this.ctx.imageSmoothingEnabled = false
  }

  setScene(scene: SceneId): void {
    if (this.lastScene !== null && this.lastScene !== scene) {
      this.fade = 0.7
    }
    this.lastScene = scene
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const width = Math.max(1, Math.round(rect.width))
    const height = Math.max(1, Math.round(rect.height))
    if (width === this.cssWidth && height === this.cssHeight && dpr === this.dpr) {
      return
    }
    this.cssWidth = width
    this.cssHeight = height
    this.dpr = dpr
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(height * dpr)
    this.ctx.imageSmoothingEnabled = false
  }

  render(state: GameState, dt: number): void {
    this.resize()
    const ctx = this.ctx
    const scene = SCENES[state.scene]
    this.zoom = clamp(Math.min(this.cssWidth / 360, this.cssHeight / 300), 2.2, 3.6)
    const viewW = this.cssWidth / this.zoom
    const viewH = this.cssHeight / this.zoom
    const mapW = scene.width * TILE
    const mapH = scene.height * TILE

    let targetX = state.player.x - viewW / 2
    let targetY = state.player.y - viewH / 2
    targetX = mapW <= viewW ? (mapW - viewW) / 2 : clamp(targetX, 0, mapW - viewW)
    targetY = mapH <= viewH ? (mapH - viewH) / 2 : clamp(targetY, 0, mapH - viewH)
    const lerp = this.lastScene === state.scene ? Math.min(1, dt * 9) : 1
    this.camera.x += (targetX - this.camera.x) * lerp
    this.camera.y += (targetY - this.camera.y) * lerp
    this.lastScene = state.scene

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight)
    ctx.fillStyle = '#18251a'
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight)

    ctx.save()
    ctx.scale(this.zoom, this.zoom)
    ctx.translate(-this.camera.x, -this.camera.y)

    const image = this.images.get(state.scene)
    if (image && image.complete && image.naturalWidth > 0 && !this.failed.has(state.scene)) {
      ctx.drawImage(image, 0, 0)
    } else {
      this.drawFallbackMap(scene)
    }

    const near = findNearbyInteractable(state.scene, state.player.x, state.player.y)
    this.drawNpcs(state.scene)
    this.drawInteractables(scene, state, near?.id ?? null)
    this.drawPlayer(state)

    ctx.restore()

    if (this.fade > 0) {
      ctx.fillStyle = `rgba(8, 14, 10, ${this.fade})`
      ctx.fillRect(0, 0, this.cssWidth, this.cssHeight)
      this.fade = Math.max(0, this.fade - dt * 2.4)
    }
    const vignette = ctx.createRadialGradient(
      this.cssWidth / 2,
      this.cssHeight / 2,
      Math.min(this.cssWidth, this.cssHeight) * 0.35,
      this.cssWidth / 2,
      this.cssHeight / 2,
      Math.max(this.cssWidth, this.cssHeight) * 0.72,
    )
    vignette.addColorStop(0, 'rgba(0,0,0,0)')
    vignette.addColorStop(1, 'rgba(5,10,7,0.34)')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight)
  }

  private drawFallbackMap(scene: SceneDef): void {
    const ctx = this.ctx
    for (let y = 0; y < scene.height; y += 1) {
      for (let x = 0; x < scene.width; x += 1) {
        const solid = scene.collision[y]?.[x] === '#'
        ctx.fillStyle = solid ? FALLBACK_SOLID : FALLBACK_GRASS
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE)
      }
    }
  }

  private drawInteractables(scene: SceneDef, state: GameState, nearId: string | null): void {
    const ctx = this.ctx
    for (const item of INTERACTABLES) {
      if (item.scene !== scene.id) {
        continue
      }
      const x = item.x * TILE
      const y = item.y * TILE
      const action = resolveAction(item.action, state)
      const locked = action.requiresAssets !== undefined && state.assets < action.requiresAssets
      const near = item.id === nearId
      const pulse = near ? 0.5 + 0.5 * Math.sin(performance.now() / 180) : 0

      if (near) {
        ctx.beginPath()
        ctx.arc(x, y, 10 + pulse * 3, 0, Math.PI * 2)
        ctx.strokeStyle = locked ? 'rgba(180,180,180,0.8)' : 'rgba(255, 238, 170, 0.9)'
        ctx.lineWidth = 1.6
        ctx.stroke()
      }

      ctx.beginPath()
      ctx.moveTo(x, y - 9)
      ctx.lineTo(x, y - 20)
      ctx.strokeStyle = locked ? '#8b8b8b' : item.color
      ctx.lineWidth = 1.4
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(x, y - 22, 3.2, 0, Math.PI * 2)
      ctx.fillStyle = locked ? '#777' : item.color
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'
      ctx.lineWidth = 0.8
      ctx.stroke()

      const label = locked
        ? `${item.label} · 需${formatWan(action.requiresAssets ?? 0)}`
        : item.label
      this.drawLabel(label, x, y - 28, near ? '#fff1b8' : '#f4f1e4', locked ? '#6f6f6f' : 'rgba(16, 24, 18, 0.82)')
    }
  }

  private drawLabel(text: string, x: number, y: number, color: string, background: string): void {
    const ctx = this.ctx
    ctx.save()
    ctx.font = '6px "Fusion Pixel", "PingFang SC", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    const width = ctx.measureText(text).width + 6
    const height = 10
    ctx.fillStyle = background
    this.roundRect(x - width / 2, y - height + 1, width, height, 2.5)
    ctx.fill()
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
    ctx.restore()
  }

  private roundRect(x: number, y: number, width: number, height: number, radius: number): void {
    const ctx = this.ctx
    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.lineTo(x + width - radius, y)
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
    ctx.lineTo(x + width, y + height - radius)
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
    ctx.lineTo(x + radius, y + height)
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
    ctx.lineTo(x, y + radius)
    ctx.quadraticCurveTo(x, y, x + radius, y)
    ctx.closePath()
  }

  private drawNpcs(scene: SceneId): void {
    const now = performance.now() / 650
    for (const npc of NPCS) {
      if (npc.scene !== scene) {
        continue
      }
      const bob = Math.sin(now + npc.x) * 0.8
      drawRetiree(this.ctx, npc.x, npc.y + bob, 'down', 0, npc.palette, npc.label)
    }
  }

  private drawPlayer(state: GameState): void {
    const player = state.player
    const walk = player.moving ? Math.sin(player.anim) : 0
    drawRetiree(this.ctx, player.x, player.y, player.dir, walk, PLAYER_PALETTE, null, true)
  }

  destroy(): void {
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
  }
}

function formatWan(amount: number): string {
  return `${Math.round(amount / 10_000)} 万`
}

/**
 * 程序化像素小人：4 方向 + 行走摆腿。所有坐标都是 16px tile 世界坐标。
 * 角色素材不依赖第三方版权；环境 tile 使用 Kenney CC0 地图。
 */
function drawRetiree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: Direction,
  walk: number,
  palette: Palette,
  label: string | null,
  isPlayer = false,
): void {
  const px = Math.round(x)
  const py = Math.round(y)
  const legSwing = Math.round(walk * 1.5)
  const armSwing = Math.round(walk * 1.2)

  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(px, py + 1, isPlayer ? 7 : 6, 2.4, 0, 0, Math.PI * 2)
  ctx.fill()

  // 腿
  ctx.fillStyle = palette.pants
  ctx.fillRect(px - 4, py - 8 + Math.max(0, legSwing), 3, 8 - Math.abs(legSwing))
  ctx.fillRect(px + 1, py - 8 + Math.max(0, -legSwing), 3, 8 - Math.abs(legSwing))
  // 鞋
  ctx.fillStyle = '#2a211d'
  ctx.fillRect(px - 5, py - 1 + Math.max(0, legSwing), 4, 2)
  ctx.fillRect(px + 1, py - 1 + Math.max(0, -legSwing), 4, 2)

  // 身体
  ctx.fillStyle = palette.shirt
  ctx.fillRect(px - 5, py - 17, 10, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fillRect(px - 5, py - 17, 10, 2)
  // 手臂
  ctx.fillStyle = palette.shirt
  ctx.fillRect(px - 7, py - 16 + armSwing, 2, 6)
  ctx.fillRect(px + 5, py - 16 - armSwing, 2, 6)
  // 手
  ctx.fillStyle = palette.skin
  ctx.fillRect(px - 7, py - 10 + armSwing, 2, 2)
  ctx.fillRect(px + 5, py - 10 - armSwing, 2, 2)

  // 头
  ctx.fillStyle = palette.skin
  ctx.fillRect(px - 4, py - 25, 8, 8)
  // 头发
  ctx.fillStyle = palette.hair
  if (dir === 'up') {
    ctx.fillRect(px - 4, py - 25, 8, 7)
  } else {
    ctx.fillRect(px - 4, py - 25, 8, 3)
    ctx.fillRect(px - 5, py - 24, 1, 3)
    ctx.fillRect(px + 4, py - 24, 1, 3)
  }

  // 脸
  if (dir === 'down' || dir === 'left' || dir === 'right') {
    ctx.fillStyle = '#2b211d'
    if (dir === 'down') {
      ctx.fillRect(px - 2, py - 21, 1, 1)
      ctx.fillRect(px + 1, py - 21, 1, 1)
      ctx.fillStyle = '#b26a5c'
      ctx.fillRect(px - 1, py - 19, 2, 1)
    } else {
      const eyeX = dir === 'left' ? px - 3 : px + 1
      ctx.fillRect(eyeX, py - 21, 1, 1)
      ctx.fillStyle = palette.skin
      ctx.fillRect(dir === 'left' ? px - 5 : px + 4, py - 21, 1, 2)
    }
  }

  if (!isPlayer) {
    ctx.fillStyle = 'rgba(12, 18, 14, 0.72)'
    ctx.font = '5px "Fusion Pixel", "PingFang SC", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillRect(px - 10, py - 36, 20, 8)
    ctx.fillStyle = '#f4f1e4'
    ctx.fillText(label ? label : '居民', px, py - 29)
  }
}

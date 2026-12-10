import type { Direction, InteractableDef, SceneDef, SceneId } from './types'

/** 1 tile = 16 世界像素（Kenney Roguelike pack 原始 tile 尺寸）。 */
export const TILE = 16

/**
 * 小镇碰撞图：'#' = 不可走。
 *
 * 由 Kenney Roguelike pack 的 sample_map.tmx 裁剪（x=14,y=7,w=56,h=43）后，
 * 合并 Objects / Doors / Roof 图层与水面 tile 得到。道路、广场和草地保持可走。
 * 新素材/新地图时只需替换本函数与 assets/town.png，不需要改游戏逻辑。
 */
const TOWN_COLLISION: readonly string[] = [
  '........................................................',
  '........................................................',
  '........................................................',
  '........................................................',
  '........................................................',
  '........................................................',
  '......................#.................................',
  '....#.#.#..............#....#..#........................',
  '...#######..#....#......#####..#..#.....................',
  '...#######...#......#..#######.#..#.....................',
  '...#######.#.#....##.########..#........................',
  '...#########.........###########........................',
  '...########.....#....########..#...#..##................',
  '...#####.#.#.......#...####..#.##.....##................',
  '...#####.#....#....#...#######.##.......................',
  '...########...#.#......######..#......###...............',
  '...#######...#..#..##########..#.##...###...............',
  '...#######..#....#.##########..#..#...###...............',
  '...######...#...#.###########..##.......................',
  '...###.##.#......#.###########.#.#....##................',
  '...###.###..##.#..###########..#.##..###................',
  '...#######..##....############.#.##..###................',
  '...##.###...##.##.#########....#.##..###................',
  '...#...#..####....########..##.####.....................',
  '.......#..####.#..########..#..#...#....................',
  '......##..#........#######...#.#######..................',
  '...#..#...#.###.#..######.#.############................',
  '...#....#.#.###....###.#....##......#...................',
  '........#.#.######.###......#.#.##..#...................',
  '.....#.#..#.######.###.#.#..#...##..#...................',
  '........#.#.######..##.##...#...########................',
  '....#.....#.######..#.#.#...#..###.##..#................',
  '....#.....#.#####...#######.#...########................',
  '.........####################.#.#.....#.................',
  '.........#...#..........#.#.....########................',
  '.........#............#.#.......#.#.#..#................',
  '.........##.............#..#..#.#...#.#.................',
  '.........#..............#..#..#.......#.................',
  '.........#..............#...............................',
  '.........#..............#...............................',
  '.........#..............#...............................',
  '........................#...............................',
  '........................................................',
]

const HOME_WIDTH = 22
const HOME_HEIGHT = 16

/** 小屋内部碰撞：外墙 + 门洞 + 家具。 */
function buildHomeCollision(): string[] {
  const rows: string[] = []
  for (let y = 0; y < HOME_HEIGHT; y += 1) {
    let row = ''
    for (let x = 0; x < HOME_WIDTH; x += 1) {
      let solid = x === 0 || x === HOME_WIDTH - 1 || y === 0
      if (y === HOME_HEIGHT - 1) {
        // 底墙留出中间门洞（局部 x 9–12）。
        solid = !(x >= 9 && x <= 12)
      }
      // 床、厨房、餐桌、书桌/电视柜。
      if (x >= 1 && x <= 4 && y >= 1 && y <= 3) solid = true
      if (x >= 14 && x <= 20 && y >= 1 && y <= 3) solid = true
      if (x >= 1 && x <= 3 && y >= 4 && y <= 6) solid = true
      if (x >= 14 && x <= 19 && y >= 5 && y <= 7) solid = true
      row += solid ? '#' : '.'
    }
    rows.push(row)
  }
  return rows
}

const IMAGE_TOWN = new URL('./assets/town.png', import.meta.url).href
const IMAGE_HOME = new URL('./assets/home.png', import.meta.url).href

export const SCENES: Record<SceneId, SceneDef> = {
  town: {
    id: 'town',
    label: '梧桐里小区',
    width: 56,
    height: 43,
    collision: [...TOWN_COLLISION],
    imageUrl: IMAGE_TOWN,
    spawn: { x: 20.5 * TILE, y: 35.2 * TILE },
    spawnDir: 'down',
  },
  home: {
    id: 'home',
    label: '我的小屋',
    width: HOME_WIDTH,
    height: HOME_HEIGHT,
    collision: buildHomeCollision(),
    imageUrl: IMAGE_HOME,
    spawn: { x: 10.5 * TILE, y: 12.6 * TILE },
    spawnDir: 'up',
  },
}

/** 从小屋出来后的落点，位于家门前的路上。 */
export const TOWN_HOME_DOOR = { x: 16.5 * TILE, y: 35.1 * TILE }

export const INTERACTABLES: readonly InteractableDef[] = [
  {
    id: 'town-home',
    scene: 'town',
    label: '回家',
    x: 16.5,
    y: 34.3,
    radius: 1.7,
    action: 'enter-home',
    color: '#7bd88f',
  },
  {
    id: 'town-park-exercise',
    scene: 'town',
    label: '公园 · 锻炼',
    x: 22.5,
    y: 29.5,
    radius: 1.6,
    action: 'exercise',
    color: '#8ad6a0',
  },
  {
    id: 'town-park-social',
    scene: 'town',
    label: '公园 · 下棋',
    x: 25.5,
    y: 31.5,
    radius: 1.6,
    action: 'social',
    color: '#c297ff',
  },
  {
    id: 'town-market-shop',
    scene: 'town',
    label: '菜市场 · 买菜',
    x: 50.5,
    y: 25.5,
    radius: 1.7,
    action: 'shop',
    color: '#f2c14e',
  },
  {
    id: 'town-market-work',
    scene: 'town',
    label: '菜市场 · 打零工',
    x: 48.5,
    y: 28.5,
    radius: 1.6,
    action: 'work',
    color: '#f0a35e',
  },
  {
    id: 'town-hospital',
    scene: 'town',
    label: '社区医院 · 看病',
    x: 29.5,
    y: 35.5,
    radius: 1.7,
    action: 'doctor',
    color: '#ff7b72',
  },
  {
    id: 'town-station',
    scene: 'town',
    label: '车站 · 旅行',
    x: 33.5,
    y: 37.5,
    radius: 1.8,
    action: 'travel',
    color: '#79c0ff',
  },
  {
    id: 'home-bed',
    scene: 'home',
    label: '床 · 休息',
    x: 2.5,
    y: 3.4,
    radius: 1.7,
    action: 'rest',
    color: '#7bd88f',
  },
  {
    id: 'home-kitchen',
    scene: 'home',
    label: '厨房 · 做饭',
    x: 17.5,
    y: 3.4,
    radius: 1.7,
    action: 'eat',
    color: '#f2c14e',
  },
  {
    id: 'home-table',
    scene: 'home',
    label: '电话 · 老友',
    x: 2.5,
    y: 6.4,
    radius: 1.6,
    action: 'social',
    color: '#c297ff',
  },
  {
    id: 'home-tv',
    scene: 'home',
    label: '电视 · 放松',
    x: 16.5,
    y: 7.4,
    radius: 1.6,
    action: 'rest',
    color: '#79c0ff',
  },
  {
    id: 'home-exit',
    scene: 'home',
    label: '出门',
    x: 10.5,
    y: 13.7,
    radius: 1.5,
    action: 'exit-home',
    color: '#7bd88f',
  },
]

export interface NpcDef {
  scene: SceneId
  x: number
  y: number
  palette: { shirt: string; pants: string; hair: string; skin: string }
  label: string
}

export const NPCS: readonly NpcDef[] = [
  {
    scene: 'town',
    x: 52.5 * TILE,
    y: 24.8 * TILE,
    palette: { shirt: '#e0a458', pants: '#3d405b', hair: '#2b2d42', skin: '#e8b38b' },
    label: '摊主',
  },
  {
    scene: 'town',
    x: 27.5 * TILE,
    y: 29.6 * TILE,
    palette: { shirt: '#81b29a', pants: '#3d405b', hair: '#5c4d3c', skin: '#e8b38b' },
    label: '棋友',
  },
  {
    scene: 'town',
    x: 31.2 * TILE,
    y: 33.6 * TILE,
    palette: { shirt: '#f2f4f3', pants: '#7d8597', hair: '#2b2d42', skin: '#e8b38b' },
    label: '护士',
  },
  {
    scene: 'town',
    x: 34.6 * TILE,
    y: 36.3 * TILE,
    palette: { shirt: '#5e81ac', pants: '#2b2d42', hair: '#2b2d42', skin: '#e8b38b' },
    label: '站务员',
  },
]

export function getScene(id: SceneId): SceneDef {
  return SCENES[id]
}

export function sceneSpawn(id: SceneId, dir: Direction = SCENES[id].spawnDir): { x: number; y: number; dir: Direction } {
  const scene = SCENES[id]
  return { x: scene.spawn.x, y: scene.spawn.y, dir }
}

function rowAt(scene: SceneDef, tileY: number): string | undefined {
  return scene.collision[tileY]
}

export function tileSolid(scene: SceneDef, tileX: number, tileY: number): boolean {
  if (tileX < 0 || tileY < 0 || tileX >= scene.width || tileY >= scene.height) {
    return true
  }
  const row = rowAt(scene, tileY)
  if (!row) {
    return true
  }
  return row[tileX] === '#'
}

/**
 * 以脚底中心为基准的碰撞盒：宽 10px、高 5px。
 * 只检查盒子的四个角，避免整格 tile 的粗粒度碰撞。
 */
export function canStand(scene: SceneDef, x: number, y: number): boolean {
  const halfWidth = 5
  const top = y - 4
  const bottom = y + 1
  const points: Array<[number, number]> = [
    [x - halfWidth, top],
    [x + halfWidth, top],
    [x - halfWidth, bottom],
    [x + halfWidth, bottom],
  ]
  for (const [px, py] of points) {
    const tileX = Math.floor(px / TILE)
    const tileY = Math.floor(py / TILE)
    if (tileSolid(scene, tileX, tileY)) {
      return false
    }
  }
  return true
}

export function interactablesFor(scene: SceneId): InteractableDef[] {
  return INTERACTABLES.filter((item) => item.scene === scene)
}

export function findNearbyInteractable(
  scene: SceneId,
  x: number,
  y: number,
): InteractableDef | null {
  let best: InteractableDef | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const item of INTERACTABLES) {
    if (item.scene !== scene) {
      continue
    }
    const dx = x - item.x * TILE
    const dy = y - item.y * TILE
    const distance = Math.hypot(dx, dy)
    const limit = item.radius * TILE
    if (distance <= limit && distance < bestDistance) {
      best = item
      bestDistance = distance
    }
  }
  return best
}

export function interactableById(id: string): InteractableDef | null {
  return INTERACTABLES.find((item) => item.id === id) ?? null
}

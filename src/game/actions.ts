import type { ActionDef, ActionId, GameState, LifestyleId } from './types'

const TRAVEL_COST: Record<LifestyleId, number> = {
  simple: 2_800,
  comfortable: 5_000,
  refined: 9_000,
}

export const TRAVEL_UNLOCK_ASSETS = 800_000

/** 静态行动定义；旅行/看病的花费会随生活档与年龄浮动。 */
export function resolveAction(id: ActionId, state: GameState): ActionDef {
  switch (id) {
    case 'eat':
      return {
        id,
        label: '做饭吃饭',
        cost: 70,
        health: 1,
        mood: 3,
        days: 0.2,
        tone: 'good',
        log: '在家做了顿热乎饭，胃和心情都暖了一点。',
      }
    case 'rest':
      return {
        id,
        label: '休息',
        cost: 0,
        health: 3,
        mood: 2,
        days: 0.6,
        tone: 'good',
        log: '安安静静歇了一会儿，身子松快不少。',
      }
    case 'exercise':
      return {
        id,
        label: '锻炼',
        cost: 0,
        health: 5,
        mood: 2,
        days: 0.5,
        tone: 'good',
        log: '在公园慢走、拉伸，感觉腿脚更利索了。',
      }
    case 'social':
      return {
        id,
        label: '社交',
        cost: 180,
        health: 1,
        mood: 8,
        days: 0.4,
        tone: 'good',
        log: '和老友聊了半天，笑声比保健品管用。',
      }
    case 'doctor': {
      const cost = Math.round(600 + Math.max(0, state.age - 60) * 20)
      return {
        id,
        label: '看病',
        cost,
        health: 10,
        mood: -1,
        days: 0.5,
        tone: 'neutral',
        log: `去社区医院做了检查，花了 ${cost} 元，心里踏实些。`,
      }
    }
    case 'travel': {
      const cost = TRAVEL_COST[state.lifestyle]
      return {
        id,
        label: state.lifestyle === 'simple' ? '周边旅行' : '长途旅行',
        cost,
        health: 2,
        mood: 18,
        days: 3,
        requiresAssets: TRAVEL_UNLOCK_ASSETS,
        tone: 'good',
        log: `出门旅行了一趟，花了 ${cost} 元，见到了不一样的风景。`,
      }
    }
    case 'work':
      return {
        id,
        label: '打零工',
        cost: 0,
        income: 1_200,
        health: -4,
        mood: -3,
        days: 0.9,
        tone: 'neutral',
        log: '在菜市场帮了半天忙，挣了 1200 元，腰有点酸。',
      }
    case 'shop':
      return {
        id,
        label: '买菜',
        cost: 120,
        health: 1,
        mood: 2,
        days: 0.2,
        tone: 'good',
        log: '买了新鲜蔬菜和水果，冰箱又满了。',
      }
    case 'enter-home':
      return {
        id,
        label: '进屋',
        cost: 0,
        health: 0,
        mood: 0,
        days: 0,
        tone: 'neutral',
        log: '推门进屋，熟悉的味道扑面而来。',
      }
    case 'exit-home':
      return {
        id,
        label: '出门',
        cost: 0,
        health: 0,
        mood: 0,
        days: 0,
        tone: 'neutral',
        log: '锁好门，走进梧桐里小区。',
      }
    default:
      return {
        id: 'rest',
        label: '休息',
        cost: 0,
        health: 2,
        mood: 1,
        days: 0.3,
        tone: 'neutral',
        log: '停下来发了会儿呆。',
      }
  }
}
